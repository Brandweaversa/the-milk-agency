import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { isValidTransition } from "@/lib/animations"
import { clampInt } from "@/lib/utils"

type Ctx = { params: Promise<{ id: string }> } // mall id

/** GET the playlist for a mall (ordered, with banner data). */
export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params
  const mallId = Number(id)
  if (!Number.isInteger(mallId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 })

  const mall = await prisma.mall.findUnique({
    where: { id: mallId },
    include: { playlist: true },
  })
  if (!mall) return NextResponse.json({ error: "Mall not found" }, { status: 404 })

  let playlist = mall.playlist
  if (!playlist) {
    playlist = await prisma.playlist.create({ data: { mallId } })
  }

  const items = await prisma.playlistItem.findMany({
    where: { playlistId: playlist.id },
    orderBy: { position: "asc" },
    include: { banner: true },
  })
  return NextResponse.json({ mall, playlistId: playlist.id, items, version: playlist.updatedAt })
}

/** PUT replaces the full ordered playlist for a mall. */
export async function PUT(request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const mallId = Number(id)
  if (!Number.isInteger(mallId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 })

  const body = await request.json().catch(() => null)
  if (!Array.isArray(body?.items)) {
    return NextResponse.json({ error: "items array is required" }, { status: 400 })
  }

  const mall = await prisma.mall.findUnique({ where: { id: mallId }, include: { playlist: true } })
  if (!mall) return NextResponse.json({ error: "Mall not found" }, { status: 404 })
  const playlist = mall.playlist ?? (await prisma.playlist.create({ data: { mallId } }))

  // Validate and de-duplicate (same banner twice is not supported; admin UI prevents it)
  const seen = new Set<number>()
  const clean: Array<{
    bannerId: number
    position: number
    durationOverride: number | null
    transitionOverride: string | null
  }> = []
  for (let i = 0; i < body.items.length; i++) {
    const raw = body.items[i]
    const bannerId = Number(raw?.bannerId)
    if (!Number.isInteger(bannerId) || seen.has(bannerId)) continue
    seen.add(bannerId)
    clean.push({
      bannerId,
      position: clean.length,
      durationOverride:
        raw?.durationOverride === null || raw?.durationOverride === undefined
          ? null
          : clampInt(raw.durationOverride, 1, 3600, 10),
      transitionOverride: isValidTransition(raw?.transitionOverride) ? String(raw.transitionOverride) : null,
    })
  }

  await prisma.$transaction(async (tx) => {
    await tx.playlistItem.deleteMany({ where: { playlistId: playlist.id } })
    if (clean.length) {
      await tx.playlistItem.createMany({
        data: clean.map((c) => ({ ...c, playlistId: playlist.id })),
      })
    }
    await tx.playlist.update({ where: { id: playlist.id }, data: { updatedAt: new Date() } })
  })

  const items = await prisma.playlistItem.findMany({
    where: { playlistId: playlist.id },
    orderBy: { position: "asc" },
    include: { banner: true },
  })
  return NextResponse.json({ ok: true, items, version: new Date() })
}
