import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import OrganizerDashboardClient from "@/components/OrganizerDashboardClient";

export default async function OrganizerDashboard() {
  const supabase = await createClient();

  // Get active session user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect("/login");
  }

  // Verify that the user profile is an organizer
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role === "attendee") {
    redirect("/dashboard/attendee");
  }

  // Fetch events created by this organizer
  const { data: events } = await supabase
    .from("events")
    .select("*")
    .eq("organizer_id", user.id)
    .order("created_at", { ascending: false });

  // Fetch count of active tickets for all events created by this organizer
  const { data: tickets } = await supabase
    .from("tickets")
    .select("event_id")
    .eq("status", "active");

  const ticketCounts: Record<number, number> = {};
  if (tickets) {
    tickets.forEach((ticket) => {
      const eventId = Number(ticket.event_id);
      ticketCounts[eventId] = (ticketCounts[eventId] || 0) + 1;
    });
  }

  return (
    <div style={{ padding: "2rem 0" }}>
      <div>
        <h1 style={{ fontSize: "2.25rem", fontWeight: "800" }}>Organizer Dashboard</h1>
        <p style={{ color: "var(--foreground-muted)", fontSize: "0.95rem" }}>
          Create events, view ticket registration metrics, and manage live doors.
        </p>
      </div>

      <OrganizerDashboardClient
        events={(events as any) || []}
        ticketCounts={ticketCounts}
      />
    </div>
  );
}
