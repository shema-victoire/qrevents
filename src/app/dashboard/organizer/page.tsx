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

  // Fetch events, profile check, and ticket counts in parallel
  const [eventsResult, ticketCountsResult] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, description, location, event_date, capacity, is_published, created_at")
      .eq("organizer_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("active_ticket_counts").select("*"),
  ]);

  const { data: events } = eventsResult;
  const { data: ticketCountsData } = ticketCountsResult;

  const ticketCounts: Record<number, number> = {};
  if (ticketCountsData) {
    (ticketCountsData as { event_id: number; count: number }[]).forEach((row) => {
      ticketCounts[Number(row.event_id)] = Number(row.count);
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
