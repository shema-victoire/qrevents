"use client";

import { useState } from "react";
import { Calendar, MapPin, User, Ticket } from "lucide-react";
import { registerForEvent } from "@/app/actions/events";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Event {
  id: number;
  title: string;
  description: string | null;
  location: string;
  event_date: string;
  capacity: number;
  organizer_id: string;
  profiles: {
    full_name: string;
  } | null;
}

interface EventListClientProps {
  initialEvents: Event[];
  registeredEventIds: number[];
  userProfile: {
    id: string;
    role: "attendee" | "organizer";
  } | null;
  ticketCounts: Record<number, number>;
}

export default function EventListClient({
  initialEvents,
  registeredEventIds,
  userProfile,
  ticketCounts,
}: EventListClientProps) {
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const router = useRouter();

  const handleRegister = async (eventId: number) => {
    if (!userProfile) {
      router.push("/login");
      return;
    }

    setLoadingId(eventId);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const response = await registerForEvent(eventId);
      if (response.success) {
        setSuccessMsg("Successfully registered for the event! Check your dashboard for your QR ticket.");
        router.refresh();
      } else {
        setErrorMsg(response.error || "Failed to register.");
      }
    } catch (error: any) {
      setErrorMsg(error.message || "An error occurred.");
    } finally {
      setLoadingId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div style={{ marginTop: "2rem" }}>
      {errorMsg && (
        <div style={{ backgroundColor: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--danger)", color: "var(--danger)", padding: "0.75rem", borderRadius: "var(--border-radius-sm)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div style={{ backgroundColor: "rgba(16, 185, 129, 0.1)", border: "1px solid var(--success)", color: "var(--success)", padding: "0.75rem", borderRadius: "var(--border-radius-sm)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
          {successMsg}
        </div>
      )}

      <div className="event-grid">
        {initialEvents.map((event) => {
          const registered = registeredEventIds.includes(Number(event.id));
          const soldCount = ticketCounts[event.id] || 0;
          const spotsLeft = Math.max(0, event.capacity - soldCount);
          const isSoldOut = spotsLeft === 0;

          return (
            <div key={event.id} className="glass-card event-card">
              <div className="event-card-header">
                <span className="badge badge-active" style={{ fontSize: "0.7rem", marginBottom: "0.5rem" }}>
                  Active
                </span>
                <h3 className="event-card-title">{event.title}</h3>
              </div>

              <div className="event-card-info">
                <div className="info-row">
                  <Calendar size={14} />
                  <span><strong>Date:</strong> {formatDate(event.event_date)}</span>
                </div>
                <div className="info-row">
                  <MapPin size={14} />
                  <span><strong>Location:</strong> {event.location}</span>
                </div>
                <div className="info-row">
                  <User size={14} />
                  <span><strong>Organizer:</strong> {(event.profiles as any)?.full_name || "Unknown"}</span>
                </div>
                <div className="info-row">
                  <Ticket size={14} />
                  <span><strong>Spots:</strong> {isSoldOut ? "Sold Out" : `${spotsLeft} of ${event.capacity} left`}</span>
                </div>
              </div>

              {event.description && (
                <p style={{ color: "var(--foreground-muted)", fontSize: "0.925rem", marginBottom: "1.5rem", lineClamp: 3, WebkitLineClamp: 3, display: "-webkit-box", WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {event.description}
                </p>
              )}

              <div className="event-card-footer">
                {!userProfile ? (
                  <Link href="/login" className="btn btn-primary" style={{ width: "100%" }}>
                    Log In to Register
                  </Link>
                ) : userProfile.role === "organizer" ? (
                  event.organizer_id === userProfile.id ? (
                    <Link href={`/dashboard/organizer`} className="btn btn-secondary" style={{ width: "100%" }}>
                      Manage My Event
                    </Link>
                  ) : (
                    <button disabled className="btn btn-secondary" style={{ width: "100%", cursor: "not-allowed" }}>
                      Organizer Mode
                    </button>
                  )
                ) : registered ? (
                  <button disabled className="btn btn-success" style={{ width: "100%", cursor: "default" }}>
                    ✓ Registered
                  </button>
                ) : isSoldOut ? (
                  <button disabled className="btn btn-danger" style={{ width: "100%", cursor: "not-allowed" }}>
                    Sold Out
                  </button>
                ) : (
                  <button
                    onClick={() => handleRegister(event.id)}
                    disabled={loadingId === event.id}
                    className="btn btn-primary"
                    style={{ width: "100%" }}
                  >
                    {loadingId === event.id ? "Registering..." : "Register Now"}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {initialEvents.length === 0 && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "4rem 2rem", border: "1px dashed var(--card-border)", borderRadius: "var(--border-radius-md)" }}>
            <p style={{ color: "var(--foreground-muted)", fontSize: "1.1rem" }}>No events found. Check back later!</p>
          </div>
        )}
      </div>
    </div>
  );
}
