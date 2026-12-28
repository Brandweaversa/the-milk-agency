"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  WifiOff,
  RefreshCw,
  Maximize,
  Volume2,
  LoaderCircle,
} from "lucide-react"
import { resolveTransition } from "@/lib/animations"

/* ================= types ================= */

type DisplayItem = {
  key: string
  bannerId: number
  name: string
  type: "image" | "video"
  url: string
  thumbUrl: string | null
  duration: number
  transition: string
}
type DisplaySettings = {
  duration: number
  transition: string
  speed: number
  muted: boolean
  showClock: boolean
  timezone: string
}
type Orientation = "auto" | "portrait" | "landscape"
type PlaylistData = {
  version: string
  mallName: string
  siteName: string
  deviceName: string
  orientation: Orientation
  branding: Branding
  settings: DisplaySettings
  items: DisplayItem[]
}
type RegisterResponse = {
  paired: boolean
  created: boolean
  pairingCode: string
  deviceName: string
  orientation: Orientation
  branding: Branding
  command: string
  mall: MallInfo | null
}
type MallInfo = { id: number; name: string; settings: DisplaySettings; version: string | null }
type Phase = "boot" | "pairing" | "playing" | "empty" | "offline"
type Branding = {
  siteName: string
  iconUrl: string
  splashIconUrl: string
  splashBg: string
  iconSize: number
}
type Layer = {
  uid: number
  item: DisplayItem
  anim: string
  dir: "in" | "out"
  kb: boolean
}

const HEARTBEAT_MS = 10_000 // playing — content updates land within ~10 s
const PAIRING_POLL_MS = 5_000
const PRELOAD_CONCURRENCY = 3
const PRELOAD_VIDEOS_AHEAD = 2 // only warm the next few videos (TV boxes have little RAM)

const DEFAULT_BRANDING: Branding = {
  siteName: "MallCast",
  iconUrl: "/mallcast-icon.svg",
  splashIconUrl: "/mallcast-icon.svg",
  splashBg: "",
  iconSize: 160,
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    try {
      return crypto.randomUUID()
    } catch {
      /* fall through */
    }
  }
  return "dev-" + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

/* ================= page ================= */

export default function DisplayPage() {
  const [deviceId, setDeviceId] = useState<string | null>(null)
  const [pairingCode, setPairingCode] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>("boot")
  const [config, setConfig] = useState<PlaylistData | null>(null)
  const [mallName, setMallName] = useState("")
  const [connectionLost, setConnectionLost] = useState(false)
  const [soundBlocked, setSoundBlocked] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [fsHint, setFsHint] = useState(false)
  const [fsActive, setFsActive] = useState(false)
  const [layers, setLayers] = useState<Layer[]>([])
  const [deviceOrientation, setDeviceOrientation] = useState<Orientation>("auto")
  const [branding, setBranding] = useState<Branding>(DEFAULT_BRANDING)
  const [vp, setVp] = useState({ w: 0, h: 0 })

  const idxRef = useRef(0)
  const uidRef = useRef(1)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const configRef = useRef<PlaylistData | null>(null)
  const phaseRef = useRef<Phase>("boot")
  const currentBannerNameRef = useRef<string | null>(null)
  const pendingAckRef = useRef(false)
  const deviceIdRef = useRef<string | null>(null)
  const loadingPlaylistRef = useRef(false)

  /* media preload state */
  const preloadStateRef = useRef<Map<string, "pending" | "done">>(new Map())
  const preloadQueueRef = useRef<Array<{ url: string; type: string }>>([])
  const preloadInflightRef = useRef(0)
  const hiddenBoxRef = useRef<HTMLDivElement | null>(null)

  const setPhaseBoth = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  /* ---------- playback engine ---------- */

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current)
    timerRef.current = null
    leaveTimerRef.current = null
  }, [])

  function showItem(index: number, anim: string) {
    const data = configRef.current
    if (!data || !data.items.length) return
    clearTimers()
    const item = data.items[index]
    if (!item) return
    currentBannerNameRef.current = item.name
    const uid = uidRef.current++
    const kb = anim === "kenBurns" && item.type === "image"
    setLayers((prev) =>
      [...prev.slice(-1).map((l) => ({ ...l, dir: "out" as const, anim })), { uid, item, anim, dir: "in" as const, kb }].slice(-2)
    )

    /* remove the outgoing layer once the transition has finished */
    leaveTimerRef.current = setTimeout(() => {
      setLayers((prev) => prev.filter((l) => l.dir === "in"))
    }, Math.max(data.settings.speed + 150, 1500))

    /* schedule the next banner — advance() always reads the LATEST config,
       so background playlist updates apply at the next natural transition */
    if (item.type === "video") {
      // videos normally advance on "ended"; this is a generous safety net
      timerRef.current = setTimeout(
        () => advance(),
        Math.max(item.duration, 30) * 1000 * 3
      )
    } else {
      timerRef.current = setTimeout(() => advance(), Math.max(2, item.duration) * 1000)
    }

    /* pre-warm the next image (browser HTTP cache) */
    const next = data.items[(index + 1) % data.items.length]
    if (next && next.type === "image") {
      const img = new Image()
      img.src = next.url
    }
  }

  const advance = useCallback(() => {
    const data = configRef.current
    if (!data || !data.items.length) return
    const idx = (idxRef.current + 1) % data.items.length
    idxRef.current = idx
    showItem(idx, resolveTransition(data.items[idx].transition))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function startShow(anim = "fade") {
    const data = configRef.current
    if (!data || !data.items.length) return
    if (idxRef.current >= data.items.length) idxRef.current = 0
    showItem(idxRef.current, anim)
  }

  /* ---------- media preloader (background, ordered by what plays next) ---------- */

  const finishPreload = useCallback((url: string) => {
    const state = preloadStateRef.current.get(url)
    if (state === "done") return
    preloadStateRef.current.set(url, "done")
    preloadInflightRef.current = Math.max(0, preloadInflightRef.current - 1)
    pumpPreload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function pumpPreload() {
    while (preloadInflightRef.current < PRELOAD_CONCURRENCY && preloadQueueRef.current.length) {
      const entry = preloadQueueRef.current.shift()
      if (!entry || preloadStateRef.current.has(entry.url)) continue
      preloadStateRef.current.set(entry.url, "pending")
      preloadInflightRef.current++
      if (entry.type === "video") preloadVideo(entry.url)
      else preloadImage(entry.url)
    }
  }

  function preloadImage(url: string) {
    const img = new Image()
    img.onload = () => finishPreload(url)
    img.onerror = () => finishPreload(url)
    img.src = url
  }

  function preloadVideo(url: string) {
    try {
      let box = hiddenBoxRef.current
      if (!box) {
        box = document.createElement("div")
        box.setAttribute(
          "style",
          "position:fixed;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none"
        )
        document.body.appendChild(box)
        hiddenBoxRef.current = box
      }
      const v = document.createElement("video")
      v.muted = true
      v.preload = "auto"
      v.setAttribute("playsinline", "")
      let finished = false
      const done = () => {
        if (finished) return
        finished = true
        try {
          v.removeAttribute("src")
          v.load()
          v.remove()
        } catch {
          /* ignore */
        }
        finishPreload(url)
      }
      v.oncanplaythrough = done
      v.onerror = done
      window.setTimeout(done, 30_000) // never stall the queue on a slow link
      v.src = url
      v.load()
      box.appendChild(v)
    } catch {
      finishPreload(url)
    }
  }

  const schedulePreload = useCallback(
    (data: PlaylistData) => {
      const n = data.items.length
      if (!n) return
      const start = idxRef.current % n
      const q: Array<{ url: string; type: string }> = []
      let videos = 0
      for (let k = 0; k < n; k++) {
        const it = data.items[(start + k) % n]
        if (preloadStateRef.current.has(it.url)) continue
        if (it.type === "video") {
          if (videos >= PRELOAD_VIDEOS_AHEAD) continue
          videos++
        }
        q.push({ url: it.url, type: it.type })
      }
      preloadQueueRef.current = q
      pumpPreload()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [finishPreload]
  )

  /* ---------- config apply — HOT SWAP, never restarts the show ---------- */

  const applyConfig = useCallback(
    (data: PlaylistData, force = false) => {
      const prev = configRef.current
      const changed = force || !prev || prev.version !== data.version
      if (!changed) return
      configRef.current = data
      setConfig(data)
      setMallName(data.mallName)
      if (typeof data.orientation === "string") setDeviceOrientation(data.orientation)

      schedulePreload(data)

      if (!data.items.length) {
        clearTimers()
        setLayers([])
        setPhaseBoth("empty")
        return
      }

      /* keep the audience position: if the banner currently on screen still
         exists, stay on it; otherwise move to the same slot in the new list.
         The live layer + timers keep running — changes apply at the next
         natural transition, so the screen never blanks or restarts. */
      const cur = prev && prev.items[idxRef.current]
      if (cur) {
        const ni = data.items.findIndex((it) => it.bannerId === cur.bannerId)
        idxRef.current = ni >= 0 ? ni : idxRef.current % data.items.length
      } else {
        idxRef.current = 0
      }

      if (phaseRef.current !== "playing") {
        setPhaseBoth("playing")
        startShow("fade")
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearTimers, schedulePreload, setPhaseBoth]
  )

  /* ---------- playlist loading ---------- */

  const loadPlaylist = useCallback(
    async (force = false) => {
      const id = deviceIdRef.current
      if (!id || loadingPlaylistRef.current) return
      loadingPlaylistRef.current = true
      try {
        const res = await fetch(`/api/display/playlist?deviceId=${encodeURIComponent(id)}`, {
          cache: "no-store",
        })
        if (res.status === 404) {
          // unpaired / mall inactive — show the pairing screen
          configRef.current = null
          setConfig(null)
          setLayers([])
          setPhaseBoth("pairing")
          return
        }
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as PlaylistData
        if (data.branding && typeof data.branding === "object") {
          setBranding((b) => ({ ...b, ...data.branding }))
        }
        window.localStorage.setItem(`mc_playlist_${id}`, JSON.stringify(data))
        applyConfig(data, force)
        setConnectionLost(false)
      } catch {
        // offline — keep playing from the cached playlist, never stop the show
        if (!configRef.current) {
          const cached = window.localStorage.getItem(`mc_playlist_${id}`)
          if (cached) {
            try {
              applyConfig(JSON.parse(cached) as PlaylistData)
            } catch {
              setPhaseBoth("offline")
            }
          } else {
            setPhaseBoth("offline")
          }
        }
      } finally {
        loadingPlaylistRef.current = false
      }
    },
    [applyConfig, setPhaseBoth]
  )

  /* ---------- soft restart / launch recovery (no flash, no reload) ----------
     The screen keeps playing whatever is on it while everything is re-pulled
     and re-applied in the background via the normal hot-swap path. */

  async function softRestart() {
    try {
      await loadPlaylist(true) // force re-fetch + re-apply — current show continues
    } catch {
      /* keep playing whatever is cached */
    }
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (t: "screen") => Promise<unknown> }
      }
      if (document.visibilityState === "visible") await nav.wakeLock?.request("screen")
    } catch {
      /* unsupported */
    }
  }

  async function launchRecover() {
    // Used after a power outage / kiosk browser relaunch: get back to playback
    // with zero interaction — resume playlist, re-lock the screen, re-fullscreen.
    setConnectionLost(false)
    await softRestart()
    try {
      const el = document.documentElement
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {})
      }
    } catch {
      /* unsupported */
    }
  }

  /* ---------- heartbeat / pairing / commands ---------- */

  const register = useCallback(
    async (ack = false) => {
      const id = deviceIdRef.current
      if (!id) return
      try {
        const res = await fetch("/api/display/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceId: id,
            model: navigator.platform || "TV browser",
            resolution: typeof screen !== "undefined" ? `${screen.width}x${screen.height}` : null,
            currentBanner: currentBannerNameRef.current,
            ackCommand: ack,
          }),
          cache: "no-store",
        })
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as RegisterResponse
        setConnectionLost(false)
        setPairingCode(data.pairingCode)
        if (typeof data.orientation === "string") setDeviceOrientation(data.orientation)
        if (data.branding && typeof data.branding === "object") {
          setBranding((b) => ({ ...b, ...data.branding }))
        }

        /* remote commands — each one is ACKNOWLEDGED FIRST so the command is
           cleared server-side before we act on it (the old reload-first logic
           caused an endless flash-reload loop until someone sent Refresh) */
        if (data.command === "refresh" && !ack) {
          pendingAckRef.current = true
          await loadPlaylist(true)
          return
        }
        if (data.command === "restart" && !ack) {
          pendingAckRef.current = true
          await register(true) // clear the command in the DB first
          await softRestart() // background refresh — playback never stops, no flash
          return
        }
        if (data.command === "hardrestart" && !ack) {
          pendingAckRef.current = true
          await register(true) // clear the command, then reload the page
          window.location.reload()
          return
        }
        if (data.command === "launch" && !ack) {
          pendingAckRef.current = true
          await register(true) // clear the command
          await launchRecover() // power-outage recovery — resume + fullscreen
          return
        }
        if (ack) pendingAckRef.current = false

        /* pairing state */
        if (!data.paired || !data.mall) {
          configRef.current = null
          setConfig(null)
          setLayers([])
          setPhaseBoth("pairing")
          return
        }
        /* content version changed server-side → pull it in the background */
        if (!configRef.current || data.mall.version !== configRef.current.version) {
          await loadPlaylist(false)
        }
      } catch {
        setConnectionLost(true)
        if (!configRef.current) {
          const cached = window.localStorage.getItem(`mc_playlist_${id}`)
          if (cached) {
            try {
              applyConfig(JSON.parse(cached) as PlaylistData)
            } catch {
              setPhaseBoth("offline")
            }
          } else {
            setPhaseBoth("offline")
          }
        }
      }
    },
    [applyConfig, loadPlaylist, setPhaseBoth]
  )

  /* ---------- boot: cached playlist first, then refresh in the background ---------- */

  useEffect(() => {
    let id = window.localStorage.getItem("mc_device_id")
    if (!id || id.length < 8) {
      id = uuid()
      window.localStorage.setItem("mc_device_id", id)
    }
    deviceIdRef.current = id
    setDeviceId(id)

    /* 1. INSTANT START — play the cached playlist right away, zero network.
       (media is still in the service-worker / HTTP cache, so banner 1 shows
       immediately; no more "Starting MallCast…" wait on every boot) */
    const cached = window.localStorage.getItem(`mc_playlist_${id}`)
    if (cached) {
      try {
        applyConfig(JSON.parse(cached) as PlaylistData)
      } catch {
        /* corrupted cache — fall through to the network path */
      }
    }

    /* 2. background refresh — the playlist loads immediately, in parallel with
       the heartbeat loop (which starts its first register() on mount) */
    void loadPlaylist(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* heartbeat loop — 5s while pairing, 10s while playing */
  useEffect(() => {
    if (!deviceId) return
    let stop = false
    let handle: ReturnType<typeof setTimeout> | null = null

    async function tick() {
      if (stop) return
      await register(pendingAckRef.current)
      if (stop) return
      const wait = phaseRef.current === "pairing" ? PAIRING_POLL_MS : HEARTBEAT_MS
      handle = setTimeout(tick, wait)
    }
    tick()
    return () => {
      stop = true
      if (handle) clearTimeout(handle)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId])

  /* ---------- viewport tracking (for the orientation engine) ---------- */
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    onResize()
    window.addEventListener("resize", onResize)
    window.addEventListener("orientationchange", onResize)
    return () => {
      window.removeEventListener("resize", onResize)
      window.removeEventListener("orientationchange", onResize)
    }
  }, [])

  /* ---------- clock ---------- */
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const clockText = useMemo(() => {
    const tz = config?.settings.timezone
    try {
      return new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        ...(tz ? { timeZone: tz } : {}),
      }).format(now)
    } catch {
      return now.toTimeString().slice(0, 5)
    }
  }, [now, config])

  /* ---------- wake lock, fullscreen, service worker ---------- */
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null
    async function lock() {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> }
        }
        if (nav.wakeLock && document.visibilityState === "visible") {
          sentinel = await nav.wakeLock.request("screen")
        }
      } catch {
        /* unsupported */
      }
    }
    lock()
    const onVis = () => {
      if (document.visibilityState === "visible") {
        lock()
        /* catch up immediately after the TV browser throttled us */
        void register(pendingAckRef.current)
      }
    }
    document.addEventListener("visibilitychange", onVis)

    const onFs = () => setFsActive(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onFs)
    setFsHint(true)
    const hintTimer = setTimeout(() => setFsHint(false), 9000)

    try {
      navigator.serviceWorker?.register("/sw.js").catch(() => {})
    } catch {
      /* unsupported */
    }

    return () => {
      document.removeEventListener("visibilitychange", onVis)
      document.removeEventListener("fullscreenchange", onFs)
      clearTimeout(hintTimer)
      try {
        void sentinel?.release()
      } catch {
        /* ignore */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      try {
        hiddenBoxRef.current?.remove()
      } catch {
        /* ignore */
      }
    }
  }, [])

  function goFullscreen() {
    setFsHint(false)
    const el = document.documentElement
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {})
    }
  }

  function enableSound() {
    setSoundBlocked(false)
    document.querySelectorAll("video").forEach((v) => {
      v.muted = false
      void v.play().catch(() => {})
    })
  }

  /* ================= render ================= */

  const speed = config?.settings.speed ?? 900
  const muted = config?.settings.muted ?? true
  const showClock = config?.settings.showClock ?? false

  /* ---------- orientation engine ----------
     The admin chooses the orientation per screen (Screens page).
     • auto      — trust the browser viewport as-is (default)
     • portrait  — content is composed 1080×1920; if the TV box browser still
                   reports a landscape viewport (very common on Android boxes),
                   the whole stage is rotated 90° so banners fill the vertical screen
     • landscape — same, other direction                                     */
  const orientationPref: Orientation = config?.orientation ?? deviceOrientation ?? "auto"
  const vpMeasured = vp.w > 0 && vp.h > 0
  const vpLandscape = vp.w > vp.h
  const rotatePortrait = orientationPref === "portrait" && vpMeasured && vpLandscape
  const rotateLandscape = orientationPref === "landscape" && vpMeasured && !vpLandscape
  const rotated = rotatePortrait || rotateLandscape

  const stageStyle: React.CSSProperties = {
    "--t-ms": `${speed}ms`,
    ...(rotated
      ? {
          width: vp.h,
          height: vp.w,
          transformOrigin: "top left",
          transform:
            orientationPref === "portrait"
              ? `translateX(${vp.w}px) rotate(90deg)`
              : `translateY(${vp.h}px) rotate(-90deg)`,
        }
      : {}),
  } as React.CSSProperties

  /* branded splash — admin-configured icon + background on all app-level screens */
  const markSize = Math.min(branding.iconSize, 96)
  const splashStyle = {
    ...stageStyle,
    ...(branding.splashBg ? { background: branding.splashBg } : {}),
  } as React.CSSProperties

  if (phase === "boot") {
    return (
      <main
        className="player flex items-center justify-center"
        style={splashStyle}
      >
        <div className="flex flex-col items-center gap-8 px-8 text-center display-state-content display-boot-content">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={branding.splashIconUrl}
            alt=""
            className="object-contain drop-shadow-[0_10px_40px_rgba(86,140,255,0.35)] display-state-logo"
            style={{ width: branding.iconSize, height: branding.iconSize }}
            draggable={false}
          />
          <div>
            <p className="text-3xl font-bold text-white sm:text-4xl display-state-title">
              {branding.siteName}
            </p>
            <p className="mt-4 inline-flex items-center gap-2 text-sm tracking-wide text-white/70 display-state-copy">
              <LoaderCircle className="h-4 w-4 animate-spin" /> Starting…
            </p>
          </div>
        </div>
      </main>
    )
  }

  if (phase === "offline") {
    return (
      <main className="player flex items-center justify-center" style={splashStyle}>
        <div className="glass-strong max-w-md p-10 text-center text-white display-state-content">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={branding.splashIconUrl}
            alt=""
            className="mx-auto object-contain display-state-logo"
            style={{ width: markSize, height: markSize }}
            draggable={false}
          />
          <h1 className="mt-5 flex items-center justify-center gap-2 text-2xl font-bold display-state-title">
            <WifiOff className="h-6 w-6 text-warn" /> Cannot reach {branding.siteName}
          </h1>
          <p className="mt-2 text-sm text-white/70 display-state-copy">
            Check the internet connection on this TV box. Playback will retry automatically every
            few seconds.
          </p>
          <button
            className="g-btn g-btn-primary mt-6 display-retry"
            onClick={() => register(pendingAckRef.current)}
          >
            <RefreshCw className="h-4 w-4" /> Retry now
          </button>
        </div>
      </main>
    )
  }

  if (phase === "pairing") {
    return (
      <main className="player flex items-center justify-center" style={splashStyle}>
        <div className="glass-strong max-w-xl p-10 text-center text-white sm:p-14 display-state-content">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={branding.splashIconUrl}
            alt=""
            className="mx-auto object-contain display-state-logo"
            style={{ width: markSize, height: markSize }}
            draggable={false}
          />
          <h1 className="mt-5 text-2xl font-bold sm:text-3xl display-state-title">
            Pair this screen
          </h1>
          <p className="mt-2 text-sm text-white/70 display-state-copy">
            Assign this screen to a mall in the {branding.siteName} admin dashboard (Screens
            section) using this pairing code:
          </p>
          <div
            className="mx-auto mt-7 w-fit rounded-2xl border border-white/25 bg-white/10 px-10 py-6 font-mono text-6xl font-bold tracking-[0.3em] text-white shadow-[0_0_40px_rgba(86,140,255,0.35)] display-pairing-code"
          >
            {pairingCode ?? "······"}
          </div>
          <p className="mt-7 text-xs text-white/60 display-state-caption">
            Waiting for assignment — checking every few seconds. Screen ID: {deviceId?.slice(0, 8)}…
          </p>
        </div>
      </main>
    )
  }

  if (phase === "empty") {
    return (
      <main className="player flex items-center justify-center" style={splashStyle}>
        <div className="glass-strong max-w-md p-10 text-center text-white display-state-content">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={branding.splashIconUrl}
            alt=""
            className="mx-auto object-contain display-state-logo"
            style={{ width: markSize, height: markSize }}
            draggable={false}
          />
          <h1 className="mt-5 text-2xl font-bold display-state-title">
            {mallName || branding.siteName}
          </h1>
          <p className="mt-2 text-sm text-white/70 display-state-copy">
            No banners in this mall&apos;s playlist yet. Build the playlist in the admin dashboard
            and this screen starts playing automatically.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="player" style={stageStyle} onClick={goFullscreen}>
      {layers.map((l) => (
        <div
          key={l.uid}
          className={`layer ${l.dir === "in" ? `t-in-${l.anim}` : `t-out-${l.anim}`}`}
        >
          {l.item.type === "video" ? (
            <video
              src={l.item.url}
              className={`media ${l.kb ? "kb" : ""}`}
              style={l.kb ? ({ "--item-ms": `${l.item.duration * 1000}ms` } as React.CSSProperties) : undefined}
              autoPlay
              playsInline
              muted={muted || l.dir === "out"}
              onEnded={l.dir === "in" ? () => advance() : undefined}
              onLoadedMetadata={
                l.dir === "in"
                  ? (e) => {
                      const d = e.currentTarget.duration
                      if (Number.isFinite(d) && d > 0 && timerRef.current) {
                        clearTimeout(timerRef.current)
                        timerRef.current = setTimeout(() => advance(), Math.ceil(d * 1000) + 500)
                      }
                    }
                  : undefined
              }
              onCanPlay={
                l.dir === "in" && !muted
                  ? (e) => {
                      e.currentTarget.play().catch(() => setSoundBlocked(true))
                    }
                  : undefined
              }
              onError={l.dir === "in" ? () => advance() : undefined}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={l.item.url}
              alt={l.item.name}
              className={`media ${l.kb ? "kb" : ""}`}
              style={l.kb ? ({ "--item-ms": `${l.item.duration * 1000}ms` } as React.CSSProperties) : undefined}
              draggable={false}
              onError={l.dir === "in" ? () => advance() : undefined}
            />
          )}
        </div>
      ))}

      {showClock && (
        <div className="clock-pill" suppressHydrationWarning>
          {clockText}
        </div>
      )}

      {connectionLost && (
        <div className="status-pill">
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-3.5 w-3.5 text-warn" /> Reconnecting — playing cached banners
          </span>
        </div>
      )}

      {fsHint && !fsActive && (
        <button className="g-btn fs-hint" onClick={goFullscreen}>
          <Maximize className="h-4 w-4" /> Tap for fullscreen
        </button>
      )}

      {soundBlocked && (
        <button
          className="g-btn g-btn-primary fs-hint"
          style={{ top: "auto", bottom: "10%" }}
          onClick={enableSound}
        >
          <Volume2 className="h-4 w-4" /> Tap to enable sound
        </button>
      )}
    </main>
  )
}
