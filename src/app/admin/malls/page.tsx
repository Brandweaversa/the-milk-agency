"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  ListVideo,
  MapPin,
  MonitorSmartphone,
  LoaderCircle,
} from "lucide-react"
import {
  PageHeader,
  Modal,
  ConfirmModal,
  Toggle,
  EmptyState,
  Spinner,
  useToast,
  jfetch,
} from "@/components/ui"
import { ANIMATIONS, RANDOM_TRANSITION, animationLabel } from "@/lib/animations"

type Mall = {
  id: number
  name: string
  location: string | null
  timezone: string
  defaultDuration: number
  transition: string
  transitionSpeed: number
  muted: boolean
  showClock: boolean
  isActive: boolean
  _count: { devices: number }
  playlist: { id: number; _count: { items: number } } | null
}

const TIMEZONES = [
  "Africa/Johannesburg",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Nairobi",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Istanbul",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "UTC",
]

const emptyForm = {
  id: 0,
  name: "",
  location: "",
  timezone: "Africa/Johannesburg",
  defaultDuration: 10,
  transition: RANDOM_TRANSITION,
  transitionSpeed: 900,
  muted: true,
  showClock: false,
  isActive: true,
}

export default function MallsPage() {
  const toast = useToast()
  const [malls, setMalls] = useState<Mall[] | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Mall | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    try {
      setMalls(await jfetch<Mall[]>("/api/admin/malls"))
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  function openCreate() {
    setForm(emptyForm)
    setModalOpen(true)
  }

  function openEdit(m: Mall) {
    setForm({
      id: m.id,
      name: m.name,
      location: m.location ?? "",
      timezone: m.timezone,
      defaultDuration: m.defaultDuration,
      transition: m.transition,
      transitionSpeed: m.transitionSpeed,
      muted: m.muted,
      showClock: m.showClock,
      isActive: m.isActive,
    })
    setModalOpen(true)
  }

  async function save() {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const payload = {
        name: form.name,
        location: form.location,
        timezone: form.timezone,
        defaultDuration: form.defaultDuration,
        transition: form.transition,
        transitionSpeed: form.transitionSpeed,
        muted: form.muted,
        showClock: form.showClock,
        isActive: form.isActive,
      }
      if (form.id) {
        await jfetch(`/api/admin/malls/${form.id}`, { method: "PATCH", body: JSON.stringify(payload) })
        toast("ok", "Mall updated — screens will pick it up within 15 seconds")
      } else {
        await jfetch("/api/admin/malls", { method: "POST", body: JSON.stringify(payload) })
        toast("ok", "Mall created — now build its playlist")
      }
      setModalOpen(false)
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await jfetch(`/api/admin/malls/${deleteTarget.id}`, { method: "DELETE" })
      toast("ok", "Mall deleted (its playlist was removed, screens were unassigned)")
      setDeleteTarget(null)
      await load()
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Malls"
        subtitle="Each mall has one playlist and can have one or more TV screens. Playback defaults here apply to every screen in the mall."
        actions={
          <button className="g-btn g-btn-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add mall
          </button>
        }
      />

      {!malls ? (
        <Spinner label="Loading malls…" />
      ) : malls.length === 0 ? (
        <EmptyState icon={<Building2 className="h-6 w-6" />} title="No malls yet">
          Create your first mall — then upload banners and build its playlist.
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {malls.map((m) => (
            <div key={m.id} className={`glass glass-hover p-5 ${m.isActive ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-lg font-bold tracking-tight">{m.name}</h3>
                    {!m.isActive && <span className="g-chip !bg-black/40 text-[10px]">Paused</span>}
                  </div>
                  {m.location && (
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-soft">
                      <MapPin className="h-3 w-3" /> {m.location}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button className="g-btn g-btn-sm" onClick={() => openEdit(m)} title="Edit">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="g-btn g-btn-danger g-btn-sm"
                    onClick={() => setDeleteTarget(m)}
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="g-chip">
                  <ListVideo className="h-3 w-3" />
                  {m.playlist ? `${m.playlist._count.items} banners` : "No playlist"}
                </span>
                <span className="g-chip">
                  <MonitorSmartphone className="h-3 w-3" />
                  {m._count.devices} screen(s)
                </span>
                <span className="g-chip">{m.defaultDuration}s per image</span>
                <span className="g-chip">FX: {animationLabel(m.transition)}</span>
                <span className="g-chip">{m.transitionSpeed}ms transition</span>
                <span className="g-chip">{m.muted ? "Muted" : "Sound on"}</span>
                {m.showClock && <span className="g-chip">Clock</span>}
              </div>

              <div className="mt-5 flex gap-2">
                <Link href={`/admin/playlist?mall=${m.id}`} className="g-btn g-btn-primary g-btn-sm flex-1">
                  <ListVideo className="h-3.5 w-3.5" /> Build playlist
                </Link>
                <Link href={`/admin/devices?mall=${m.id}`} className="g-btn g-btn-sm flex-1">
                  Screens
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.id ? "Edit mall" : "Add mall"}
      >
        <div className="space-y-4">
          <div>
            <label className="g-label">Mall name *</label>
            <input
              className="g-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Sandton City"
              autoFocus
            />
          </div>
          <div>
            <label className="g-label">Location / description</label>
            <input
              className="g-input"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Johannesburg, South Africa"
            />
          </div>
          <div>
            <label className="g-label">Timezone (used for the on-screen clock)</label>
            <select
              className="g-select"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <div className="glass-inset mt-6 space-y-4 p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-soft">
              Playback defaults for this mall
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="g-label">Seconds per image banner</label>
                <input
                  type="number"
                  min={2}
                  max={600}
                  className="g-input"
                  value={form.defaultDuration}
                  onChange={(e) =>
                    setForm({ ...form, defaultDuration: Math.max(2, Number(e.target.value) || 2) })
                  }
                />
              </div>
              <div>
                <label className="g-label">Transition animation</label>
                <select
                  className="g-select"
                  value={form.transition}
                  onChange={(e) => setForm({ ...form, transition: e.target.value })}
                >
                  <option value={RANDOM_TRANSITION}>Random (shuffle all)</option>
                  {ANIMATIONS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="g-label">
                Transition speed — {form.transitionSpeed}ms
                <span className="ml-2 normal-case tracking-normal">
                  ({form.transitionSpeed < 450 ? "fast & snappy" : form.transitionSpeed > 1600 ? "slow & cinematic" : "balanced"})
                </span>
              </label>
              <input
                type="range"
                min={150}
                max={5000}
                step={50}
                className="w-full accent-[#56a8ff]"
                value={form.transitionSpeed}
                onChange={(e) => setForm({ ...form, transitionSpeed: Number(e.target.value) })}
              />
            </div>
            <Toggle
              on={form.muted}
              onChange={(v) => setForm({ ...form, muted: v })}
              label="Mute video sound"
              hint="Recommended for public spaces — turn off to play video ads with audio"
            />
            <Toggle
              on={form.showClock}
              onChange={(v) => setForm({ ...form, showClock: v })}
              label="Show clock overlay"
              hint="Displays the current time in the mall's timezone"
            />
            <Toggle
              on={form.isActive}
              onChange={(v) => setForm({ ...form, isActive: v })}
              label="Mall active"
              hint="Pause playback on all screens in this mall"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button className="g-btn" onClick={() => setModalOpen(false)}>
            Cancel
          </button>
          <button
            className="g-btn g-btn-primary"
            onClick={save}
            disabled={!form.name.trim() || saving}
          >
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {form.id ? "Save changes" : "Create mall"}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete mall?"
        message={`“${deleteTarget?.name}” and its playlist will be deleted. Screens assigned to it will show the pairing screen until you assign them to another mall. This cannot be undone.`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
        busy={deleting}
      />
    </div>
  )
}
