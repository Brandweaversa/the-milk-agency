export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ")
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return ""
  const units = ["B", "KB", "MB", "GB"]
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v < 10 && i > 0 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}

export function timeAgo(date: string | Date | null | undefined): string {
  if (!date) return "never"
  const d = typeof date === "string" ? new Date(date) : date
  const s = Math.floor((Date.now() - d.getTime()) / 1000)
  if (s < 5) return "just now"
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.floor(h / 24)
  if (days < 30) return `${days}d ago`
  return d.toLocaleDateString()
}

/** A device is "online" if it checked in within the last 45 seconds. */
export function isOnline(lastSeenAt: string | Date | null | undefined): boolean {
  if (!lastSeenAt) return false
  const d = typeof lastSeenAt === "string" ? new Date(lastSeenAt) : lastSeenAt
  return Date.now() - d.getTime() < 45_000
}

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.round(Math.min(max, Math.max(min, n)))
}

export function slugNameFromFilename(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim()
  return (base || "Banner").slice(0, 80)
}

export function extensionOf(filename: string): string {
  const m = filename.match(/\.([a-zA-Z0-9]+)$/)
  return m ? m[1].toLowerCase() : ""
}

export function guessMediaType(filename: string, mime: string): "image" | "video" {
  if (mime.startsWith("video/")) return "video"
  if (mime.startsWith("image/")) return "image"
  const ext = extensionOf(filename)
  if (["mp4", "webm", "mov", "m4v", "mkv"].includes(ext)) return "video"
  return "image"
}

export const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"]
export const VIDEO_ACCEPT = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"]

export function allowedContentType(mime: string): boolean {
  return IMAGE_ACCEPT.includes(mime) || VIDEO_ACCEPT.includes(mime)
}
