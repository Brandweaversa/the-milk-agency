# MallCast — Step-by-Step Implementation Guide

From zero to live mall screens: cPanel MySQL → phpMyAdmin → Vercel deploy → TV boxes.
Follow the steps in order; each takes roughly 5–15 minutes.

---

## Step 0 — What you are deploying

One Next.js web app with two sides:

- **`/display`** — open it on each mall TV box (kiosk browser). Shows a pairing code until you
  assign it to a mall; then it rotates banners 24/7.
- **`/admin`** — your remote control. Banners, malls, playlists (drag & drop), screens, settings.
  Login is a single username + password from environment variables (NextAuth).

Data lives in **your cPanel MySQL** database; uploaded banners/videos live in **Vercel Blob**;
the site runs on **Vercel**.

---

## Step 1 — Create the MySQL database in cPanel

1. Log in to cPanel.
2. Open **MySQL® Databases** (under *Databases*).
3. Under *Create New Database*, enter a name, e.g. `mallcast`, and click **Create Database**.
   cPanel prefixes it, so the real name is usually `CPANELUSER_mallcast` — note the exact name.
4. Scroll to *MySQL Users → Add New User*. Create a user, e.g. `mallcast_app`, with a strong
   password. Click **Create User**. Note the exact username (usually `CPANELUSER_mallcast_app`).
5. Back under *Add User To Database*, select the new user and the new database, click **Add**,
   and tick **ALL PRIVILEGES**. Click **Make Changes**.

You now have: database name, username, password — and the host, which is **the server hostname of
your hosting account** (shown in cPanel right sidebar as *Shared IP / Server name*, typically
something like `srv123.main-hosting.eu` or `server123.web-hosting.com`). Not `localhost` — Vercel
connects remotely.

---

## Step 2 — Create the tables via phpMyAdmin

1. In cPanel, open **phpMyAdmin**.
2. Click your new database (`CPANELUSER_mallcast`) in the left sidebar.
3. Open the **Import** tab.
4. Choose the file **`db/schema.sql`** from this project and press **Import** (leave all other
   options default).
5. You should see "Import has been successfully finished" and 6 tables:
   `Mall`, `Banner`, `Playlist`, `PlaylistItem`, `Device`, `Setting`.

Alternative: skip phpMyAdmin and run `npx prisma db push` locally against the remote database —
it creates the same tables.

---

## Step 3 — Allow remote connections (Remote MySQL)

Vercel's servers connect to your database over the internet, so cPanel must allow it:

1. In cPanel, open **Remote MySQL®** (*Databases* section).
2. In *Add Access Host*, enter `%` and click **Add Host**.
   (`%` = allow any host. Your DB is still protected by the strong password.)
3. If your host blocks port 3306 outbound (rare), check with their support; most cPanel hosts
   (Namecheap, Hostinger, GoDaddy, SiteGround etc.) allow it by default.

Test locally before deploying (optional but recommended):

```bash
npm install
cp .env.example .env
# edit .env:
# DATABASE_URL="mysql://CPANELUSER_mallcast_app:YOURPASSWORD@your-server-hostname:3306/CPANELUSER_mallcast"
# AUTH_SECRET, AUTH_ADMIN_USERNAME, AUTH_ADMIN_PASSWORD
npx prisma db push     # should report the database is in sync
npm run db:seed        # optional demo data
npm run dev            # open http://localhost:3000
```

---

## Step 4 — Put the code on GitHub

1. Create a repository on GitHub (e.g. `mallcast`).
2. From the project folder:

```bash
git init
git add .
git commit -m "MallCast initial commit"
git branch -M main
git remote add origin https://github.com/YOURUSER/mallcast.git
git push -u origin main
```

Do **not** commit `.env` (it's already excluded by `.gitignore`) — secrets go into Vercel, not Git.

---

## Step 5 — Deploy to Vercel

1. Go to **vercel.com** → sign in with GitHub.
2. **Add New → Project** → import the `mallcast` repository.
3. Framework preset is detected automatically (**Next.js**). Leave build settings as they are
   (`npm run build` runs `prisma generate && next build --turbopack`).
4. Before clicking Deploy, open **Environment Variables** and add:

   | Name | Value | Notes |
   |---|---|---|
   | `DATABASE_URL` | `mysql://CPANELUSER_mallcast_app:YOURPASSWORD@your-server-hostname:3306/CPANELUSER_mallcast` | from Steps 1–3 |
   | `AUTH_SECRET` | long random string | generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `AUTH_ADMIN_USERNAME` | `admin` | or any username you like |
   | `AUTH_ADMIN_PASSWORD` | a strong password | this is your dashboard login |

5. Click **Deploy**. First deploy takes ~1–2 minutes.
6. Open your production URL (e.g. `https://mallcast.vercel.app`) — you should see the MallCast
   landing page. Log in at `/login`.

Every later `git push` redeploys automatically.

---

## Step 6 — Enable banner/video uploads (Vercel Blob)

Vercel's serverless functions have no disk, so uploads use Vercel Blob storage:

1. In the Vercel dashboard, open your project → **Storage** tab → **Create Database/Store** →
   **Blob** → create it (Hobby plan free tier is fine to start: ~1 GB stored / 10 GB transfer
   per month; upgrade later if you host many large videos).
2. When prompted, **connect it to your project** — Vercel automatically adds the
   `BLOB_READ_WRITE_TOKEN` environment variable.
3. Redeploy if asked (Deployments → latest → Redeploy).

Check: Admin → **Settings** page → *Media storage* should now say "Vercel Blob is connected."

If you prefer not to use Blob, you can still add banners by URL (Admin → Banners → Add by URL),
pointing to any publicly reachable image/video — for example files you upload through cPanel
**File Manager** into `public_html`.

---

## Step 7 — Set up your content (5 minutes in the dashboard)

1. **Malls → Add mall** — name (e.g. *Sandton City*), location, timezone
   (`Africa/Johannesburg`), seconds per image banner, transition animation
   (**Random (shuffle all)** recommended), transition speed, mute videos, clock overlay.
2. **Banners → Upload** — drag images/videos in (JPG/PNG/WebP/GIF/SVG, MP4/WebM/MOV) or
   *Add by URL*. Videos always play to their full length; images show for the configured seconds.
3. **Playlists** — pick the mall, drag banners from the library into the playlist, arrange the
   order by dragging, set per-banner duration/animation overrides if needed → **Save playlist**.
   Screens pick it up within ~15 seconds.

---

## Step 8 — Set up a mall TV box (Android)

The display page is a normal website — the TV box just needs a browser that opens it fullscreen
and keeps it on. **Fully Kiosk Browser** (free on Google Play / APK from fully-kiosk.com) is
purpose-built for this:

1. Install **Fully Kiosk Browser** on the Android TV box (Play Store, or sideload the APK —
   the box is Android 10, so any current APK works).
2. In Fully Kiosk settings:
   - **Start URL** = `https://YOUR-VERCEL-URL/display`
   - **Kiosk mode**: ON (locks the box to this app)
   - **Fullscreen**: ON · **Keep screen on**: ON
   - **Launch on boot / autostart after reboot**: ON
   - **Website auto-reload** (e.g. every 12h): recommended — clears browser memory leaks
   - **Content Refresh / restart app when idle**: recommended
3. Optional — exit kiosk settings with the PIN you set in Fully's settings.

Lightweight alternative: plain Chrome on the box → open the `/display` URL → menu →
*Add to Home screen* → tap for fullscreen. But Fully Kiosk is the reliable 24/7 choice.

---

## Step 9 — Pair the screen with a mall

1. On the TV box, Fully Kiosk opens `/display`. The screen shows **"Pair this screen"** and a
   6-digit code.
2. In the admin dashboard open **Screens** — the new device is listed under *Needs pairing* with
   the same code.
3. Click the mall dropdown on that device → **assign it to the mall**.
4. Within ~15 seconds the TV starts rotating that mall's playlist.

Multiple screens: assign more boxes to the same mall, or different malls — each box identifies
itself by a permanent ID stored in the browser.

---

## Day-2 — controlling everything remotely

| You want to… | Do this |
|---|---|
| Add a new ad | Admin → Banners → Upload → then drag it into the mall's playlist → Save |
| Change the order | Playlists → drag rows → Save |
| Change animation / speed per banner | Playlists → row "FX" dropdown + Duration field |
| Change defaults for a whole mall | Malls → Edit (animation, speed, seconds, mute, clock, pause) |
| Pause a mall (e.g. off-season) | Malls → Edit → *Mall active* off |
| Screen shows wrong content | Screens → **Refresh** command |
| Screen behaves oddly | Screens → **Restart** command (reloads the player page) |
| Change the dashboard password | Vercel → Settings → Environment Variables → edit `AUTH_ADMIN_PASSWORD` → Redeploy |

## How reliable is playback?

- Playlists and banners are **cached in the browser** on every fetch. If the mall's internet
  drops, the TV keeps playing the cached playlist and reconnects automatically (a small
  "Reconnecting" pill appears while it's offline).
- Content changes reach the TVs **automatically within ~10 seconds** — no Refresh needed. The player
  keeps running, pre-loads the new banners in the background and swaps them in at the next transition.
  On boot it starts instantly from its cached playlist, then updates in the background.
- The screen reports a **heartbeat every 10 seconds** — the Screens page shows online/offline,
  what's currently playing, model, resolution and orientation.
- Fully Kiosk's auto-reload + the remote commands cover long-run browser issues.

## Remote commands & power outages

| Button | What it does |
|---|---|
| **Launch** | Queues a launch command. The moment the box powers on and reconnects (heartbeat), it resumes playback, re-locks the screen and re-enters fullscreen — zero interaction. Use this after power outages. It works even while the screen shows offline. |
| **Refresh** | Re-pulls the playlist seamlessly — the show keeps playing. |
| **Restart** | **Soft restart** — everything (playlist, settings, branding) is re-applied in the background while the current banner keeps playing. No flash, no reload, no jump back to banner 1. |
| **Hard reload** (power icon) | Full page reload — only for stubborn browser glitches. The page background is dark, so there is no white flash. |

For a **full cold start after power outage**, configure the kiosk browser on the TV box to reopen
the page automatically when the box boots (Fully Kiosk: *Settings → Device Management → Launch on
boot / Keep screen on / Restart app on crash*; most TV box launchers can also pin the browser).
Once the browser opens `/display`, the app starts instantly from cache — no waiting.

## Branding & splash screen

Settings → **Branding & splash screen**:

- **App icon** — shown as the browser/favicon icon on every device and as the default splash icon.
  Upload an image (PNG/JPG/WebP/SVG) or paste a URL; "Default" restores the built-in MallCast icon.
- **Splash icon** — the big icon on the TV while the app starts (defaults to the app icon).
- **Splash background** — solid color behind the splash, or the default dark navy.
- **Icon size** — slider 64–480 px for the splash icon.

Changes save via **Save settings** and hot-apply to all TVs within ~10 seconds.

## Upgrading an existing deployment

If you deployed an earlier version and your database already has data, apply this one-time change:

1. **phpMyAdmin → your database → SQL tab** → paste and run
   [`db/migration-2025-12-orientation.sql`](./db/migration-2025-12-orientation.sql)
   (a single `ALTER TABLE` that adds the `Device.orientation` column, default `auto`).
2. Deploy the new code (push to GitHub → Vercel redeploys).
3. On each TV box, reload `/display` once (remote Restart works). From then on every change
   hot-applies in the background.

**Screen orientation:** your screens are 1080 × 1920 (vertical). Open **Screens**, pick the screen,
and set **Orientation**:

- **Auto (default)** — the player trusts the TV box browser's viewport.
- **Portrait (vertical)** — content is composed for a vertical screen; if the box's browser still
  outputs a landscape picture (very common on Android TV boxes even with a vertical panel), the
  player rotates the stage 90° so banners fill the tall screen exactly.
- **Landscape (horizontal)** — same, the other direction, for horizontal screens.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Vercel build fails on DB | `DATABASE_URL` missing/typo, or Remote MySQL (`%`) not added — test from your PC first |
| `P1001 can't reach database` on Vercel | Wrong hostname (must be the **server hostname**, not `localhost`), or host blocks remote MySQL |
| `ER_ACCESS_DENIED_ERROR` | Wrong DB user/password, or user not granted ALL PRIVILEGES on that DB |
| Pages load but /admin redirects to login forever | `AUTH_SECRET` not set, or changed after login — log in again |
| Upload fails on Vercel | Vercel Blob not connected (Step 6) — check Settings page shows "connected" |
| TV stuck on "Pair this screen" | Device not assigned to a mall in Screens, or mall is inactive |
| Screen black / "Cannot reach MallCast" | No internet on the box, or site down — check the box's WiFi, then Vercel status |
| Video plays without sound | Mall is muted by default — Malls → Edit → mute off ( autoplay-with-sound may still require one tap on the screen ) |
| Uploads too large | Blob free tier allows up to 200 MB per file; prefer compressed MP4 (1080p, H.264) |
| Wrong time on the clock | Malls → Edit → timezone |

## Security notes

- The admin dashboard and all admin APIs are protected by NextAuth + middleware; only the two
  `/api/display/*` endpoints are public (device-scoped, no data beyond its own playlist).
- Use a strong `AUTH_ADMIN_PASSWORD` and a fresh `AUTH_SECRET`.
- Your MySQL password lives only in Vercel environment variables — never commit it to Git.
- If a TV box is stolen, remove its device in Screens — it will be stuck on the pairing screen
  and its cache expires with a playlist version change.
