import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const bannerId = Number(id)
  if (!Number.isInteger(bannerId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 })
  }
  const body = await request.json().catch(() => null)
  const data: { name?: string; isActive?: boolean } = {}
  if (typeof body?.name === "string" && body.name.trim()) data.name = body.name.trim().slice(0, 120)
  if (typeof body?.isActive === "boolean") data.isActive = body.isActive

  const banner = await prisma.banner.update({ where: { id: bannerId }, data })
  return NextResponse.json(banner)
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const bannerId = Number(id)
  if (!Number.isInteger(bannerId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 })
  }
  await prisma.banner.delete({ where: { id: bannerId } })
  return NextResponse.json({ ok: true })
}
