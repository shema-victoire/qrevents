"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

export type ActionResponse<T = any> = {
  success: boolean;
  error?: string;
  data?: T;
};

// 1. Create Event Action
export async function createEvent(formData: {
  title: string;
  description: string;
  location: string;
  eventDate: string;
  capacity: number;
}): Promise<ActionResponse> {
  try {
    const supabase = await createClient();
    
    // Get logged-in user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return { success: false, error: "You must be logged in to create an event." };
    }

    // Verify user profile is an organizer
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile || profile.role !== "organizer") {
      return { success: false, error: "Only organizers can create events." };
    }

    // Insert new event
    const { error: insertError } = await supabase
      .from("events")
      .insert({
        organizer_id: user.id,
        title: formData.title,
        description: formData.description,
        location: formData.location,
        event_date: new Date(formData.eventDate).toISOString(),
        capacity: Number(formData.capacity),
        is_published: true, // Default to published for convenience
      });

    if (insertError) {
      return { success: false, error: insertError.message };
    }

    revalidatePath("/dashboard/organizer");
    revalidatePath("/");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || "An unexpected error occurred." };
  }
}

// 2. Register for Event Action
export async function registerForEvent(eventId: number): Promise<ActionResponse> {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return { success: false, error: "You must be logged in to register for an event." };
    }

    // Get event and capacity
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("capacity, title")
      .eq("id", eventId)
      .single();

    if (eventError || !event) {
      return { success: false, error: "Event not found." };
    }

    // Get number of active registered tickets
    const { count, error: countError } = await supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "active");

    if (countError) {
      return { success: false, error: "Could not verify event availability." };
    }

    if (count !== null && count >= event.capacity) {
      return { success: false, error: "This event is sold out! Capacity limit reached." };
    }

    // Register attendee (insert ticket)
    const { error: registerError } = await supabase
      .from("tickets")
      .insert({
        event_id: eventId,
        attendee_id: user.id,
        status: "active",
      });

    if (registerError) {
      // Handle unique constraint (already registered)
      if (registerError.code === "23505") {
        return { success: false, error: "You are already registered for this event." };
      }
      return { success: false, error: registerError.message };
    }

    revalidatePath("/dashboard/attendee");
    revalidatePath("/");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message || "An unexpected error occurred." };
  }
}

// 3. Verify and Execute Ticket Check-in (At the door)
export async function verifyCheckin(
  eventId: number,
  ticketCode: string
): Promise<ActionResponse<{ attendeeName: string }>> {
  try {
    const supabase = await createClient();
    
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return { success: false, error: "You must be logged in as an organizer." };
    }

    // Verify current user is the organizer of the event
    const { data: event, error: eventError } = await supabase
      .from("events")
      .select("id, organizer_id")
      .eq("id", eventId)
      .single();

    if (eventError || !event) {
      return { success: false, error: "Event not found." };
    }

    if (event.organizer_id !== user.id) {
      return { success: false, error: "You are not authorized to check in attendees for this event." };
    }

    // Get the ticket details
    const { data: ticket, error: ticketError } = await supabase
      .from("tickets")
      .select("id, event_id, status, attendee_id, profiles(full_name)")
      .eq("ticket_code", ticketCode)
      .single();

    if (ticketError || !ticket) {
      return { success: false, error: "Invalid QR ticket code. Entry Denied." };
    }

    // Verify it is for this event
    if (Number(ticket.event_id) !== Number(eventId)) {
      return { success: false, error: "Ticket is for another event. Entry Denied." };
    }

    // Check status
    if (ticket.status === "used") {
      return { success: false, error: "Ticket has already been scanned. Entry Denied." };
    }

    if (ticket.status === "cancelled") {
      return { success: false, error: "This ticket has been cancelled. Entry Denied." };
    }

    // Update ticket status to 'used'
    const { error: updateError } = await supabase
      .from("tickets")
      .update({ status: "used" })
      .eq("id", ticket.id);

    if (updateError) {
      return { success: false, error: "Failed to update ticket status." };
    }

    // Log the check-in
    const { error: checkinError } = await supabase
      .from("checkins")
      .insert({
        ticket_id: ticket.id,
        scanned_by: user.id,
        method: "qr_scan",
      });

    if (checkinError) {
      console.error("Checkin log failed:", checkinError.message);
      // We don't fail the check-in just because the log insert failed, but we log it
    }

    // Return success
    const attendeeName = (ticket.profiles as any)?.full_name || "Attendee";
    
    // Revalidate paths for real-time cache updates
    revalidatePath(`/dashboard/organizer/scan/${eventId}`);
    
    return { success: true, data: { attendeeName } };
  } catch (error: any) {
    return { success: false, error: error.message || "An unexpected error occurred." };
  }
}

// 4. Manual Check-in Override
export async function manualCheckinToggle(
  eventId: number,
  ticketId: number,
  currentStatus: string
): Promise<ActionResponse> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated" };

    // Verify organizer
    const { data: event } = await supabase
      .from("events")
      .select("organizer_id")
      .eq("id", eventId)
      .single();

    if (!event || event.organizer_id !== user.id) {
      return { success: false, error: "Unauthorized" };
    }

    const nextStatus = currentStatus === "used" ? "active" : "used";

    // Update status
    const { error: updateError } = await supabase
      .from("tickets")
      .update({ status: nextStatus })
      .eq("id", ticketId);

    if (updateError) return { success: false, error: updateError.message };

    // Log checkin if marking as used, or delete log if marking as active
    if (nextStatus === "used") {
      await supabase.from("checkins").insert({
        ticket_id: ticketId,
        scanned_by: user.id,
        method: "manual"
      });
    } else {
      await supabase.from("checkins").delete().eq("ticket_id", ticketId);
    }

    revalidatePath(`/dashboard/organizer/scan/${eventId}`);
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
