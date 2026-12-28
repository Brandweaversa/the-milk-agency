import { prisma } from "@/lib/prisma"

export interface GlobalSettings {
  siteName: string
  transition: string // animation key or "random" — default for new malls
  duration: number // default seconds per image banner
  speed: number // default transition duration ms
  // Branding — empty strings mean "use the built-in default"
  brandIconUrl: string // app icon (favicon + splash); "" = /mallcast-icon.svg
  brandSplashIconUrl: string // icon shown on the TV splash; "" = same as app icon
  brandSplashBg: string // splash background color (hex) or "" = default dark
  brandIconSize: number // splash icon size in px (64–512)
}

export const DEFAULT_SETTINGS: GlobalSettings = {
  siteName: "MallCast",
  transition: "random",
  duration: 10,
  speed: 900,
  brandIconUrl: "",
  brandSplashIconUrl: "",
  brandSplashBg: "",
  brandIconSize: 160,
}

export const DEFAULT_ICON = "/mallcast-icon.svg"

const SETTING_KEYS = [
  "siteName",
  "transition",
  "duration",
  "speed",
  "brandIconUrl",
  "brandSplashIconUrl",
  "brandSplashBg",
  "brandIconSize",
]

/** Branding as delivered to the TV screens / favicon (defaults resolved). */
export interface Branding {
  siteName: string
  iconUrl: string
  splashIconUrl: string
  splashBg: string
  iconSize: number
}

export function resolveBranding(s: GlobalSettings): Branding {
  const iconUrl = s.brandIconUrl?.trim() ? s.brandIconUrl.trim() : DEFAULT_ICON
  const splashIconUrl = s.brandSplashIconUrl?.trim() ? s.brandSplashIconUrl.trim() : iconUrl
  const size = Math.round(
    Math.min(512, Math.max(64, Number(s.brandIconSize) || DEFAULT_SETTINGS.brandIconSize))
  )
  return {
    siteName: s.siteName || DEFAULT_SETTINGS.siteName,
    iconUrl,
    splashIconUrl,
    splashBg: s.brandSplashBg?.trim() ?? "",
    iconSize: size,
  }
}

export async function getSettings(): Promise<GlobalSettings> {
  const rows = await prisma.setting.findMany({ where: { key: { in: SETTING_KEYS } } })
  const map = new Map(rows.map((r) => [r.key, r.value]))
  return {
    siteName: map.get("siteName") ?? DEFAULT_SETTINGS.siteName,
    transition: map.get("transition") ?? DEFAULT_SETTINGS.transition,
    duration: Number(map.get("duration") ?? DEFAULT_SETTINGS.duration) || DEFAULT_SETTINGS.duration,
    speed: Number(map.get("speed") ?? DEFAULT_SETTINGS.speed) || DEFAULT_SETTINGS.speed,
    brandIconUrl: map.get("brandIconUrl") ?? DEFAULT_SETTINGS.brandIconUrl,
    brandSplashIconUrl: map.get("brandSplashIconUrl") ?? DEFAULT_SETTINGS.brandSplashIconUrl,
    brandSplashBg: map.get("brandSplashBg") ?? DEFAULT_SETTINGS.brandSplashBg,
    brandIconSize:
      Number(map.get("brandIconSize") ?? DEFAULT_SETTINGS.brandIconSize) ||
      DEFAULT_SETTINGS.brandIconSize,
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
