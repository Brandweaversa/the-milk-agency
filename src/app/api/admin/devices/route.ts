import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

/** List all devices (pairing codes included so the admin can match physical screens). */
export async function GET() {
  const devices = await prisma.device.findMany({
    orderBy: { createdAt: "desc" },
    include: { mall: { select: { id: true, name: true } } },
  })
  return NextResponse.json(devices)
}
