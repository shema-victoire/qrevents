"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"attendee" | "organizer">("attendee");
  
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  
  const router = useRouter();
  const supabase = createClient();

  // Redirect if already logged in
  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push("/");
        router.refresh();
      }
    };
    checkUser();
  }, [router, supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      if (isSignUp) {
        // Sign Up Flow
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              role: role,
            },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          setErrorMsg(error.message);
        } else {
          setSuccessMsg("Registration successful! Check your email to confirm registration or sign in directly (if email confirmation is disabled in your Supabase settings).");
          // Clear inputs
          setFullName("");
          setEmail("");
          setPassword("");
        }
      } else {
        // Sign In Flow
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          setErrorMsg(error.message);
        } else if (data.session) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.session.user.id)
            .single();

          if (profile?.role === "organizer") {
            router.push("/dashboard/organizer");
          } else {
            router.push("/dashboard/attendee");
          }
          router.refresh();
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-split-layout">
      {/* Brand Hero Pane */}
      <div className="auth-hero-pane">
        <h1 className="auth-hero-title">
          The ultimate event platform.
        </h1>
        <p className="auth-hero-desc">
          QRevents makes it simple to create events, issue secure QR tickets, and scan them at the door with a live, real-time dashboard.
        </p>
      </div>

      {/* Auth Card Pane */}
      <div className="glass-card" style={{ maxWidth: "450px", width: "100%", margin: "0 auto" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>{isSignUp ? "Create an Account" : "Welcome Back"}</h2>
        <p style={{ color: "var(--foreground-muted)", fontSize: "0.9rem", marginBottom: "1.5rem" }}>
          {isSignUp ? "Register as an attendee or event organizer" : "Sign in to manage your tickets and events"}
        </p>

        {errorMsg && (
          <div style={{ backgroundColor: "rgba(239, 68, 68, 0.1)", border: "1px solid var(--danger)", color: "var(--danger)", padding: "0.75rem", borderRadius: "var(--border-radius-sm)", marginBottom: "1rem", fontSize: "0.9rem" }}>
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div style={{ backgroundColor: "rgba(16, 185, 129, 0.1)", border: "1px solid var(--success)", color: "var(--success)", padding: "0.75rem", borderRadius: "var(--border-radius-sm)", marginBottom: "1rem", fontSize: "0.9rem" }}>
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="Alex Smith"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                <label className="form-label">Account Role</label>
                <div style={{ display: "flex", gap: "1rem", marginTop: "0.25rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.95rem" }}>
                    <input
                      type="radio"
                      name="role"
                      value="attendee"
                      checked={role === "attendee"}
                      onChange={() => setRole("attendee")}
                      style={{ accentColor: "var(--primary)" }}
                    />
                    Attendee (Browse & Register)
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.95rem" }}>
                    <input
                      type="radio"
                      name="role"
                      value="organizer"
                      checked={role === "organizer"}
                      onChange={() => setRole("organizer")}
                      style={{ accentColor: "var(--primary)" }}
                    />
                    Organizer (Create & Scan)
                  </label>
                </div>
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              required
              className="form-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group" style={{ marginBottom: "1.5rem" }}>
            <label className="form-label">Password</label>
            <input
              type="password"
              required
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" disabled={loading} className="btn btn-primary" style={{ width: "100%", padding: "0.85rem" }}>
            {loading ? "Please wait..." : isSignUp ? "Sign Up" : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: "1.5rem", textAlign: "center", fontSize: "0.9rem", color: "var(--foreground-muted)" }}>
          {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setErrorMsg("");
              setSuccessMsg("");
            }}
            style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: "600", cursor: "pointer", padding: "0" }}
          >
            {isSignUp ? "Sign In" : "Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
}
