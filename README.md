# QRevents

Real-time QR-based event check-in platform. Organizers create events with capacity limits, attendees register to receive a unique QR ticket, and at the door organizers scan tickets for instant validation — all updating live.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (React 19, Turbopack, App Router) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com) + custom CSS variables |
| Backend / Database | [Supabase](https://supabase.com) (PostgreSQL, Auth, Realtime) |
| QR Generation | `qrcode.react` |
| QR Scanning | `html5-qrcode` (browser camera scanner) |
| Icons | `lucide-react` |
| Font | Outfit (via `next/font`) |

---

## Prerequisites

- **Node.js** 20 or later
- **npm** (ships with Node.js)
- **Git**
- **A Supabase account** (free tier is enough) — sign up at [supabase.com](https://supabase.com)

---

## Getting Started — Step by Step

### Step 1: Clone the repository

```bash
git clone https://github.com/your-username/qrevents.git
cd qrevents
```

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Set up Supabase

1. Go to [supabase.com](https://supabase.com) and create a new project (free tier works).
2. Once the project is ready, open the **SQL Editor** and paste the entire contents of `supabase/schema.sql` from this repo. Click **Run** to create all tables, policies, indexes, and the trigger.
3. Enable **Realtime** for the `tickets` table (this powers the live scanner):
   - Go to **Database > Replication** in the Supabase dashboard.
   - Under the **Realtime** section, make sure the `tickets` table has its replication enabled.

### Step 4: Set up environment variables

1. In the Supabase dashboard go to **Project Settings > API**.
2. Copy the **Project URL** (looks like `https://xxxxxx.supabase.co`).
3. Copy the **publishable key** (starts with `sb_publishable_...`) — this is the public key safe to use in the browser.
4. In the project root, create a file called `.env.local` with these two lines:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

Replace the values with what you copied from your Supabase dashboard.

> **Never commit `.env.local`** — it is already listed in `.gitignore`.

### Step 5: Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. You will see the landing page with sample data if you have events in the database.

### Step 6: Create your first user

This app does not have a public sign-up page (users register via the login page). To get started:

1. Go to **Authentication > Users** in the Supabase dashboard.
2. Click **Add User** and enter an email + password.
3. Then go to the **SQL Editor** and run this to give the user a profile and make them an organizer:

```sql
INSERT INTO public.profiles (id, email, full_name, role)
VALUES (
  '<the-user-uuid-from-the-auth-users-table>',
  'admin@example.com',
  'Admin',
  'organizer'
);
```

Now you can sign in at `http://localhost:3000/login` with that email and password.

---

## Database Setup

The full schema lives in `supabase/schema.sql`. It includes:

- **4 tables**: `profiles`, `events`, `tickets`, `checkins`
- **Row Level Security (RLS)** policies on every table
- **Automatic profile creation** trigger (fires when a new user signs up via Auth)
- **`active_ticket_counts` view** (bypasses RLS so the landing page can show accurate counts)
- **Composite indexes** for query performance

To apply it, open your Supabase **SQL Editor**, paste the file contents, and run.

---

## Environment Variables

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase dashboard → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase dashboard → Project Settings → API → Publishable Key |

Example `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
```

---

## Folder Structure

```
src/
├── app/
│   ├── actions/events.ts        # Server actions (create event, register, check-in, etc.)
│   ├── auth/callback/route.ts   # OAuth callback handler
│   ├── dashboard/
│   │   ├── attendee/page.tsx    # Attendee dashboard — lists QR tickets
│   │   └── organizer/
│   │       ├── page.tsx         # Organizer dashboard — manage events
│   │       └── scan/[eventId]/  # Live QR scanner page
│   ├── globals.css              # Global styles + CSS variables (light theme)
│   ├── layout.tsx               # Root layout with Navbar + font
│   ├── login/page.tsx           # Sign-in / sign-up page
│   └── page.tsx                 # Landing page (hero, stats, events grid, footer)
├── components/
│   ├── AttendeeTicketsClient.tsx # QR ticket view + download
│   ├── EventListClient.tsx       # Public event cards with register buttons
│   ├── LiveScannerClient.tsx     # Camera QR scanner + attendee list
│   ├── Navbar.tsx                # Top navigation bar (auth-aware)
│   └── OrganizerDashboardClient.tsx # Event creation modal + event cards
├── proxy.ts                      # Next.js middleware (session refresh)
└── utils/supabase/
    ├── client.ts                 # Browser Supabase client
    ├── middleware.ts             # Session update logic
    └── server.ts                 # Server Supabase client
```

---

## Deployment

### Live Site

The app is deployed at [qrevents-weld.vercel.app](https://qrevents-weld.vercel.app).

### Deploy Your Own

1. Push your repo to GitHub.
2. Go to [vercel.com](https://vercel.com) and import the repository.
3. Add the two environment variables (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) in the Vercel project settings.
4. Deploy. Vercel detects Next.js automatically.

Make sure your Supabase project allows requests from your Vercel domain. Usually no extra config is needed, but if you see CORS errors, add the domain in **Supabase → Project Settings → API → Settings**.

---

## Common Issues

### "Failed to load data" or blank pages

Check that the SQL schema has been run. Open the Supabase SQL Editor and verify the tables exist:

```sql
SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
```

### RLS blocking requests

If you see errors like "new row violates row-level security policy", the RLS policies are working correctly but the user does not have permission. Common fixes:

- Make sure the user has a `profiles` row (the trigger should create one on sign-up, but if you created the user manually you need to insert it yourself).
- The `active_ticket_counts` view uses `security_invoker = false` to bypass RLS. If counts still show 0, verify the view exists:

```sql
SELECT * FROM public.active_ticket_counts;
```

### Realtime not updating the scanner

Go to **Database → Replication** in Supabase and check that the `tickets` table has Realtime enabled. Also make sure your Supabase project is on at least the free tier (Realtime is available on all plans).

### Images not showing

This project does not use images (QR codes are inline SVG). If you add images later, make sure to use the Supabase Storage bucket and set the bucket's RLS policies to allow public reads.

### Login redirect not working

After signing in, the app checks the user's `role` column in `profiles` to decide whether to send them to `/dashboard/organizer` or `/dashboard/attendee`. If the profile has no role set, the redirect might fail. Check the `profiles` table:

```sql
SELECT id, role FROM public.profiles WHERE id = 'user-uuid';
```

### Port already in use

Run the dev server on a different port:

```bash
npm run dev -- -p 3001
```
