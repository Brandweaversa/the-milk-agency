"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
  MonitorSmartphone,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  Trash2,
  Pencil,
  Copy,
  QrCode,
} from "lucide-react"
import {
  PageHeader,
  Modal,
  ConfirmModal,
  EmptyState,
  Spinner,
  StatusDot,
  useToast,
  jfetch,
} from "@/components/ui"
import { isOnline, timeAgo } from "@/lib/utils"

type Mall = { id: number; name: string }
type Device = {
  id: string
  pairingCode: string
  name: string
  model: string | null
  resolution: string | null
  orientation: string
  mallId: number | null
  mall: { id: number; name: string } | null
  lastSeenAt: string | null
  currentBanner: string | null
  isActive: boolean
  createdAt: string
}

export default function DevicesPage() {
  return (
    <Suspense fallback={<Spinner label="Loading screens…" />}>
      <DevicesContent />
    </Suspense>
  )
}

function DevicesContent() {
  const toast = useToast()
  const searchParams = useSearchParams()
  const [devices, setDevices] = useState<Device[] | null>(null)
  const [malls, setMalls] = useState<Mall[]>([])
  const [editTarget, setEditTarget] = useState<Device | null>(null)
  const [editName, setEditName] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    try {
      const [d, m] = await Promise.all([
        jfetch<Device[]>("/api/admin/devices"),
        jfetch<Mall[]>("/api/admin/malls"),
      ])
      setDevices(d)
      setMalls(m)
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }, [toast])

  useEffect(() => {
    load()
    const timer = setInterval(() => setTick((t) => t + 1), 10000)
    return () => clearInterval(timer)
  }, [load, tick])

  async function assignMall(device: Device, mallId: string) {
    try {
      await jfetch(`/api/admin/devices/${device.id}`, {
        method: "PATCH",
        body: JSON.stringify({ mallId: mallId === "" ? null : Number(mallId) }),
      })
      toast(
        "ok",
        mallId === ""
          ? "Screen unassigned — it will show the pairing screen"
          : "Screen assigned — it starts playing within ~10 seconds"
      )
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function setOrientation(device: Device, orientation: string) {
    try {
      await jfetch(`/api/admin/devices/${device.id}`, {
        method: "PATCH",
        body: JSON.stringify({ orientation }),
      })
      toast("ok", "Orientation saved — the screen applies it within ~10 seconds")
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function sendCommand(
    device: Device,
    command: "refresh" | "restart" | "hardrestart" | "launch"
  ) {
    const messages: Record<string, string> = {
      refresh: "Refresh requested — playlist re-loads seamlessly",
      restart:
        "Soft restart requested — applied in the background, playback continues without interruption",
      hardrestart: "Hard reload requested — the player page reloads once",
      launch:
        "Launch queued — this screen will start playing as soon as it powers on and connects",
    }
    try {
      await jfetch(`/api/admin/devices/${device.id}/command`, {
        method: "POST",
        body: JSON.stringify({ command }),
      })
      toast("ok", messages[command] ?? "Command sent")
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function saveRename() {
    if (!editTarget) return
    try {
      await jfetch(`/api/admin/devices/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName }),
      })
      toast("ok", "Screen renamed")
      setEditTarget(null)
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await jfetch(`/api/admin/devices/${deleteTarget.id}`, { method: "DELETE" })
      toast("ok", "Screen removed")
      setDeleteTarget(null)
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  const highlightMall = Number(searchParams.get("mall")) || null
  const unpaired = (devices ?? []).filter((d) => !d.mallId)
  const paired = (devices ?? []).filter((d) => d.mallId)

  return (
    <div>
      <PageHeader
        title="Screens"
        subtitle="Every TV box that opened the display page shows up here. Assign it to a mall to start playback. Status updates live."
        actions={
          <button className="g-btn g-btn-sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      <div className="glass mb-5 flex items-start gap-3 p-4 text-sm">
        <QrCode className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
        <div>
          <b>How pairing works:</b> open <code className="rounded bg-white/10 px-1">/display</code>{" "}
          in the browser on the TV box → a 6-digit code appears on the screen → find that code here,
          give the screen a name and assign it to a mall. It starts playing immediately.
        </div>
      </div>

      {!devices ? (
        <Spinner label="Loading screens…" />
      ) : devices.length === 0 ? (
        <EmptyState icon={<MonitorSmartphone className="h-6 w-6" />} title="No screens yet">
          Open the <b>display</b> page in a browser on your mall TV box — it will appear here
          automatically with a pairing code.
        </EmptyState>
      ) : (
        <div className="space-y-7">
          {unpaired.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-warn">
                Needs pairing
                <span className="g-chip !bg-warn/20 !border-warn/40 !text-warn">
                  {unpaired.length}
                </span>
              </h2>
              <div className="grid gap-3">
                {unpaired.map((d) => (
                  <DeviceCard key={d.id} device={d} highlight />
                ))}
              </div>
            </section>
          )}

          {paired.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-soft">
                Assigned screens
              </h2>
              <div className="grid gap-3">
                {paired.map((d) => (
                  <DeviceCard key={d.id} device={d} highlight={highlightMall === d.mallId} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Rename screen">
        <input
          className="g-input"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          autoFocus
        />
        <div className="mt-6 flex justify-end gap-3">
          <button className="g-btn" onClick={() => setEditTarget(null)}>
            Cancel
          </button>
          <button className="g-btn g-btn-primary" onClick={saveRename} disabled={!editName.trim()}>
            Save
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        title="Remove screen?"
        message={`“${deleteTarget?.name}” will be removed from the dashboard. If the TV is still open, it will re-register automatically with a new pairing code.`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
        busy={deleting}
      />
    </div>
  )

  function DeviceCard({ device: d, highlight }: { device: Device; highlight?: boolean }) {
    const online = isOnline(d.lastSeenAt)
    return (
      <div
        className={`glass p-4 ${highlight ? "border-accent/60" : ""} ${d.isActive ? "" : "opacity-60"}`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <StatusDot online={online} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-bold">{d.name}</span>
              {!d.mallId && (
                <span className="g-chip !bg-warn/20 !border-warn/40 font-mono !text-warn">
                  code {d.pairingCode}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-xs text-soft">
              {[d.model, d.resolution, `seen ${timeAgo(d.lastSeenAt)}`]
                .filter(Boolean)
                .join(" · ") || "awaiting first heartbeat"}
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select
              className="g-select !w-36 !py-1.5 !text-xs"
              value={d.orientation && ["auto", "portrait", "landscape"].includes(d.orientation) ? d.orientation : "auto"}
              onChange={(e) => setOrientation(d, e.target.value)}
              title="Screen orientation — force portrait/landscape if the TV box browser reports the wrong way"
            >
              <option value="auto">Orientation: Auto</option>
              <option value="portrait">Portrait (vertical)</option>
              <option value="landscape">Landscape (horizontal)</option>
            </select>
            <select
              className="g-select !w-44 !py-1.5 !text-xs"
              value={d.mallId ?? ""}
              onChange={(e) => assignMall(d, e.target.value)}
              title="Assign to mall"
            >
              <option value="">— Assign to mall —</option>
              {malls.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <button
              className="g-btn g-btn-sm"
              title="Launch — resumes playback as soon as this screen powers on and connects (use after a power outage)"
              onClick={() => sendCommand(d, "launch")}
            >
              <Play className="h-3.5 w-3.5" /> Launch
            </button>
            <button
              className="g-btn g-btn-sm"
              title="Reload playlist on this screen (seamless)"
              disabled={!online}
              onClick={() => sendCommand(d, "refresh")}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            <button
              className="g-btn g-btn-sm"
              title="Soft restart — re-applies everything in the background; playback never stops and the screen never flashes"
              disabled={!online}
              onClick={() => sendCommand(d, "restart")}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restart
            </button>
            <button
              className="g-btn g-btn-sm"
              title="Hard reload — full page reload; only for stubborn browser glitches"
              disabled={!online}
              onClick={() => sendCommand(d, "hardrestart")}
            >
              <Power className="h-3.5 w-3.5" />
            </button>
            <button
              className="g-btn g-btn-sm"
              title="Rename"
              onClick={() => {
                setEditTarget(d)
                setEditName(d.name)
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              className="g-btn g-btn-danger g-btn-sm"
              title="Remove"
              onClick={() => setDeleteTarget(d)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-soft">
          <span>
            Mall:{" "}
            <b className="text-ink">{d.mall?.name ?? "not assigned"}</b>
          </span>
          <span>
            Orientation: <b className="text-ink">{d.orientation || "auto"}</b>
          </span>
          <span>
            Playing: <b className="text-ink">{d.currentBanner ?? "—"}</b>
          </span>
          <button
            className="inline-flex items-center gap-1 hover:text-ink"
            title="Copy device ID"
            onClick={() => {
              navigator.clipboard.writeText(d.id).then(
                () => toast("ok", "Device ID copied"),
                () => toast("err", "Could not copy")
              )
            }}
          >
            ID: <span className="font-mono">{d.id.slice(0, 8)}…</span>
            <Copy className="h-3 w-3" />
          </button>
        </div>
      </div>
    )
  }
}
