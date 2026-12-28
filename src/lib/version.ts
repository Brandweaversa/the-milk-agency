// MallCast — deterministic playlist versioning.
//
// The TV boxes compare this version string to detect changes. It is a CONTENT
// hash: it changes whenever anything that affects playback changes —
//   • mall playback settings (duration, animation, speed, mute, clock, timezone, name)
//   • playlist order / per-item overrides / items added or removed
//   • banner data (name, type, url, active state, banner updatedAt)
// unlike the old approach (playlist.updatedAt), which only changed when the
// playlist builder itself saved — so banner and mall edits never reached the TVs.

type VersionBanner = {
  id: number
  name: string
  type: string
  url: string
  isActive: boolean
  updatedAt: Date | string
}

type VersionItem = {
  position: number
  durationOverride: number | null
  transitionOverride: string | null
  banner: VersionBanner
}

type VersionBranding = {
  siteName: string
  iconUrl: string
  splashIconUrl: string
  splashBg: string
  iconSize: number
}

type VersionMall = {
  name: string
  defaultDuration: number
  transition: string
  transitionSpeed: number
  muted: boolean
  showClock: boolean
  timezone: string
}

/** FNV-1a 32-bit hash — fast, dependency-free, deterministic across runtimes. */
function fnv1a(input: string, seed = 0x811c9dc5): string {
  let h = seed >>> 0
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, "0")
}

/**
 * Canonical version string for a mall's playback content.
 * Two different hashes are concatenated (16 hex chars) to make collisions
 * practically impossible. Format: "v3:<hash><hash>" — bump the prefix if the
 * payload shape ever changes so all screens refresh once.
 */
export function computePlaylistVersion(
  mall: VersionMall,
  items: VersionItem[],
  branding?: VersionBranding
): string {
  const parts = [
    "v3",
    mall.name,
    mall.defaultDuration,
    mall.transition,
    mall.transitionSpeed,
    mall.muted ? 1 : 0,
    mall.showClock ? 1 : 0,
    mall.timezone,
  ]
  for (const item of items) {
    parts.push(
      [
        item.position,
        item.banner.id,
        item.banner.name,
        item.banner.type,
        item.banner.url,
        item.durationOverride ?? "",
        item.transitionOverride ?? "",
        item.banner.isActive ? 1 : 0,
        typeof item.banner.updatedAt === "string"
          ? item.banner.updatedAt
          : item.banner.updatedAt.toISOString(),
      ].join("~")
    )
  }
  /* branding (splash icon / background / size) — changing it updates TVs too */
  if (branding) {
    parts.push(
      ["b", branding.siteName, branding.iconUrl, branding.splashIconUrl, branding.splashBg, branding.iconSize].join("~")
    )
  }
  const payload = parts.join("|")
  return `v3:${fnv1a(payload)}${fnv1a(payload, 0x9dc5811c)}`
}
