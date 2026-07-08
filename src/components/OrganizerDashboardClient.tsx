"use client";

import { useState } from "react";
import { createEvent } from "@/app/actions/events";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Event {
  id: number;
  title: string;
  description: string | null;
  location: string;
  event_date: string;
  capacity: number;
  is_published: boolean;
  created_at: string;
}

interface OrganizerDashboardClientProps {
  events: Event[];
  ticketCounts: Record<number, number>;
}

export default function OrganizerDashboardClient({
  events,
  ticketCounts,
}: OrganizerDashboardClientProps) {
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  
  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [capacity, setCapacity] = useState("100");

  const router = useRouter();

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    try {
      const response = await createEvent({
        title,
        description,
        location,
        eventDate,
        capacity: Number(capacity),
      });

      if (response.success) {
        setShowModal(false);
        // Reset form fields
        setTitle("");
        setDescription("");
        setLocation("");
        setEventDate("");
        setCapacity("100");
        router.refresh();
      } else {
        setErrorMsg(response.error || "Failed to create event.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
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
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
        <h2 style={{ fontSize: "1.5rem" }}>Your Events</h2>
        <button onClick={() => setShowModal(true)} className="btn btn-primary">
          ➕ Create New Event
        </button>
      </div>

      <div className="event-grid">
        {events.map((event) => {
          const registered = ticketCounts[event.id] || 0;
          const percentFull = Math.min(100, Math.round((registered / event.capacity) * 100));

          return (
            <div key={event.id} className="glass-card event-card">
              <div className="event-card-header">
                <span className="badge badge-active" style={{ fontSize: "0.7rem", marginBottom: "0.5rem" }}>
                  Published
                </span>
                <h3 className="event-card-title">{event.title}</h3>
              </div>

              <div className="event-card-info" style={{ marginBottom: "1.25rem" }}>
                <div>
                  <strong>📅 Date:</strong> {formatDate(event.event_date)}
                </div>
                <div>
                  <strong>📍 Location:</strong> {event.location}
                </div>
                <div>
                  <strong>🎟️ Capacity:</strong> {registered} / {event.capacity} registered
                </div>
              </div>

              {/* Progress bar */}
              <div style={{ marginBottom: "1.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--foreground-muted)", marginBottom: "0.35rem" }}>
                  <span>Capacity Filled</span>
                  <span>{percentFull}%</span>
                </div>
                <div style={{ height: "6px", backgroundColor: "var(--input-bg)", borderRadius: "3px", overflow: "hidden", border: "1px solid var(--card-border)" }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${percentFull}%`,
                      backgroundColor: percentFull >= 100 ? "var(--danger)" : "var(--primary)",
                      boxShadow: percentFull >= 100 ? "0 0 10px var(--danger-glow)" : "0 0 10px var(--primary-glow)",
                      transition: "width 0.5s ease",
                    }}
                  />
                </div>
              </div>

              <div className="event-card-footer" style={{ borderTop: "1px solid var(--card-border)", paddingTop: "1rem" }}>
                <Link
                  href={`/dashboard/organizer/scan/${event.id}`}
                  className="btn btn-success"
                  style={{ width: "100%" }}
                >
                  ⚡ Open Check-In Portal
                </Link>
              </div>
            </div>
          );
        })}

        {events.length === 0 && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "4rem 2rem", border: "1px dashed var(--card-border)", borderRadius: "var(--border-radius-md)" }}>
            <p style={{ color: "var(--foreground-muted)", fontSize: "1.1rem", marginBottom: "1.5rem" }}>You haven't created any events yet.</p>
            <button onClick={() => setShowModal(true)} className="btn btn-primary">
              Create Your First Event
            </button>
          </div>
        )}
      </div>

      {/* Create Event Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "550px" }}>
            <h3 style={{ marginBottom: "0.5rem" }}>Create New Event</h3>
            <p style={{ color: "var(--foreground-muted)", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
              Fill in the details to publish your event page.
            </p>

            {errorMsg && (
              <div style={{ backgroundColor: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--danger)", color: "var(--danger)", padding: "0.75rem", borderRadius: "var(--border-radius-sm)", marginBottom: "1rem", fontSize: "0.9rem" }}>
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateEvent}>
              <div className="form-group">
                <label className="form-label">Event Title</label>
                <input
                  type="text"
                  required
                  placeholder="Tech Conference 2026"
                  className="form-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Location / Platform</label>
                <input
                  type="text"
                  required
                  placeholder="Metropolitan Hall, NY or Zoom Link"
                  className="form-input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div className="form-group">
                  <label className="form-label">Event Date & Time</label>
                  <input
                    type="datetime-local"
                    required
                    className="form-input"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Max Capacity</label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="form-input"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                <label className="form-label">Event Description</label>
                <textarea
                  placeholder="Describe what your event is about..."
                  className="form-input"
                  style={{ minHeight: "100px", resize: "vertical" }}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end" }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="btn btn-primary">
                  {loading ? "Creating..." : "Publish Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
