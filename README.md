# MallCast — Mall Digital Signage

A complete, self-hostable digital-signage web app for malls: TV boxes in the mall play rotating
advertising banners; you manage banners, playlists, animations and screens remotely from a glass-style
admin dashboard.

**Stack:** Next.js 16 (App Router, React 19, Tailwind CSS 4) · Prisma 6 → MySQL (cPanel) ·
NextAuth v5 (credentials, JWT sessions) · Vercel Blob for media · deployable on Vercel.

## The two sides

| Side | URL | What it does |
|---|---|---|
| **Mall side (TV)** | `/display` | Fullscreen player. Opens with a pairing code; once assigned to a mall it rotates banners 24/7 with your chosen animations, caches media for offline playback, and reports a heartbeat |
| **Admin side (you)** | `/admin` | Overview, banner library with uploads, mall management, drag & drop playlist builder, screen monitor with remote commands, global settings |

## Feature list

- **Banners** — upload images/videos (Vercel Blob direct upload) or add by URL, auto-thumbnails,
  rename, hide/show, delete (cascades out of playlists).
- **Malls** — each mall has one playlist and unlimited screens. Per-mall playback defaults:
  seconds per image, transition animation, transition speed, video mute, clock overlay, pause.
- **Playlists** — drag & drop builder: drag banners from the library into the ordered playlist,
  reorder by dragging, per-banner duration + animation overrides, live on save.
- **Screens** — auto-registration with 6-digit pairing codes, online/offline status, current banner,
  assign to mall, **orientation (auto / portrait / landscape)**, remote Launch / Refresh /
  **soft Restart** (no flash — playback continues) / Hard reload commands, rename, remove.
- **Power-outage recovery** — a queued **Launch** command resumes playback (and re-fullscreens) the
  moment the box powers back and reconnects; the player itself boots instantly from its cached
  playlist, so a restored box is back on banner 1 within a second of the browser opening.
- **Instant background updates** — the playlist version is a content hash, so ANY change (banner
  edited / hidden / deleted, mall settings, playlist order) reaches every TV within ~10 s: the player
  keeps running, pre-loads the new media in the background and hot-swaps it at the next transition —
  no restart, no blank screen, playback never jumps back to banner 1.
- **Animations** — 19 transition styles (fade, slides, zooms, Ken Burns, flips, cube, blur, wipes,
  reveal, bounce, ripple) plus **Random (shuffle all)**. Global defaults, per-mall settings and
  per-banner overrides; speed slider 150–5000 ms.
- **Branding** — admin-set app icon (browser tab + default splash), splash icon, splash background
  color and icon size (Settings → Branding). Built-in MallCast default icon when unset; changes
  hot-apply to every TV within ~10 seconds.
- **Resilience** — instant start from the cached playlist (no boot wait), playlist + media cached in
  the browser, playback continues when the internet drops, automatic reconnect, wake-lock keeps the
  screen on, fullscreen helper, new banners are pre-loaded before they are shown.
- **Auth** — NextAuth credentials login (single admin from env vars), all admin routes protected.

## Quick start (local)

```bash
npm install            # also runs prisma generate
cp .env.example .env   # then edit values
npx prisma db push     # create tables (MySQL running)
npm run samples        # generate 6 demo banners into public/samples
npm run db:seed        # demo mall + playlist + settings
npm run dev            # http://localhost:3000
```

Log in at `/login` (see `.env` for credentials). Open `/display` for the TV side.

## Deploying (cPanel MySQL + Vercel)

Read **[SETUP-GUIDE.md](./SETUP-GUIDE.md)** — it walks through creating the database in cPanel,
importing `db/schema.sql` via phpMyAdmin, allowing remote MySQL access, deploying to Vercel with the
right environment variables, connecting Vercel Blob, and setting up the TV boxes with a kiosk browser.

## Installable app with PWABuilder

MallCast includes a web app manifest, Android-ready 192px and 512px icons, a maskable icon, and a
service worker registered across the app. To package it with [PWABuilder](https://www.pwabuilder.com/):

1. Deploy MallCast to a public HTTPS URL and configure its database and required environment variables.
2. Enter that production URL in PWABuilder and build the platform package you need.
3. Install and test the generated package on a device, including sign-in and the `/display` player.

PWABuilder packages the deployed web app; it does not bundle the Next.js server, database, or media
storage into the native package. MallCast's admin and live data features therefore need a working
server connection. The service worker provides an offline fallback page and caches display media.

## Project layout

```
prisma/schema.prisma        data model (Mall, Banner, Playlist, PlaylistItem, Device, Setting)
db/schema.sql               plain SQL for phpMyAdmin import
src/app/admin/…             admin dashboard pages (overview, banners, malls, playlist, devices, settings)
src/app/display/            the TV player (pairing, rotation engine, offline cache)
src/app/api/admin/…         protected admin APIs
src/app/api/display/…       public device APIs (register/heartbeat, playlist)
src/lib/animations.ts       the 19-animation catalog shared by admin + TV
src/proxy.ts                auth protection for /admin and /api/admin
src/app/manifest.ts         install metadata and platform icons for PWABuilder
public/sw.js                app-wide offline fallback and banner media caching
scripts/                    gen-samples.mjs, seed.mjs
```

## Env vars

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | `mysql://user:pass@host:3306/dbname` — your cPanel MySQL |
| `AUTH_SECRET` | NextAuth JWT signing secret (generate a long random string) |
| `AUTH_ADMIN_USERNAME` | admin login username (default `admin`) |
| `AUTH_ADMIN_PASSWORD` | admin login password — set a strong one in production |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob storage token (required for uploads on Vercel) |
