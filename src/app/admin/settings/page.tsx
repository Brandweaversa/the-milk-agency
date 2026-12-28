"use client"

import { useCallback, useEffect, useState } from "react"
import { Save, LoaderCircle, Copy, CloudCheck, CloudAlert, KeyRound, MonitorPlay } from "lucide-react"
import { PageHeader, Toggle, Spinner, useToast, jfetch } from "@/components/ui"
import { ANIMATIONS, RANDOM_TRANSITION } from "@/lib/animations"

type GlobalSettings = {
  siteName: string
  transition: string
  duration: number
  speed: number
}
type StorageInfo = { blob: boolean; username?: string }

export default function SettingsPage() {
  const toast = useToast()
  const [settings, setSettings] = useState<GlobalSettings | null>(null)
  const [saved, setSaved] = useState<GlobalSettings | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [saving, setSaving] = useState(false)
  const [displayUrl, setDisplayUrl] = useState("")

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
