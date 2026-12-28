"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useState, type ReactNode } from "react"
import {
  LayoutDashboard,
  Images,
  Building2,
  ListVideo,
  MonitorSmartphone,
  Settings2,
  LogOut,
  MonitorPlay,
  ExternalLink,
  Menu,
  X,
} from "lucide-react"
import { ToastProvider } from "@/components/ui"

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/banners", label: "Banners", icon: Images },
  { href: "/admin/malls", label: "Malls", icon: Building2 },
  { href: "/admin/playlist", label: "Playlists", icon: ListVideo },
  { href: "/admin/devices", label: "Screens", icon: MonitorSmartphone },
  { href: "/admin/settings", label: "Settings", icon: Settings2 },
]

export default function AdminShell({
  siteName,
  children,
}: {
  siteName: string
  children: ReactNode
}) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const nav = (
    <nav className="flex flex-col gap-1.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            className={`g-nav-item ${active ? "active" : ""}`}
            onClick={() => setMobileOpen(false)}
          >
            <Icon className="h-4.5 w-4.5 h-[18px] w-[18px]" />
            {label}
          </Link>
        )
      })}
    </nav>
  )

  return (
    <ToastProvider>
      <div className="min-h-dvh">
        {/* Desktop sidebar */}
        <aside className="glass fixed inset-y-4 left-4 z-40 hidden w-60 flex-col p-4 lg:flex">
          <Link href="/" className="mb-7 flex items-center gap-3 px-2 pt-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#56a8ff]/85 to-[#a07bff]/85 shadow-[0_6px_20px_rgba(86,140,255,0.4)]">
              <MonitorPlay className="h-4.5 w-4.5 h-[18px] w-[18px] text-white" />
            </span>
            <span className="text-lg font-bold tracking-tight">{siteName}</span>
          </Link>
          {nav}
          <div className="mt-auto space-y-2 pt-4">
            <Link
              href="/display"
              target="_blank"
              className="g-nav-item"
              title="Open the TV display page"
            >
              <ExternalLink className="h-[18px] w-[18px]" />
              Open TV display
            </Link>
            <button className="g-nav-item w-full text-left" onClick={() => signOut({ callbackUrl: "/login" })}>
              <LogOut className="h-[18px] w-[18px]" />
              Sign out
            </button>
          </div>
        </aside>

        {/* Mobile top bar */}
        <div className="sticky top-0 z-40 flex items-center justify-between px-4 py-3 lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#56a8ff]/85 to-[#a07bff]/85">
              <MonitorPlay className="h-4 w-4 text-white" />
            </span>
            <span className="font-bold">{siteName}</span>
          </Link>
          <button
            className="glass p-2.5"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {mobileOpen && (
          <div className="glass mx-4 mb-4 p-3 lg:hidden" onClick={() => setMobileOpen(false)}>
            {nav}
            <button
              className="g-nav-item w-full text-left"
              onClick={() => signOut({ callbackUrl: "/login" })}
            >
              <LogOut className="h-[18px] w-[18px]" />
              Sign out
            </button>
          </div>
        )}

        {/* Content */}
        <main className="px-4 pb-14 pt-6 sm:px-7 lg:pl-[17.5rem] lg:pr-7 lg:pt-9">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </ToastProvider>
  )
}
