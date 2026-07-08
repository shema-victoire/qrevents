"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

interface Ticket {
  id: number;
  ticket_code: string;
  status: "active" | "used" | "cancelled";
  registered_at: string;
  events: {
    title: string;
    description: string | null;
    location: string;
    event_date: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
}

interface AttendeeTicketsClientProps {
  tickets: Ticket[];
}

export default function AttendeeTicketsClient({ tickets }: AttendeeTicketsClientProps) {
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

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

  const getStatusClass = (status: string) => {
    if (status === "active") return "badge badge-active";
    if (status === "used") return "badge badge-used";
    return "badge badge-cancelled";
  };

  const downloadQR = () => {
    if (!selectedTicket) return;
    const svgElement = document.getElementById("ticket-qr-svg");
    if (!svgElement) return;

    // Convert SVG to PNG
    const svgString = new XMLSerializer().serializeToString(svgElement);
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const URL = window.URL || window.webkitURL || window;
    const blobURL = URL.createObjectURL(svgBlob);
    
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 300;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, 300, 300);
        context.drawImage(image, 10, 10, 280, 280);
        
        const png = canvas.toDataURL("image/png");
        const downloadLink = document.createElement("a");
        downloadLink.href = png;
        downloadLink.download = `Ticket_${selectedTicket.events?.title.replace(/\s+/g, "_")}.png`;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
      }
    };
    image.src = blobURL;
  };

  return (
    <div style={{ marginTop: "2rem" }}>
      <div className="event-grid">
        {tickets.map((ticket) => (
          <div key={ticket.id} className="glass-card event-card">
            <div className="event-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <h3 className="event-card-title">{ticket.events?.title}</h3>
              <span className={getStatusClass(ticket.status)}>
                {ticket.status}
              </span>
            </div>

            <div className="event-card-info" style={{ marginBottom: "1.5rem" }}>
              <div>
                <strong>📅 Date:</strong> {ticket.events ? formatDate(ticket.events.event_date) : "N/A"}
              </div>
              <div>
                <strong>📍 Location:</strong> {ticket.events?.location}
              </div>
              <div>
                <strong>👤 Organizer:</strong> {(ticket.events?.profiles as any)?.full_name || "Unknown"}
              </div>
              <div>
                <strong>🎫 Code:</strong> <code style={{ color: "var(--foreground-muted)" }}>{ticket.ticket_code.slice(0, 8)}...</code>
              </div>
            </div>

            <div className="event-card-footer" style={{ borderTop: "1px solid var(--card-border)", paddingTop: "1rem" }}>
              {ticket.status === "active" ? (
                <button
                  onClick={() => setSelectedTicket(ticket)}
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                >
                  🎟️ View QR Ticket
                </button>
              ) : ticket.status === "used" ? (
                <button
                  disabled
                  className="btn btn-secondary"
                  style={{ width: "100%", opacity: 0.7, cursor: "default" }}
                >
                  ✓ Checked In
                </button>
              ) : (
                <button
                  disabled
                  className="btn btn-danger"
                  style={{ width: "100%", opacity: 0.5, cursor: "not-allowed" }}
                >
                  Cancelled
                </button>
              )}
            </div>
          </div>
        ))}

        {tickets.length === 0 && (
          <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "4rem 2rem", border: "1px dashed var(--card-border)", borderRadius: "var(--border-radius-md)" }}>
            <p style={{ color: "var(--foreground-muted)", fontSize: "1.1rem" }}>You haven't registered for any events yet.</p>
          </div>
        )}
      </div>

      {/* QR Ticket Popup Modal */}
      {selectedTicket && (
        <div className="modal-overlay" onClick={() => setSelectedTicket(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
            <h3 style={{ marginBottom: "0.5rem" }}>Your Entry Pass</h3>
            <p style={{ color: "var(--foreground-muted)", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
              Show this QR code at the door for instant validation.
            </p>

            <div style={{ backgroundColor: "#ffffff", padding: "1.5rem", borderRadius: "12px", display: "inline-block", marginBottom: "1.5rem", boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}>
              <QRCodeSVG
                id="ticket-qr-svg"
                value={selectedTicket.ticket_code}
                size={200}
                bgColor={"#ffffff"}
                fgColor={"#000000"}
                level={"H"}
              />
            </div>

            <div style={{ marginBottom: "1.5rem", textAlign: "left", padding: "1rem", backgroundColor: "var(--input-bg)", borderRadius: "var(--border-radius-sm)", border: "1px solid var(--card-border)" }}>
              <h4 style={{ fontSize: "1rem", marginBottom: "0.25rem" }}>{selectedTicket.events?.title}</h4>
              <p style={{ fontSize: "0.85rem", color: "var(--foreground-muted)" }}>
                📅 {selectedTicket.events ? formatDate(selectedTicket.events.event_date) : ""}
              </p>
              <p style={{ fontSize: "0.85rem", color: "var(--foreground-muted)" }}>
                📍 {selectedTicket.events?.location}
              </p>
            </div>

            <div style={{ display: "flex", gap: "1rem" }}>
              <button onClick={downloadQR} className="btn btn-primary" style={{ flex: 1 }}>
                💾 Download PNG
              </button>
              <button onClick={() => setSelectedTicket(null)} className="btn btn-secondary" style={{ flex: 1 }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
