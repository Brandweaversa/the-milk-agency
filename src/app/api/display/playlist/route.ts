import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getSettings, resolveBranding } from "@/lib/settings"
import { computePlaylistVersion } from "@/lib/version"

/**
 * Public playlist endpoint for a paired device.
 * Returns the full playlist (with per-item overrides resolved) + playback settings.
 * `version` is a content hash — it changes as soon as ANYTHING that affects
 * playback changes (playlist items, banner edits, mall playback settings),
 * which is how screens hot-update in the background without restarts.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const deviceId = url.searchParams.get("deviceId")?.trim().slice(0, 64)
  if (!deviceId) return NextResponse.json({ error: "deviceId is required" }, { status: 400 })

  const device = await prisma.device.findUnique({ where: { id: deviceId } })
  if (!device || !device.mallId) {
    return NextResponse.json({ error: "Device not paired" }, { status: 404 })
  }
  const mall = await prisma.mall.findUnique({
    where: { id: device.mallId },
    include: { playlist: true },
  })
  if (!mall || !mall.isActive) {
    return NextResponse.json({ error: "Mall not found or inactive" }, { status: 404 })
  }
  if (!mall.playlist) {
    await prisma.playlist.create({ data: { mallId: mall.id } })
  }

  const items = await prisma.playlistItem.findMany({
    where: { playlistId: mall.playlist!.id, banner: { isActive: true } },
    orderBy: { position: "asc" },
    include: { banner: true },
  })

  const site = await getSettings()
  const branding = resolveBranding(site)

  return NextResponse.json(
    {
      version: computePlaylistVersion(mall, items, branding),
      mallName: mall.name,
      siteName: site.siteName,
      deviceName: device.name,
      orientation: device.orientation,
      branding,
      settings: {
        duration: mall.defaultDuration,
        transition: mall.transition,
        speed: mall.transitionSpeed,
        muted: mall.muted,
        showClock: mall.showClock,
        timezone: mall.timezone,
      },
      items: items.map((item, index) => ({
        key: `${item.bannerId}-${item.id}-${index}`,
        bannerId: item.banner.id,
        name: item.banner.name,
        type: item.banner.type === "video" ? "video" : "image",
        url: item.banner.url,
        thumbUrl: item.banner.thumbUrl,
        duration: item.durationOverride ?? mall.defaultDuration,
        transition: item.transitionOverride ?? mall.transition,
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  )
}
