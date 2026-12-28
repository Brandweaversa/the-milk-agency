import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getSettings } from "@/lib/settings"
import { isValidTransition } from "@/lib/animations"
import { clampInt } from "@/lib/utils"

export async function GET() {
  const malls = await prisma.mall.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { devices: true } },
      playlist: { include: { _count: { select: { items: true } } } },
    },
  })
  return NextResponse.json(malls)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (!body?.name || !String(body.name).trim()) {
    return NextResponse.json({ error: "Mall name is required" }, { status: 400 })
  }

  // Global settings act as defaults for a new mall
  const settings = await getSettings()

  const mall = await prisma.mall.create({
    data: {
      name: String(body.name).trim().slice(0, 120),
      location: body.location ? String(body.location).slice(0, 500) : null,
      timezone: body.timezone ? String(body.timezone).slice(0, 64) : undefined,
      defaultDuration: clampInt(body.defaultDuration, 2, 600, settings.duration),
      transition: isValidTransition(body.transition) ? String(body.transition) : settings.transition,
      transitionSpeed: clampInt(body.transitionSpeed, 150, 5000, settings.speed),
      muted: typeof body.muted === "boolean" ? body.muted : true,
      showClock: typeof body.showClock === "boolean" ? body.showClock : false,
      playlist: { create: {} },
    },
    include: { playlist: true },
  })
  return NextResponse.json(mall, { status: 201 })
}
