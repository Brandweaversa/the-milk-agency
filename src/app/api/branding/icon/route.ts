import { NextResponse } from "next/server"
import { getSettings } from "@/lib/settings"

// Always resolve at request time — the icon comes from the live DB settings.
export const dynamic = "force-dynamic"

/**
 * Public favicon/app-icon endpoint.
 * Serves the admin-configured app icon (Vercel Blob URL, /uploads path, or a
 * data URI) — falls back to the built-in MallCast icon when none is set.
 * Referenced from the root layout so the browser tab always shows the brand.
 */
export async function GET(request: Request) {
  const s = await getSettings()
  const target = s.brandIconUrl?.trim() ? s.brandIconUrl.trim() : ""

  // Admin pasted a data URI — serve it inline (redirects can't carry data URIs)
  if (target.startsWith("data:")) {
    const m = target.match(/^data:([^;,]+)(;base64)?,(.*)$/)
    if (m) {
      const [, mime, isB64, payload] = m
      const body: Buffer | string = isB64
        ? Buffer.from(payload, "base64")
        : decodeURIComponent(payload)
      return new NextResponse(body as BodyInit, {
        headers: { "Content-Type": mime, "Cache-Control": "public, max-age=300" },
      })
    }
  }

  if (target) {
    return NextResponse.redirect(new URL(target, request.url), 307)
  }
  return NextResponse.redirect(new URL("/mallcast-icon.svg", request.url), 307)
}
