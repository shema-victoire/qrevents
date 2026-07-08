import Link from "next/link";
import { createClient } from "@/utils/supabase/server";

export async function Navbar() {
  const supabase = await createClient();
  
  // Get active session user
  const { data: { user } } = await supabase.auth.getUser();
  
  // Fetch user profile if logged in
  let profile = null;
  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("id, role, full_name")
      .eq("id", user.id)
      .single();
    profile = data;
  }

  // Handle Logout Action
  // We can write a server function or use a form action to call supabase.auth.signOut()
  const handleLogout = async () => {
    "use server";
    const supabaseClient = await createClient();
    await supabaseClient.auth.signOut();
  };

  return (
    <header className="nav-header">
      <div className="nav-container">
        <Link href="/" className="nav-logo">
          QRevents
        </Link>
        <nav className="nav-links">
          <Link href="/" className="nav-link">
            Explore
          </Link>
          
          {profile ? (
            <>
              {profile.role === "organizer" ? (
                <Link href="/dashboard/organizer" className="nav-link">
                  Organizer Panel
                </Link>
              ) : (
                <Link href="/dashboard/attendee" className="nav-link">
                  My Tickets
                </Link>
              )}
              
              <span className="nav-link" style={{ color: "var(--foreground)", fontWeight: 600 }}>
                {profile.full_name} ({profile.role})
              </span>
              
              <form action={handleLogout} style={{ display: "inline" }}>
                <button type="submit" className="btn btn-secondary" style={{ padding: "0.4rem 0.8rem", fontSize: "0.85rem" }}>
                  Sign Out
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="btn btn-primary" style={{ padding: "0.4rem 1rem", fontSize: "0.9rem" }}>
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
