import Link from "next/link"
import { auth } from "@/auth"
import { MonitorPlay, LayoutDashboard, TvMinimal } from "lucide-react"

export default async function Home() {
  const session = await auth()

  return (
    <main className="flex min-h-dvh items-center justify-center p-6 landing-main">
      <div className="w-full max-w-3xl landing-shell">
        <div className="glass-strong p-10 text-center sm:p-14 landing-panel">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#56a8ff]/80 to-[#a07bff]/80 shadow-[0_10px_30px_rgba(86,140,255,0.45)] landing-logo">
            <MonitorPlay className="h-8 w-8 text-white landing-logo-icon" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl landing-title">MallCast</h1>
          <p className="mx-auto mt-4 max-w-md text-soft text-lg landing-copy">
            Digital signage for malls. Rotate advertising banners on your TV boxes and manage
            everything remotely — banners, playlists, animations and screens.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 landing-actions">
            <Link
              href={session ? "/admin" : "/login"}
              className="glass glass-hover group flex flex-col items-center gap-3 p-7 landing-action"
            >
              <LayoutDashboard className="h-7 w-7 text-accent transition-transform group-hover:scale-110 landing-action-icon" />
              <div className="text-lg font-semibold landing-action-title">
                {session ? "Open Dashboard" : "Admin Login"}
              </div>
              <p className="text-soft text-sm landing-action-copy">
                {session ? "Manage banners, malls and screens" : "Manage banners, malls and screens"}
              </p>
            </Link>
            <Link
              href="/display"
              className="glass glass-hover group flex flex-col items-center gap-3 p-7 landing-action"
            >
              <TvMinimal className="h-7 w-7 text-accent2 transition-transform group-hover:scale-110 landing-action-icon" />
              <div className="text-lg font-semibold landing-action-title">TV Screen</div>
              <p className="text-soft text-sm landing-action-copy">Open this on your mall TV box to start playing</p>
            </Link>
          </div>

          <p className="mt-8 text-soft text-xs landing-tip">
            Tip: on the TV box, open the <span className="font-semibold text-ink">TV Screen</span>{" "}
            link in a kiosk browser (e.g. Fully Kiosk Browser) so it starts automatically and stays
            on 24/7.
          </p>
        </div>
      </div>
    </main>
  )
}
