/* MallCast PWA cache — network-first app navigation and best-effort media caching */
const APP_CACHE = "mallcast-pwa-v1"
const MEDIA_CACHE = "mallcast-media-v2"
const OWNED_CACHE_PREFIXES = ["mallcast-pwa-", "mallcast-media-"]
const MEDIA_RE = /\.(png|jpe?g|webp|gif|svg|mp4|webm|mov|m4v)(\?.*)?$/i

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_CACHE)
      await cache.addAll(["/offline.html", "/offline-tv.html", "/home-tv.html", "/mallcast-icon.svg"])
      await self.skipWaiting()
    })()
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      const keys = await caches.keys()
      const currentCaches = new Set([APP_CACHE, MEDIA_CACHE])
      await Promise.all(
        keys
          .filter(
            (key) =>
              OWNED_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)) &&
              !currentCaches.has(key)
          )
          .map((key) => caches.delete(key))
      )
    })()
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)

  if (req.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        try {
          return await fetch(req)
        } catch (error) {
          const cached = await caches.open(APP_CACHE).then((cache) => cache.match("/offline.html"))
          if (cached) return cached
          throw error
        }
      })()
    )
    return
  }

  const isMedia =
    MEDIA_RE.test(url.pathname) ||
    url.hostname.endsWith("vercel-storage.com") ||
    url.pathname.startsWith("/uploads/") ||
    url.pathname.startsWith("/samples/")
  if (!isMedia) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(MEDIA_CACHE)
      const hit = await cache.match(req)
      if (hit) return hit

      const res = await fetch(req)
      if (res.ok || res.type === "opaque") {
        try {
          await cache.put(req, res.clone())
        } catch {
          /* Some opaque responses cannot be cached. */
        }
      }
      return res
    })()
  )
})
