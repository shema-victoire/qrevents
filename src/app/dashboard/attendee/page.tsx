import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import AttendeeTicketsClient from "@/components/AttendeeTicketsClient";

export default async function AttendeeDashboard() {
  const supabase = await createClient();

  // Get active user session
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect("/login");
  }

  // Verify the user profile is an attendee (redirect if they are an organizer trying to access)
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role === "organizer") {
    redirect("/dashboard/organizer");
  }

  // Fetch the tickets registered for by the attendee
  const { data: tickets } = await supabase
    .from("tickets")
    .select(`
      id,
      ticket_code,
      status,
      registered_at,
      events (
        title,
        description,
        location,
        event_date,
        profiles (
          full_name
        )
      )
    `)
    .eq("attendee_id", user.id)
    .order("registered_at", { ascending: false });

  return (
    <div style={{ padding: "2rem 0" }}>
      <div>
        <h1 style={{ fontSize: "2.25rem", fontWeight: "800" }}>My QR Entry Tickets</h1>
        <p style={{ color: "var(--foreground-muted)", fontSize: "0.95rem" }}>
          View, download, and manage your entry passes for registered events.
        </p>
      </div>

      <AttendeeTicketsClient tickets={(tickets as any) || []} />
    </div>
  );
}
