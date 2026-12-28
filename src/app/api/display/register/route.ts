import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { computePlaylistVersion } from "@/lib/version"
import { getSettings, resolveBranding } from "@/lib/settings"

const CODE_ALPHABET = "3456789ABCDEFGHJKMNPQRSTUVWX" // no easily-confused characters

function generatePairingCode(): string {
  let code = ""
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  }
  return code
}

function sanitize(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null
  const v = value.trim()
  return v ? v.slice(0, max) : null
}

/**
 * Public device heartbeat + pairing endpoint.
 * The TV calls this every ~15s. It registers the device, returns whether it is
 * paired to a mall, the playlist version, and any pending remote command.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const deviceId = sanitize(body?.deviceId, 64)
  if (!deviceId) {
    return NextResponse.json({ error: "deviceId is required" }, { status: 400 })
  }

  const model = sanitize(body?.model, 200)
  const resolution = sanitize(body?.resolution, 40)
  const currentBanner = sanitize(body?.currentBanner, 200)

  let device = null
  let created = false
  for (let attempt = 0; attempt < 5 && !device; attempt++) {
    const existing = await prisma.device.findUnique({ where: { id: deviceId } })
    if (existing) {
      device = await prisma.device.update({
        where: { id: deviceId },
        data: {
          lastSeenAt: new Date(),
          ...(model !== null ? { model } : {}),
          ...(resolution !== null ? { resolution } : {}),
          ...(currentBanner !== null ? { currentBanner } : {}),
          ...(body?.ackCommand === true ? { command: "none" } : {}),
        },
      })
      break
    }
    try {
      device = await prisma.device.create({
        data: {
          id: deviceId,
          pairingCode: generatePairingCode(),
          model,
          resolution,
          currentBanner,
        },
      })
      created = true
    } catch {
      // Rare: unique collisions (id or pairingCode) — retry
    }
  }
  if (!device) return NextResponse.json({ error: "Could not register device" }, { status: 500 })

  const branding = resolveBranding(await getSettings())

  let mall = null
  if (device.mallId) {
    const found = await prisma.mall.findUnique({
      where: { id: device.mallId },
      include: { playlist: true },
    })
    if (found && found.isActive) {
      // Content-hash version: identical to what /api/display/playlist returns.
      // Any banner edit, mall setting change, playlist change or branding
      // change produces a new version here, and the TV picks it up on this
      // heartbeat (≤10 s).
      const items = found.playlist
        ? await prisma.playlistItem.findMany({
            where: { playlistId: found.playlist.id, banner: { isActive: true } },
            orderBy: { position: "asc" },
            include: { banner: true },
          })
        : []
      mall = {
        id: found.id,
        name: found.name,
        settings: {
          duration: found.defaultDuration,
          transition: found.transition,
          speed: found.transitionSpeed,
          muted: found.muted,
          showClock: found.showClock,
          timezone: found.timezone,
        },
        version: found.playlist ? computePlaylistVersion(found, items, branding) : null,
      }
    }
  }

  return NextResponse.json({
    paired: Boolean(mall),
    created,
    pairingCode: device.pairingCode,
    deviceName: device.name,
    orientation: device.orientation,
    branding,
    command: device.command,
    mall,
  })
}
