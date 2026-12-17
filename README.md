# Event Gift Lottery

A simple live gift draw for events. Register the ticket numbers you hand out, press **DRAW WINNER**, and the app rolls numbers on screen for 10 seconds before revealing the winner with confetti. Winners are saved and never drawn again.

Built with Next.js (App Router), TypeScript, Tailwind CSS and Supabase. Deploys to Vercel.

---

## 1. Set up Supabase (about 3 minutes)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. (It is safe to run again later.)
3. Open **Project Settings → API** (or **API Keys**) and copy:
   - the **Project URL** → `SUPABASE_URL`
   - the **service_role** key, or a new-style **secret** key (`sb_secret_…`) → `SUPABASE_SERVICE_ROLE_KEY`

> The service key is used only on the server. The database tables are locked so the public "anon" key cannot read or change anything.

## 2. Environment variables

| Variable | What it is |
| --- | --- |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role or secret key (server-only — never add `NEXT_PUBLIC_`) |
| `ADMIN_PASSWORD` | The admin log-in password. Use something long and unique. |
| `SESSION_SECRET` | A random string of 32+ characters. Generate one with `openssl rand -hex 32` |

Changing `ADMIN_PASSWORD` automatically logs out every admin session.

## 3. Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

## 4. Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, click **Add New → Project** and import the repository (framework is detected as Next.js).
3. Add the four environment variables above under **Environment Variables**.
4. Click **Deploy**.

If a variable is missing, the app shows a "Setup required" page listing what to add.

---

## Running the event

1. Open the app and click **Admin** to log in.
2. Under **Add participants**, enter the number range you handed out (for example 1 to 100) and click **Add numbers**. Add more ranges any time; numbers already registered are skipped.
3. Optionally set the event name and upload a logo (PNG, JPG, WEBP, GIF or SVG, up to 1 MB).
4. Click **Presentation mode** for a full-screen view on the projector (press **Esc** or **Exit** to leave).
5. Click **DRAW WINNER** and the draw begins. (If you are not logged in on that device, it asks you to log in once first.)
6. The winner is revealed after 10 seconds, added to the winners list and excluded from future draws.

**Using two screens:** any other device with the app open (for example a laptop driving the projector) picks up a new draw within about 3 seconds and plays the same animation, so you can draw from a phone while the projector shows the result.

**Reset:** in the Admin panel, **Clear draw history** keeps the numbers but makes everyone eligible again; **Reset everything** removes all numbers and winners. Both require typing `RESET`.

---

## How fairness and safety are handled

- **Secure random selection:** the winner is chosen on the server with Node's `crypto.randomInt`, from the numbers that have not won yet. The rolling numbers on screen are only for show.
- **No duplicate winners:** the database has a unique constraint on the winning ticket, so a number can never be stored as a winner twice.
- **No accidental double draws:** each draw is recorded by a Postgres function that holds a lock and checks the number of winners the screen expected. If two draws are started at the same moment (double click, two tabs, two devices), only one succeeds; the other is told to refresh.
- **Password checked on the server:** the admin password is only ever compared on the server (constant-time). The admin session is a signed, HTTP-only, SameSite=strict cookie that lasts 12 hours. Only a logged-in admin can start a draw, so visitors who open the link cannot.
- **Database locked down:** row-level security is on and the public roles have no access to tables or functions; only the server's service key can use them.
- **Validation:** ranges must be whole numbers from 1 to 1,000,000, at most 10,000 per range and 10,000 participants in total. Logos are checked for type and size.

Failed password attempts are slowed down and limited per IP address. On Vercel, this limit is kept per server instance, so it slows guessing rather than blocking it completely; a long password is the real protection.

## Project structure

```
supabase/schema.sql          Tables, locks and database functions (run once)
src/app/page.tsx             Loads the current state on the server
src/app/api/…                state, draw, participants, reset, settings, logo, auth
src/lib/                     Supabase client, auth, draw logic, helpers
src/components/LotteryApp.tsx  Main screen, syncing and the draw animation
src/components/Stage.tsx     The big number display and DRAW WINNER button
src/components/…             Participants grid, winners list, admin panel, dialogs
```
