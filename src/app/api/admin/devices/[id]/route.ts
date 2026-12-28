import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

type Ctx = { params: Promise<{ id: string }> }

/** PATCH: rename, assign/unassign a mall, enable/disable. */
export async function PATCH(request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const body = await request.json().catch(() => null)

  const data: Record<string, unknown> = {}
  if (typeof body?.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 120)
  if (typeof body?.isActive === "boolean") data.isActive = body.isActive
  if (
    typeof body?.orientation === "string" &&
    ["auto", "portrait", "landscape"].includes(body.orientation)
  ) {
    data.orientation = body.orientation
  }
  if (body?.mallId === null || body?.mallId === "unassign") {
    data.mallId = null
  } else if (body?.mallId !== undefined) {
    const mallId = Number(body.mallId)
    if (!Number.isInteger(mallId)) return NextResponse.json({ error: "Invalid mallId" }, { status: 400 })
    const mall = await prisma.mall.findUnique({ where: { id: mallId } })
    if (!mall) return NextResponse.json({ error: "Mall not found" }, { status: 404 })
    data.mallId = mallId
  }

  const device = await prisma.device.update({ where: { id }, data })
  return NextResponse.json(device)
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  await prisma.device.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
