import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

type Ctx = { params: Promise<{ id: string }> }
const COMMANDS = new Set(["none", "refresh", "restart"])

/** POST a remote command for a screen (refresh playlist / restart player). */
export async function POST(request: Request, { params }: Ctx) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const body = await request.json().catch(() => null)
  const command = String(body?.command ?? "")
  if (!COMMANDS.has(command)) {
    return NextResponse.json({ error: "command must be none, refresh or restart" }, { status: 400 })
  }
  const device = await prisma.device.update({ where: { id }, data: { command } })
  return NextResponse.json(device)
}
