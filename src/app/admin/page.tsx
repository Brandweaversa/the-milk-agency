"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Building2,
  Images,
  MonitorSmartphone,
  ListVideo,
  CircleCheck,
  Circle,
  TriangleAlert,
  ArrowRight,
  RefreshCw,
} from "lucide-react"
import { PageHeader, Spinner, jfetch } from "@/components/ui"

type Stats = {
  malls: number
  banners: number
  devices: number
  devicesOnline: number
  devicesPaired: number
  playlistItems: number
  recentBanners: Array<{
    id: number
    name: string
    type: string
    url: string
    thumbUrl: string | null
    createdAt: string
  }>
}

type StorageInfo = { blob: boolean; username?: string }

export default function AdminOverview() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    try {
      const [s, st] = await Promise.all([
        jfetch<Stats>("/api/admin/stats"),
        jfetch<StorageInfo>("/api/admin/storage"),
      ])
      setStats(s)
      setStorage(st)
    } catch {
      // stats endpoint is public-safe; if it fails the DB is down — show empty
    }
  }

  if (!stats) return <Spinner label="Loading overview…" />

  const steps = [
    { done: stats.malls > 0, label: "Create your first mall", href: "/admin/malls" },
    { done: stats.banners > 0, label: "Upload banners to the library", href: "/admin/banners" },
    {
      done: stats.playlistItems > 0,
      label: "Build a playlist (drag & drop banners in order)",
      href: "/admin/playlist",
    },
    {
      done: stats.devicesPaired > 0,
      label: "Open /display on the TV box and assign the screen to a mall",
      href: "/admin/devices",
    },
  ]

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle="Everything at a glance — banners, malls, playlists and the TV boxes playing them."
        actions={
          <button className="g-btn g-btn-sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Building2 className="h-5 w-5 text-accent" />}
          label="Malls"
          value={stats.malls}
          href="/admin/malls"
        />
        <StatCard
          icon={<Images className="h-5 w-5 text-accent2" />}
          label="Banners"
          value={stats.banners}
          href="/admin/banners"
        />
        <StatCard
          icon={<MonitorSmartphone className="h-5 w-5 text-ok" />}
          label="Screens online"
          value={`${stats.devicesOnline} / ${stats.devices}`}
          href="/admin/devices"
        />
        <StatCard
          icon={<ListVideo className="h-5 w-5 text-warn" />}
          label="Playlist items"
          value={stats.playlistItems}
          href="/admin/playlist"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        {/* Getting started */}
        <div className="glass p-6 lg:col-span-3">
          <h2 className="mb-4 text-lg font-bold tracking-tight">Getting started</h2>
          <div className="space-y-2.5">
            {steps.map((s) => (
              <Link
                key={s.label}
                href={s.href}
                className="glass-inset flex items-center gap-3 px-4 py-3 transition hover:border-white/30"
              >
                {s.done ? (
                  <CircleCheck className="h-5 w-5 shrink-0 text-ok" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-soft" />
                )}
                <span className={`flex-1 text-sm ${s.done ? "text-soft line-through" : ""}`}>
                  {s.label}
                </span>
                {!s.done && <ArrowRight className="h-4 w-4 text-soft" />}
              </Link>
            ))}
          </div>
        </div>

        {/* Storage + live screens */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          {storage && !storage.blob && (
            <div className="glass border-[#ffc75a]/30 p-5">
              <div className="flex items-start gap-3">
                <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
                <div className="text-sm">
                  <div className="font-semibold">Vercel Blob storage not configured</div>
                  <p className="mt-1 text-soft text-xs leading-relaxed">
                    Uploads currently use local storage, which does not persist on Vercel. Set the{" "}
                    <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
                      BLOB_READ_WRITE_TOKEN
                    </code>{" "}
                    environment variable before going live — see the setup guide, Settings page.
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="glass flex-1 p-6">
            <h2 className="mb-4 text-lg font-bold tracking-tight">Banner library</h2>
            {stats.recentBanners.length === 0 ? (
              <p className="text-soft text-sm">
                No banners yet — upload images or videos in the Banners section.
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-2.5">
                {stats.recentBanners.map((b) => (
                  <Link
                    key={b.id}
                    href="/admin/banners"
                    className="group relative aspect-[16/10] overflow-hidden rounded-xl border border-white/15 bg-black/30"
                    title={b.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.thumbUrl || b.url}
                      alt={b.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  href: string
}) {
  return (
    <Link href={href} className="glass glass-hover p-5">
      <div className="flex items-center justify-between">
        {icon}
        <ArrowRight className="h-4 w-4 text-soft opacity-0 transition-opacity hover:opacity-100" />
      </div>
      <div className="mt-4 text-3xl font-bold tracking-tight">{value}</div>
      <div className="mt-1 text-xs font-medium uppercase tracking-wider text-soft">{label}</div>
    </Link>
  )
}

