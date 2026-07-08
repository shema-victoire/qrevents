import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import LiveScannerClient from "@/components/LiveScannerClient";

interface ScanPageProps {
  params: Promise<{ eventId: string }>;
}

export default async function ScanPage({ params }: ScanPageProps) {
  const { eventId } = await params;
  const supabase = await createClient();

  // Get active session user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect("/login");
  }

  // Fetch event details and verify ownership
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, title, capacity, organizer_id")
    .eq("id", Number(eventId))
    .single();

  if (eventError || !event) {
    redirect("/dashboard/organizer");
  }

  if (event.organizer_id !== user.id) {
    // If not the owner, redirect them away
    redirect("/dashboard/organizer");
  }

  return (
    <div style={{ padding: "2rem 0" }}>
      <div>
        <h1 style={{ fontSize: "2.25rem", fontWeight: "800" }}>Live Check-in Portal</h1>
        <p style={{ color: "var(--foreground-muted)", fontSize: "0.95rem" }}>
          Event: <strong style={{ color: "var(--foreground)" }}>{event.title}</strong>
        </p>
      </div>

      <LiveScannerClient
        eventId={Number(event.id)}
        eventTitle={event.title}
        eventCapacity={event.capacity}
      />
    </div>
  );
}
