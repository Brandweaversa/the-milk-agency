import { prisma } from "@/lib/prisma"

export interface GlobalSettings {
  siteName: string
  transition: string // animation key or "random" — default for new malls
  duration: number // default seconds per image banner
  speed: number // default transition duration ms
}

export const DEFAULT_SETTINGS: GlobalSettings = {
  siteName: "MallCast",
  transition: "random",
  duration: 10,
  speed: 900,
}

export async function getSettings(): Promise<GlobalSettings> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: ["siteName", "transition", "duration", "speed"] } },
  })
  const map = new Map(rows.map((r) => [r.key, r.value]))
  return {
    siteName: map.get("siteName") ?? DEFAULT_SETTINGS.siteName,
    transition: map.get("transition") ?? DEFAULT_SETTINGS.transition,
    duration: Number(map.get("duration") ?? DEFAULT_SETTINGS.duration) || DEFAULT_SETTINGS.duration,
    speed: Number(map.get("speed") ?? DEFAULT_SETTINGS.speed) || DEFAULT_SETTINGS.speed,
  }
}

export async function saveSettings(patch: Partial<GlobalSettings>): Promise<GlobalSettings> {
  const entries = Object.entries(patch).filter(([, v]) => v !== undefined)
  for (const [key, value] of entries) {
    await prisma.setting.upsert({
      where: { key },
      update: { value: String(value) },
      create: { key, value: String(value) },
    })
  }
  return getSettings()
}
