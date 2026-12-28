"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Save, LoaderCircle, Copy, CloudCheck, CloudAlert, KeyRound, MonitorPlay, ImageUp, RotateCcwSquare } from "lucide-react"
import { upload as blobUpload } from "@vercel/blob/client"
import { PageHeader, Toggle, Spinner, useToast, jfetch } from "@/components/ui"
import { ANIMATIONS, RANDOM_TRANSITION } from "@/lib/animations"

type GlobalSettings = {
  siteName: string
  transition: string
  duration: number
  speed: number
  brandIconUrl: string
  brandSplashIconUrl: string
  brandSplashBg: string
  brandIconSize: number
}
type StorageInfo = { blob: boolean; username?: string }

export default function SettingsPage() {
  const toast = useToast()
  const [settings, setSettings] = useState<GlobalSettings | null>(null)
  const [saved, setSaved] = useState<GlobalSettings | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploadingIcon, setUploadingIcon] = useState<"app" | "splash" | null>(null)
  const appIconInputRef = useRef<HTMLInputElement | null>(null)
  const splashIconInputRef = useRef<HTMLInputElement | null>(null)
  const [displayUrl, setDisplayUrl] = useState("")

  async function uploadIcon(field: "brandIconUrl" | "brandSplashIconUrl", file: File) {
    if (!file.type.startsWith("image/")) {
      toast("err", "Please choose an image (PNG, JPG, WebP or SVG)")
      return
    }
    setUploadingIcon(field === "brandIconUrl" ? "app" : "splash")
    try {
      let url: string
      if (storage?.blob) {
        const res = await blobUpload(`brand-${Date.now()}-${file.name}`, file, {
          access: "public",
          handleUploadUrl: "/api/blob-upload",
          contentType: file.type,
        })
        url = res.url
      } else {
        const fd = new FormData()
        fd.append("file", file)
        const r = await fetch("/api/admin/upload", { method: "POST", body: fd })
        if (!r.ok) {
          const err = await r.json().catch(() => ({}))
          throw new Error(err.error ?? `Upload failed (${r.status})`)
        }
        url = ((await r.json()) as { url: string }).url
      }
      setSettings((s) => (s ? { ...s, [field]: url } : s))
      toast("ok", "Icon uploaded — click Save settings to apply")
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setUploadingIcon(null)
    }
  }

  useEffect(() => {
    Promise.all([
      jfetch<GlobalSettings>("/api/admin/settings"),
      jfetch<StorageInfo>("/api/admin/storage"),
    ])
      .then(([s, st]) => {
        setSettings(s)
        setSaved(s)
        setStorage(st)
      })
      .catch((e) => toast("err", (e as Error).message))
    setDisplayUrl(`${window.location.origin}/display`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dirty = settings && saved && JSON.stringify(settings) !== JSON.stringify(saved)

  const save = useCallback(async () => {
    if (!settings) return
    setSaving(true)
    try {
      const next = await jfetch<GlobalSettings>("/api/admin/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      })
      setSettings(next)
      setSaved(next)
      toast("ok", "Settings saved")
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setSaving(false)
    }
  }, [settings, toast])

  if (!settings || !storage) return <Spinner label="Loading settings…" />

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Global defaults used for new malls, storage status, login credentials and your display link."
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Global defaults */}
        <div className="glass p-6">
          <h2 className="mb-4 text-lg font-bold tracking-tight">Global playback defaults</h2>
          <p className="mb-5 text-xs text-soft">
            Applied to newly created malls. Existing malls keep their own settings (edit them on the
            Malls page).
          </p>
          <div className="space-y-4">
            <div>
              <label className="g-label">Brand name (shown in the dashboard)</label>
              <input
                className="g-input"
                value={settings.siteName}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="g-label">Default animation</label>
                <select
                  className="g-select"
                  value={settings.transition}
                  onChange={(e) => setSettings({ ...settings, transition: e.target.value })}
                >
                  <option value={RANDOM_TRANSITION}>Random (shuffle all)</option>
                  {ANIMATIONS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-soft">
                  {settings.transition === RANDOM_TRANSITION
                    ? "Each transition picks a random style from all 19 effects"
                    : ANIMATIONS.find((a) => a.id === settings.transition)?.hint}
                </p>
              </div>
              <div>
                <label className="g-label">Default seconds per image</label>
                <input
                  type="number"
                  min={2}
                  max={600}
                  className="g-input"
                  value={settings.duration}
                  onChange={(e) =>
                    setSettings({ ...settings, duration: Math.max(2, Number(e.target.value) || 2) })
                  }
                />
              </div>
            </div>
            <div>
              <label className="g-label">
                Transition speed — {settings.speed}ms
                <span className="ml-2 normal-case tracking-normal">
                  ({settings.speed < 450 ? "fast & snappy" : settings.speed > 1600 ? "slow & cinematic" : "balanced"})
                </span>
              </label>
              <input
                type="range"
                min={150}
                max={5000}
                step={50}
                className="w-full accent-[#56a8ff]"
                value={settings.speed}
                onChange={(e) => setSettings({ ...settings, speed: Number(e.target.value) })}
              />
            </div>
            <div className="flex justify-end">
              <button className="g-btn g-btn-primary" onClick={save} disabled={!dirty || saving}>
                {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save settings
              </button>
            </div>
          </div>
        </div>

        {/* Branding & splash screen */}
        <div className="glass p-6 lg:col-span-2">
          <h2 className="mb-1 text-lg font-bold tracking-tight">Branding &amp; splash screen</h2>
          <p className="mb-5 text-xs text-soft">
            Shown on every TV while the app starts, while pairing, and as the browser tab icon.
            Leave everything on defaults for the built-in MallCast look. Changes reach the screens
            within ~10 seconds — no restart needed.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {/* App icon */}
            <div className="glass-inset p-4">
              <label className="g-label">App icon (browser tab + default splash)</label>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings.brandIconUrl || "/mallcast-icon.svg"}
                    alt="App icon"
                    className="h-14 w-14 object-contain"
                    draggable={false}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex gap-2">
                    <button
                      className="g-btn g-btn-sm"
                      onClick={() => appIconInputRef.current?.click()}
                      disabled={uploadingIcon !== null}
                    >
                      {uploadingIcon === "app" ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImageUp className="h-3.5 w-3.5" />
                      )}
                      Upload
                    </button>
                    {settings.brandIconUrl !== "" && (
                      <button
                        className="g-btn g-btn-sm"
                        title="Back to the default MallCast icon"
                        onClick={() => setSettings({ ...settings, brandIconUrl: "" })}
                      >
                        <RotateCcwSquare className="h-3.5 w-3.5" /> Default
                      </button>
                    )}
                  </div>
                  <input
                    className="g-input !py-1.5 !text-xs"
                    placeholder="…or paste an image URL"
                    value={settings.brandIconUrl}
                    onChange={(e) => setSettings({ ...settings, brandIconUrl: e.target.value })}
                  />
                </div>
              </div>
              <input
                ref={appIconInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void uploadIcon("brandIconUrl", f)
                  e.target.value = ""
                }}
              />
            </div>

            {/* Splash icon */}
            <div className="glass-inset p-4">
              <label className="g-label">Splash icon (shown large while the app starts)</label>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings.brandSplashIconUrl || settings.brandIconUrl || "/mallcast-icon.svg"}
                    alt="Splash icon"
                    className="h-14 w-14 object-contain"
                    draggable={false}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex gap-2">
                    <button
                      className="g-btn g-btn-sm"
                      onClick={() => splashIconInputRef.current?.click()}
                      disabled={uploadingIcon !== null}
                    >
                      {uploadingIcon === "splash" ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImageUp className="h-3.5 w-3.5" />
                      )}
                      Upload
                    </button>
                    {settings.brandSplashIconUrl !== "" && (
                      <button
                        className="g-btn g-btn-sm"
                        title="Use the same icon as the app icon"
                        onClick={() => setSettings({ ...settings, brandSplashIconUrl: "" })}
                      >
                        <RotateCcwSquare className="h-3.5 w-3.5" /> Same as app icon
                      </button>
                    )}
                  </div>
                  <input
                    className="g-input !py-1.5 !text-xs"
                    placeholder="…or paste an image URL (empty = app icon)"
                    value={settings.brandSplashIconUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, brandSplashIconUrl: e.target.value })
                    }
                  />
                </div>
              </div>
              <input
                ref={splashIconInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void uploadIcon("brandSplashIconUrl", f)
                  e.target.value = ""
                }}
              />
            </div>

            {/* Splash background */}
            <div className="glass-inset p-4">
              <label className="g-label">Splash background</label>
              <div className="flex items-center gap-4">
                <input
                  type="color"
                  value={settings.brandSplashBg || "#0b1026"}
                  onChange={(e) => setSettings({ ...settings, brandSplashBg: e.target.value })}
                  className="h-10 w-14 cursor-pointer rounded-lg border border-white/15 bg-transparent p-0.5"
                  title="Pick a background color"
                />
                <Toggle
                  on={settings.brandSplashBg === ""}
                  onChange={(v) =>
                    setSettings({ ...settings, brandSplashBg: v ? "" : "#0b1026" })
                  }
                  label="Use default dark background"
                  hint="Off = use the picked color on every TV splash screen"
                />
              </div>
              <p className="mt-2 text-[11px] text-soft">
                Solid color behind the splash icon while the app starts. Default is the dark navy
                theme color.
              </p>
            </div>

            {/* Icon size */}
            <div className="glass-inset p-4">
              <label className="g-label">
                Splash icon size — {settings.brandIconSize}px
                <span className="ml-2 normal-case tracking-normal">
                  ({settings.brandIconSize <= 120 ? "small" : settings.brandIconSize >= 320 ? "large" : "medium"})
                </span>
              </label>
              <input
                type="range"
                min={64}
                max={480}
                step={8}
                className="w-full accent-[#56a8ff]"
                value={settings.brandIconSize}
                onChange={(e) =>
                  setSettings({ ...settings, brandIconSize: Number(e.target.value) || 160 })
                }
              />
              <p className="mt-2 text-[11px] text-soft">
                Applies to the big icon on the TV splash screen. Icons inside the pairing / offline
                cards are capped so they always fit.
              </p>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <button className="g-btn g-btn-primary" onClick={save} disabled={!dirty || saving}>
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save settings
            </button>
          </div>
        </div>

        <div className="space-y-5">
          {/* Storage */}
          <div className="glass p-6">
            <h2 className="mb-3 text-lg font-bold tracking-tight">Media storage</h2>
            <div className="flex items-start gap-3">
              {storage.blob ? (
                <CloudCheck className="mt-0.5 h-6 w-6 shrink-0 text-ok" />
              ) : (
                <CloudAlert className="mt-0.5 h-6 w-6 shrink-0 text-warn" />
              )}
              <div className="text-sm">
                {storage.blob ? (
                  <>
                    <b>Vercel Blob is connected.</b> Uploaded banners and videos are stored in blob
                    storage and served globally.
                  </>
                ) : (
                  <>
                    <b>Vercel Blob is not configured.</b> Uploads are saved to local storage, which
                    does not survive on Vercel. To enable it: connect Vercel Blob (Storage tab in
                    your Vercel project) or set the{" "}
                    <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
                      BLOB_READ_WRITE_TOKEN
                    </code>{" "}
                    environment variable. Full steps are in the setup guide. Adding banners by URL
                    works either way.
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Login */}
          <div className="glass p-6">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold tracking-tight">
              <KeyRound className="h-5 w-5 text-accent" /> Admin login
            </h2>
            <div className="text-sm text-soft">
              <p>
                Username: <b className="text-ink">{storage.username ?? "admin"}</b>
              </p>
              <p className="mt-1.5 leading-relaxed">
                The password is set with the{" "}
                <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">AUTH_ADMIN_USERNAME</code>{" "}
                and{" "}
                <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
                  AUTH_ADMIN_PASSWORD
                </code>{" "}
                environment variables. Change the password in Vercel → your project → Settings →
                Environment Variables, then redeploy.
              </p>
            </div>
          </div>

          {/* Display URL */}
          <div className="glass p-6">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold tracking-tight">
              <MonitorPlay className="h-5 w-5 text-accent2" /> TV display link
            </h2>
            <div className="flex items-center gap-2">
              <code className="glass-inset flex-1 truncate px-3 py-2.5 text-sm">{displayUrl}</code>
              <button
                className="g-btn"
                onClick={() => {
                  navigator.clipboard.writeText(displayUrl).then(
                    () => toast("ok", "Display link copied"),
                    () => toast("err", "Could not copy")
                  )
                }}
                title="Copy display link"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-soft">
              Open this URL on every mall TV box (kiosk browser recommended). Unpaired screens show
              a pairing code; paired screens start rotating immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
