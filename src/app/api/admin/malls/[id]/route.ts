import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { isValidTransition } from "@/lib/animations"
import { clampInt } from "@/lib/utils"

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const mallId = Number(id)
  if (!Number.isInteger(mallId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 })

  const body = await request.json().catch(() => null)
  const data: Record<string, unknown> = {}
  if (typeof body?.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 120)
  if (typeof body?.location === "string") data.location = body.location.slice(0, 500)
  if (typeof body?.timezone === "string") data.timezone = body.timezone.slice(0, 64)
  if (body?.defaultDuration !== undefined) data.defaultDuration = clampInt(body.defaultDuration, 2, 600, 10)
  if (body?.transitionSpeed !== undefined) data.transitionSpeed = clampInt(body.transitionSpeed, 150, 5000, 900)
  if (body?.transition !== undefined && isValidTransition(body.transition)) data.transition = String(body.transition)
  if (typeof body?.muted === "boolean") data.muted = body.muted
  if (typeof body?.showClock === "boolean") data.showClock = body.showClock
  if (typeof body?.isActive === "boolean") data.isActive = body.isActive

  const mall = await prisma.mall.update({ where: { id: mallId }, data })
  return NextResponse.json(mall)
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const mallId = Number(id)
  if (!Number.isInteger(mallId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 })
  await prisma.mall.delete({ where: { id: mallId } })
  return NextResponse.json({ ok: true })
}
