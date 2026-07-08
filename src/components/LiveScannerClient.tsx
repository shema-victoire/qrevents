"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { verifyCheckin, manualCheckinToggle } from "@/app/actions/events";
import { Html5Qrcode } from "html5-qrcode";
import { Check, X, Search, RefreshCw, Download, Camera } from "lucide-react";

interface Profile {
  full_name: string;
  email: string;
}

interface Ticket {
  id: number;
  ticket_code: string;
  status: "active" | "used" | "cancelled";
  registered_at: string;
  profiles: Profile | null;
}

interface CheckinLog {
  id: number;
  name: string;
  time: string;
}

interface LiveScannerClientProps {
  eventId: number;
  eventTitle: string;
  eventCapacity: number;
}

export default function LiveScannerClient({
  eventId,
  eventTitle,
  eventCapacity,
}: LiveScannerClientProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [scanning, setScanning] = useState(false);
  
  // Real-time scan result state
  const [scanStatus, setScanStatus] = useState<"idle" | "success" | "error">("idle");
  const [scanMessage, setScanMessage] = useState("");
  const [scannedAttendee, setScannedAttendee] = useState("");

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const supabase = createClient();

  // Load tickets initially
  const fetchTickets = async () => {
    try {
      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id,
          ticket_code,
          status,
          registered_at,
          profiles (
            full_name,
            email
          )
        `)
        .eq("event_id", eventId)
        .order("registered_at", { ascending: false })
        .limit(500);

      if (!error && data) {
        setTickets(data as any);
      }
    } catch (err) {
      console.error("Error fetching tickets:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();

    // Subscribe to real-time changes on the tickets table for this event
    const channel = supabase
      .channel(`realtime-tickets-${eventId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tickets",
          filter: `event_id=eq.${eventId}`,
        },
        () => {
          // Re-fetch all tickets to keep in sync
          fetchTickets();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  // Audio synthesis using Web Audio API
  const playSuccessSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch (e) {
      console.error("Audio error", e);
    }
  };

  const playErrorSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(140, ctx.currentTime);
      
      osc2.type = "sawtooth";
      osc2.frequency.setValueAtTime(143, ctx.currentTime); // Dissonance
      
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      
      osc1.start();
      osc2.start();
      
      osc1.stop(ctx.currentTime + 0.35);
      osc2.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.error("Audio error", e);
    }
  };

  // Start Camera QR Scanner
  const startScanner = async () => {
    if (scanning) return;
    setScanning(true);
    setScanStatus("idle");

    try {
      // Small timeout to ensure container is rendered
      setTimeout(async () => {
        try {
          const html5QrCode = new Html5Qrcode("reader");
          scannerRef.current = html5QrCode;

          await html5QrCode.start(
            { facingMode: "environment" },
            {
              fps: 10,
              qrbox: (w, h) => ({ width: Math.min(w, h) * 0.7, height: Math.min(w, h) * 0.7 }),
            },
            onScanSuccess,
            (err) => {
              // Verbose scan failures are ignored to avoid logging on every camera frame
            }
          );
        } catch (err: any) {
          console.error("Failed to start scanner:", err);
          setScanStatus("error");
          setScanMessage(`Camera Access Failed: ${err.message || err}`);
          setScanning(false);
        }
      }, 300);
    } catch (err) {
      setScanning(false);
    }
  };

  // Stop Camera QR Scanner
  const stopScanner = async () => {
    if (!scanning) return;
    setScanning(false);
    
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
    }
  };

  // On QR Code scanned successfully
  const onScanSuccess = async (decodedText: string) => {
    // Temporarily stop scanner while verifying to prevent multiple scans
    await stopScanner();

    // Flash loading state
    setScanStatus("idle");
    setScanMessage("Verifying ticket...");
    setScannedAttendee("");

    try {
      const response = await verifyCheckin(eventId, decodedText.trim());

      if (response.success) {
        playSuccessSound();
        setScanStatus("success");
        setScannedAttendee(response.data?.attendeeName || "Attendee");
        setScanMessage("Access Granted");
      } else {
        playErrorSound();
        setScanStatus("error");
        setScanMessage(response.error || "Access Denied");
      }
    } catch (err: any) {
      playErrorSound();
      setScanStatus("error");
      setScanMessage("Server error during verification.");
    }

    // Auto-restart scanner after a 2.5 second delay to let organizer see the message
    setTimeout(() => {
      setScanStatus("idle");
      setScanMessage("");
      setScannedAttendee("");
      startScanner();
    }, 2500);
  };

  // Cleanup scanner on component unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(console.error);
      }
    };
  }, []);

  const handleManualCheckin = async (ticketId: number, currentStatus: string) => {
    try {
      const response = await manualCheckinToggle(eventId, ticketId, currentStatus);
      if (!response.success) {
        alert(response.error || "Failed to update checkin status");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Calculated statistics
  const checkedInTickets = tickets.filter(t => t.status === "used");
  const checkedInCount = checkedInTickets.length;
  const percentCheckedIn = Math.round((checkedInCount / Math.max(1, tickets.length)) * 100);

  // Search filter
  const filteredTickets = tickets.filter(ticket => {
    const name = ticket.profiles?.full_name?.toLowerCase() || "";
    const email = ticket.profiles?.email?.toLowerCase() || "";
    const query = searchQuery.toLowerCase();
    return name.includes(query) || email.includes(query);
  });

  // Recent logs list
  const recentLogs: CheckinLog[] = checkedInTickets.slice(0, 5).map(t => ({
    id: t.id,
    name: t.profiles?.full_name || "Unknown",
    time: new Date(t.registered_at).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    })
  }));

  // CSV Export handler
  const exportToCSV = () => {
    if (tickets.length === 0) return;
    
    const headers = ["Ticket ID", "Attendee Name", "Email", "Status", "Registered At"];
    const rows = tickets.map(t => [
      t.id,
      t.profiles?.full_name || "N/A",
      t.profiles?.email || "N/A",
      t.status,
      new Date(t.registered_at).toISOString()
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${eventTitle.replace(/\s+/g, "_")}_Attendance_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ marginTop: "2rem" }}>
      {/* Overview stats & layout control */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "2rem" }} className="auth-split-layout">
        
        {/* Left Column: Webcam Scanner Viewport */}
        <div className="glass-card" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem" }}>
          <h3 style={{ marginBottom: "1rem" }}>Camera QR Scanner</h3>
          
          <div className="scanner-viewport">
            <div id="reader" />
            
            {/* Viewfinder scanner sweeps */}
            {scanning && scanStatus === "idle" && (
              <div className="scanner-viewfinder">
                <div className="scanner-reticle" />
              </div>
            )}

            {/* Glowing Scan Status Overlay */}
            {scanStatus !== "idle" && (
              <div className={`scan-overlay-flash ${scanStatus}`}>
                <div className="scan-overlay-content">
                  {scanStatus === "success" ? (
                    <Check size={48} style={{ color: "var(--success)", marginBottom: "0.5rem" }} />
                  ) : (
                    <X size={48} style={{ color: "var(--danger)", marginBottom: "0.5rem" }} />
                  )}
                  <h2 style={{ fontSize: "1.5rem" }}>{scanMessage}</h2>
                  {scannedAttendee && (
                    <p style={{ marginTop: "0.5rem", fontWeight: "600", fontSize: "1.1rem" }}>
                      {scannedAttendee}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div style={{ marginTop: "1.5rem", width: "100%", display: "flex", gap: "1rem" }}>
            {!scanning ? (
              <button onClick={startScanner} className="btn btn-primary" style={{ width: "100%" }}>
                <Camera size={18} /> Start Scanner Camera
              </button>
            ) : (
              <button onClick={stopScanner} className="btn btn-danger" style={{ width: "100%" }}>
                ⏹️ Stop Scanner
              </button>
            )}
          </div>
        </div>

        {/* Right Column: Real-time Stats & Feed */}
        <div className="glass-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div>
            <h3 style={{ marginBottom: "1.5rem" }}>Live Check-In Stats</h3>
            
            {/* Progress circle */}
            <div className="progress-container" style={{ marginBottom: "2rem" }}>
              <div className="progress-ring-wrapper">
                <svg width="100" height="100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="var(--input-bg)"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    className="progress-ring-circle"
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="var(--success)"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={2 * Math.PI * 40}
                    strokeDashoffset={2 * Math.PI * 40 * (1 - percentCheckedIn / 100)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="progress-text">{percentCheckedIn}%</div>
              </div>
              <div>
                <h2 style={{ fontSize: "2rem" }}>{checkedInCount} / {tickets.length}</h2>
                <p style={{ color: "var(--foreground-muted)", fontSize: "0.9rem" }}>
                  Attendees Checked In
                </p>
              </div>
            </div>

            {/* Live activity feed */}
            <h4 style={{ fontSize: "1rem", marginBottom: "0.75rem" }}>Recent Scan Activity</h4>
            <div className="checkin-feed">
              {recentLogs.map((log, index) => (
                <div key={`${log.id}-${index}`} className="checkin-feed-item">
                  <div>
                    <strong style={{ fontSize: "0.95rem" }}>{log.name}</strong>
                    <div style={{ fontSize: "0.75rem", color: "var(--foreground-muted)" }}>
                      Checked in manually or via scan
                    </div>
                  </div>
                  <span className="badge badge-active" style={{ fontSize: "0.7rem" }}>
                    {log.time}
                  </span>
                </div>
              ))}

              {recentLogs.length === 0 && (
                <p style={{ color: "var(--foreground-muted)", fontSize: "0.9rem", textAlign: "center", padding: "2rem" }}>
                  Waiting for first check-in...
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Panel: Searchable door list */}
      <div className="glass-card" style={{ marginTop: "2rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: "1.5rem" }}>
          <div>
            <h3>Registered Attendees list</h3>
            <p style={{ color: "var(--foreground-muted)", fontSize: "0.85rem" }}>
              Total registrations: {tickets.length}
            </p>
          </div>
          <div style={{ display: "flex", gap: "1rem", flex: 1, justifyContent: "flex-end", maxWidth: "500px" }}>
            <div className="form-group" style={{ margin: 0, flex: 1, flexDirection: "row", position: "relative", alignItems: "center" }}>
              <Search size={18} style={{ position: "absolute", left: "0.75rem", color: "var(--foreground-muted)" }} />
              <input
                type="text"
                placeholder="Search by name or email..."
                className="form-input"
                style={{ width: "100%", paddingLeft: "2.25rem" }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button onClick={exportToCSV} className="btn btn-secondary">
              <Download size={18} /> Export CSV
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "3rem" }}>
            <RefreshCw size={24} className="animate-spin" style={{ color: "var(--primary)", margin: "0 auto 1rem" }} />
            <p style={{ color: "var(--foreground-muted)" }}>Loading attendee roster...</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Registered At</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>
                      <strong style={{ color: "var(--foreground)" }}>
                        {ticket.profiles?.full_name || "N/A"}
                      </strong>
                    </td>
                    <td>{ticket.profiles?.email || "N/A"}</td>
                    <td>{new Date(ticket.registered_at).toLocaleDateString()}</td>
                    <td>
                      <span className={ticket.status === "used" ? "badge badge-used" : "badge badge-active"}>
                        {ticket.status === "used" ? "Checked In" : "Active"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        onClick={() => handleManualCheckin(ticket.id, ticket.status)}
                        className={`btn ${ticket.status === "used" ? "btn-secondary" : "btn-primary"}`}
                        style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
                      >
                        {ticket.status === "used" ? "Undo Checkin" : "Check In"}
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredTickets.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", color: "var(--foreground-muted)", padding: "2rem" }}>
                      No matches found for "{searchQuery}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
