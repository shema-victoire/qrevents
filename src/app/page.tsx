import { createClient } from "@/utils/supabase/server";
import EventListClient from "@/components/EventListClient";
import Link from "next/link";

export default async function Home() {
  const supabase = await createClient();

  // Batch 1: fetch events, user, and ticket counts in parallel
  const [eventsResult, userResult, ticketCountsResult] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, description, location, event_date, capacity, organizer_id, profiles(full_name)")
      .eq("is_published", true)
      .order("event_date", { ascending: true }),
    supabase.auth.getUser(),
    supabase.from("active_ticket_counts").select("*"),
  ]);

  const { data: events } = eventsResult;
  const { data: { user } } = userResult;
  const { data: ticketCountsData } = ticketCountsResult;

  let registeredEventIds: number[] = [];
  let userProfile = null;

  if (user) {
    // Batch 2: fetch user's tickets and profile in parallel
    const [ticketsResult, profileResult] = await Promise.all([
      supabase
        .from("tickets")
        .select("event_id")
        .eq("attendee_id", user.id)
        .eq("status", "active"),
      supabase
        .from("profiles")
        .select("id, role, full_name")
        .eq("id", user.id)
        .single(),
    ]);

    if (ticketsResult.data) {
      registeredEventIds = ticketsResult.data.map((t) => Number(t.event_id));
    }
    userProfile = profileResult.data;
  }

  const ticketCounts: Record<number, number> = {};
  if (ticketCountsData) {
    (ticketCountsData as { event_id: number; count: number }[]).forEach((row) => {
      ticketCounts[Number(row.event_id)] = Number(row.count);
    });
  }

  const totalEvents = events?.length || 0;
  const totalRegistered = Object.values(ticketCounts).reduce((sum, c) => sum + c, 0);
  const totalCapacity = events?.reduce((sum, e) => sum + e.capacity, 0) || 0;
  const fillRate = totalCapacity > 0 ? Math.round((totalRegistered / totalCapacity) * 100) : 0;

  return (
    <>
      {/* ── Hero Section ── */}
      <section className="hero-section">
        <div className="hero-bg">
          <div className="hero-orb hero-orb-1" />
          <div className="hero-orb hero-orb-2" />
          <div className="hero-orb hero-orb-3" />
        </div>

        <div className="hero-content">
          <span className="hero-eyebrow">QRevents</span>
          <h1 className="hero-title">
            Your Events.<br />
            <span className="hero-title-accent">One Scan Away.</span>
          </h1>
          <p className="hero-subtitle">
            QRevents helps you create events, issue secure QR tickets, and check in attendees in real-time — all from one platform.
          </p>

          <div className="hero-actions">
            {userProfile ? (
              <>
                {userProfile.role === "organizer" ? (
                  <Link href="/dashboard/organizer" className="btn btn-primary btn-lg">
                    Manage Events Dashboard
                  </Link>
                ) : (
                  <Link href="/dashboard/attendee" className="btn btn-primary btn-lg">
                    View My QR Tickets
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link href="/login" className="btn btn-primary btn-lg">
                  Get Started Now
                </Link>
                <Link href="#explore" className="btn btn-secondary btn-lg">
                  Browse Events
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {!userProfile && (
        <>
          <section className="stats-section">
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-value">{totalEvents}</div>
                <div className="stat-label">Events Hosted</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{totalRegistered}</div>
                <div className="stat-label">Tickets Issued</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{totalCapacity}</div>
                <div className="stat-label">Total Capacity</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{fillRate}%</div>
                <div className="stat-label">Filled</div>
              </div>
            </div>
          </section>

          <section className="steps-section">
            <h2>How It Works</h2>
            <p className="section-subtitle">Three simple steps to get started.</p>
            <div className="steps-grid">
              <div className="glass-card step-card">
                <div className="step-number">1</div>
                <h3>Browse Events</h3>
                <p>Discover upcoming events that match your interests and pick the ones you want to attend.</p>
              </div>
              <div className="glass-card step-card">
                <div className="step-number">2</div>
                <h3>Get Your QR Code</h3>
                <p>Register for free and instantly receive a unique QR entry ticket delivered to your dashboard.</p>
              </div>
              <div className="glass-card step-card">
                <div className="step-number">3</div>
                <h3>Check In & Go</h3>
                <p>Show your QR at the door for instant validation. No paper tickets, no waiting in line.</p>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ── Upcoming Events ── */}
      <section id="explore" className="events-section">
        <h2>Upcoming Events</h2>
        <p className="section-subtitle">
          Click Register to generate your unique entry ticket QR code.
        </p>

        <EventListClient
          initialEvents={(events as any) || []}
          registeredEventIds={registeredEventIds}
          userProfile={userProfile}
          ticketCounts={ticketCounts}
        />
      </section>

      {/* ── Footer ── */}
      <footer className="footer-section">
        <p>&copy; {new Date().getFullYear()} QRevents — Real-time QR event platform.</p>
      </footer>
    </>
  );
}
