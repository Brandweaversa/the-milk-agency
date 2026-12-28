import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const [malls, banners, devices, playlistItems] = await Promise.all([
    prisma.mall.count(),
    prisma.banner.count(),
    prisma.device.findMany({ select: { id: true, lastSeenAt: true, mallId: true } }),
    prisma.playlistItem.count(),
  ])

  const now = Date.now()
  const online = devices.filter(
    (d) => d.lastSeenAt && now - d.lastSeenAt.getTime() < 45_000
  ).length
  const paired = devices.filter((d) => d.mallId).length

  const recentBanners = await prisma.banner.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    select: { id: true, name: true, type: true, url: true, thumbUrl: true, createdAt: true },
  })

  return NextResponse.json({
    malls,
    banners,
    devices: devices.length,
    devicesOnline: online,
    devicesPaired: paired,
    playlistItems,
    recentBanners,
  })
}
