import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { guessMediaType } from "@/lib/utils"

export async function GET() {
  const banners = await prisma.banner.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { items: true } } },
  })
  return NextResponse.json(banners)
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (!body?.url || !body?.name) {
    return NextResponse.json({ error: "name and url are required" }, { status: 400 })
  }
  const type = body.type === "video" || guessMediaType(body.url, "") === "video" ? "video" : "image"

  const banner = await prisma.banner.create({
    data: {
      name: String(body.name).slice(0, 120),
      type,
      url: String(body.url),
      thumbUrl: body.thumbUrl ? String(body.thumbUrl).slice(0, 1_000_000) : null,
      sizeBytes: Number.isFinite(body.sizeBytes) ? Number(body.sizeBytes) : null,
    },
  })
  return NextResponse.json(banner, { status: 201 })
}
