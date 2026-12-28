import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { getSettings, saveSettings } from "@/lib/settings"
import { isValidTransition } from "@/lib/animations"
import { clampInt } from "@/lib/utils"

export async function GET() {
  return NextResponse.json(await getSettings())
}

export async function PUT(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await request.json().catch(() => null)
  const patch: Record<string, string | number> = {}
  if (typeof body?.siteName === "string" && body.siteName.trim()) patch.siteName = body.siteName.trim().slice(0, 60)
  if (body?.transition !== undefined && isValidTransition(body.transition)) patch.transition = String(body.transition)
  if (body?.duration !== undefined) patch.duration = clampInt(body.duration, 2, 600, 10)
  if (body?.speed !== undefined) patch.speed = clampInt(body.speed, 150, 5000, 900)
  // Branding — empty string = back to the built-in default
  if (typeof body?.brandIconUrl === "string") patch.brandIconUrl = body.brandIconUrl.trim().slice(0, 2000)
  if (typeof body?.brandSplashIconUrl === "string")
    patch.brandSplashIconUrl = body.brandSplashIconUrl.trim().slice(0, 2000)
  if (typeof body?.brandSplashBg === "string") {
    const v = body.brandSplashBg.trim()
    // accept hex colors only (or empty = default dark background)
    patch.brandSplashBg = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v) ? v : ""
  }
  if (body?.brandIconSize !== undefined) patch.brandIconSize = clampInt(body.brandIconSize, 64, 512, 160)
  const settings = await saveSettings(patch)
  return NextResponse.json(settings)
}
