/* MallCast display offline cache — best-effort caching of banner media */
const CACHE = "mallcast-media-v1"
const MEDIA_RE = /\.(png|jpe?g|webp|gif|svg|mp4|webm|mov|m4v)(\?.*)?$/i

self.addEventListener("install", (event) => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    })()
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  const isMedia =
    MEDIA_RE.test(url.pathname) ||
    url.hostname.endsWith("vercel-storage.com") ||
    url.pathname.startsWith("/uploads/") ||
    url.pathname.startsWith("/samples/")
  if (!isMedia) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const hit = await cache.match(req)
      if (hit) return hit
      try {
        const res = await fetch(req)
        if (res && (res.ok || res.type === "opaque")) {
          try {
            await cache.put(req, res.clone())
          } catch {
            /* opaque responses may not be cacheable — ignore */
          }
        }
        return res
      } catch (err) {
        throw err
      }
    })()
  )
})
