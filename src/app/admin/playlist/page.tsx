"use client"

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  closestCenter,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  GripVertical,
  Plus,
  Save,
  Search,
  Trash2,
  X,
  FileVideo,
  ListChecks,
  LoaderCircle,
  Shuffle,
} from "lucide-react"
import {
  PageHeader,
  Spinner,
  EmptyState,
  useToast,
  jfetch,
} from "@/components/ui"
import { ANIMATIONS, RANDOM_TRANSITION } from "@/lib/animations"

type Banner = {
  id: number
  name: string
  type: "image" | "video"
  url: string
  thumbUrl: string | null
  isActive: boolean
}
type Mall = { id: number; name: string; defaultDuration: number; transition: string }
type PlaylistRow = { bannerId: number; durationOverride: number | null; transitionOverride: string | null }
type PlaylistItemApi = {
  bannerId: number
  durationOverride: number | null
  transitionOverride: string | null
  banner: Banner
}

export default function PlaylistPage() {
  return (
    <Suspense fallback={<Spinner label="Loading playlist builder…" />}>
      <PlaylistBuilder />
    </Suspense>
  )
}

function PlaylistBuilder() {
  const toast = useToast()
  const searchParams = useSearchParams()
  const [malls, setMalls] = useState<Mall[] | null>(null)
  const [mallId, setMallId] = useState<number | null>(null)
  const [banners, setBanners] = useState<Banner[] | null>(null)
  const [rows, setRows] = useState<PlaylistRow[] | null>(null)
  const [savedRows, setSavedRows] = useState<PlaylistRow[] | null>(null)
  const [query, setQuery] = useState("")
  const [typeFilter, setTypeFilter] = useState<"all" | "image" | "video">("all")
  const [dragging, setDragging] = useState<{ kind: "lib" | "pl"; bannerId: number } | null>(null)
  const [saving, setSaving] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const { setNodeRef: setDropZoneRef, isOver } = useDroppable({ id: "playlist-zone" })

  useEffect(() => {
    Promise.all([
      jfetch<Mall[]>("/api/admin/malls"),
      jfetch<Banner[]>("/api/admin/banners"),
    ])
      .then(([m, b]) => {
        setMalls(m)
        setBanners(b)
        const wanted = Number(searchParams.get("mall"))
        if (m.length > 0) {
          const chosen = m.find((x) => x.id === wanted) ?? m[0]
          setMallId(chosen.id)
        }
      })
      .catch((e) => toast("err", (e as Error).message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadPlaylist = useCallback(
    async (id: number) => {
      setRows(null)
      setSavedRows(null)
      try {
        const data = await jfetch<{ items: PlaylistItemApi[] }>(`/api/admin/malls/${id}/playlist`)
        const list: PlaylistRow[] = data.items.map((it) => ({
          bannerId: it.bannerId,
          durationOverride: it.durationOverride,
          transitionOverride: it.transitionOverride,
        }))
        setRows(list)
        setSavedRows(list)
      } catch (e) {
        toast("err", (e as Error).message)
      }
    },
    [toast]
  )

  useEffect(() => {
    if (mallId) loadPlaylist(mallId)
  }, [mallId, loadPlaylist])

  const mall = malls?.find((m) => m.id === mallId) ?? null
  const dirty =
    rows !== null &&
    savedRows !== null &&
    JSON.stringify(rows) !== JSON.stringify(savedRows)

  const bannerById = useMemo(() => {
    const map = new Map<number, Banner>()
    ;(banners ?? []).forEach((b) => map.set(b.id, b))
    return map
  }, [banners])

  const filteredLib = (banners ?? []).filter((b) => {
    if (typeFilter !== "all" && b.type !== typeFilter) return false
    return b.name.toLowerCase().includes(query.toLowerCase())
  })

  /* ---------- drag & drop ---------- */

  function onDragStart(e: DragStartEvent) {
    const id = String(e.active.id)
    if (id.startsWith("lib-")) setDragging({ kind: "lib", bannerId: Number(id.slice(4)) })
    if (id.startsWith("pl-")) setDragging({ kind: "pl", bannerId: Number(id.slice(3)) })
  }

  function onDragEnd(e: DragEndEvent) {
    setDragging(null)
    if (!rows || !e.over) return
    const activeId = String(e.active.id)
    const overId = String(e.over.id)

    if (activeId.startsWith("lib-")) {
      const bannerId = Number(activeId.slice(4))
      const existingIdx = rows.findIndex((r) => r.bannerId === bannerId)
      let insertAt: number
      if (overId === "playlist-zone") {
        insertAt = rows.length
      } else if (overId.startsWith("pl-")) {
        const overIdx = rows.findIndex((r) => r.bannerId === Number(overId.slice(3)))
        if (overIdx < 0) return
        insertAt = overIdx
      } else {
        return
      }
      if (existingIdx >= 0) {
        // already in playlist — move it
        const next = arrayMove(rows, existingIdx, insertAt)
        setRows(next)
        toast("info", "Banner moved within the playlist")
      } else {
        const next = [...rows]
        next.splice(insertAt, 0, { bannerId, durationOverride: null, transitionOverride: null })
        setRows(next)
      }
      return
    }

    if (activeId.startsWith("pl-") && overId.startsWith("pl-")) {
      const from = rows.findIndex((r) => r.bannerId === Number(activeId.slice(3)))
      const to = rows.findIndex((r) => r.bannerId === Number(overId.slice(3)))
      if (from < 0 || to < 0 || from === to) return
      setRows(arrayMove(rows, from, to))
    }
  }

  function appendBanner(b: Banner) {
    if (!rows) return
    if (rows.some((r) => r.bannerId === b.id)) {
      toast("info", "Already in the playlist — drag it to reorder")
      return
    }
    setRows([...rows, { bannerId: b.id, durationOverride: null, transitionOverride: null }])
  }

  function updateRow(bannerId: number, patch: Partial<PlaylistRow>) {
    if (!rows) return
    setRows(rows.map((r) => (r.bannerId === bannerId ? { ...r, ...patch } : r)))
  }

  function removeRow(bannerId: number) {
    if (!rows) return
    setRows(rows.filter((r) => r.bannerId !== bannerId))
  }

  function addAll() {
    if (!rows || !banners) return
    const existing = new Set(rows.map((r) => r.bannerId))
    const add = banners.filter((b) => !existing.has(b.id))
    if (add.length === 0) {
      toast("info", "Every banner is already in the playlist")
      return
    }
    setRows([
      ...rows,
      ...add.map((b) => ({ bannerId: b.id, durationOverride: null, transitionOverride: null })),
    ])
    toast("ok", `Added ${add.length} banner(s)`)
  }

  async function save() {
    if (!mallId || !rows) return
    setSaving(true)
    try {
      await jfetch(`/api/admin/malls/${mallId}/playlist`, {
        method: "PUT",
        body: JSON.stringify({
          items: rows.map((r) => ({
            bannerId: r.bannerId,
            durationOverride: r.durationOverride,
            transitionOverride: r.transitionOverride,
          })),
        }),
      })
      setSavedRows(rows)
      toast("ok", "Playlist saved — screens pick it up within 15 seconds")
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  /* ---------- render ---------- */

  if (!malls || !banners || !rows || !savedRows) {
    return malls && malls.length === 0 ? (
      <EmptyState icon={<ListChecks className="h-6 w-6" />} title="Create a mall first">
        Playlists belong to malls. Go to Malls and add your first mall, then come back to build its
        playlist.
      </EmptyState>
    ) : (
      <Spinner label="Loading playlist builder…" />
    )
  }

  return (
    <div>
      <PageHeader
        title="Playlists"
        subtitle="Drag banners from the library into the playlist, arrange the order, and set per-banner overrides. Changes go live once saved."
        actions={
          <>
            {mall && (
              <button className="g-btn" onClick={addAll}>
                <Shuffle className="h-4 w-4" /> Add all banners
              </button>
            )}
            <button className="g-btn g-btn-primary" onClick={save} disabled={!dirty || saving}>
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {dirty ? "Save playlist" : "Saved"}
            </button>
          </>
        }
      />

      {malls.length === 0 ? null : (
        <div className="mb-5 flex flex-wrap gap-2">
          {malls.map((m) => (
            <button
              key={m.id}
              className={`g-chip cursor-pointer !px-4 !py-2 !text-sm transition ${
                m.id === mallId
                  ? "!border-accent/70 !bg-accent/25 !text-ink"
                  : "hover:!bg-white/15"
              }`}
              onClick={() => setMallId(m.id)}
            >
              {m.name}
              {m.id === mallId && dirty && (
                <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-warn" />
              )}
            </button>
          ))}
        </div>
      )}

      {mall && (
        <p className="mb-4 text-xs text-soft">
          Mall defaults: <b className="text-ink">{mall.defaultDuration}s</b> per image · animation{" "}
          <b className="text-ink">{mall.transition === RANDOM_TRANSITION ? "Random" : ANIMATIONS.find((a) => a.id === mall.transition)?.label ?? mall.transition}</b>{" "}
          — per-banner overrides below win over these.
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={(args) => {
          const pointer = pointerWithin(args)
          return pointer.length ? pointer : closestCenter(args)
        }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragging(null)}
      >
        <div className="grid gap-5 lg:grid-cols-5">
          {/* Library */}
          <div className="glass p-4 lg:col-span-2 lg:max-h-[calc(100dvh-16rem)] lg:overflow-y-auto g-scroll">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-soft">Library</h2>
              <div className="flex gap-1">
                {(["all", "image", "video"] as const).map((t) => (
                  <button
                    key={t}
                    className={`g-chip !px-2.5 !text-[11px] ${typeFilter === t ? "!border-accent/70 !bg-accent/25 !text-ink" : ""}`}
                    onClick={() => setTypeFilter(t)}
                  >
                    {t === "all" ? "All" : t === "image" ? "Images" : "Videos"}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
              <input
                className="g-input pl-9"
                placeholder="Search banners…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {filteredLib.map((b) => (
                <LibraryCard
                  key={b.id}
                  banner={b}
                  inPlaylist={rows.some((r) => r.bannerId === b.id)}
                  onAdd={() => appendBanner(b)}
                />
              ))}
            </div>
            {filteredLib.length === 0 && (
              <p className="py-6 text-center text-sm text-soft">No banners match.</p>
            )}
          </div>

          {/* Playlist */}
          <div className="lg:col-span-3">
            <div
              ref={setDropZoneRef}
              className={`glass min-h-[16rem] p-4 transition-all ${
                isOver ? "border-accent/70 bg-accent/10" : ""
              } ${rows.length === 0 ? "border-dashed" : ""}`}
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-soft">
                  Playlist — {rows.length} banner{rows.length === 1 ? "" : "s"}
                </h2>
                {rows.length > 0 && (
                  <button
                    className="g-btn g-btn-sm g-btn-danger"
                    onClick={() => setRows([])}
                    title="Clear playlist"
                  >
                    <X className="h-3.5 w-3.5" /> Clear
                  </button>
                )}
              </div>

              {rows.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center gap-2 text-center">
                  <ListChecks className="h-7 w-7 text-soft" />
                  <p className="text-sm font-medium">Empty playlist</p>
                  <p className="max-w-xs text-xs text-soft">
                    Drag banners here from the library, or click the + button on a banner card.
                  </p>
                </div>
              ) : (
                <SortableContext
                  items={rows.map((r) => `pl-${r.bannerId}`)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {rows.map((row, index) => {
                      const banner = bannerById.get(row.bannerId)
                      if (!banner) return null
                      return (
                        <SortableRow
                          key={row.bannerId}
                          row={row}
                          banner={banner}
                          index={index}
                          mall={mall!}
                          onUpdate={(patch) => updateRow(row.bannerId, patch)}
                          onRemove={() => removeRow(row.bannerId)}
                        />
                      )
                    })}
                  </div>
                </SortableContext>
              )}
            </div>
            <p className="mt-3 text-xs text-soft">
              Videos always play to their full length; the duration setting applies to image
              banners.
            </p>
          </div>
        </div>

        <DragOverlay>
          {dragging && (
            <div className="glass-strong flex items-center gap-3 px-4 py-3">
              {(() => {
                const b = bannerById.get(dragging.bannerId)
                return b ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.thumbUrl || b.url}
                      alt=""
                      className="h-10 w-16 rounded-lg object-cover"
                    />
                    <span className="text-sm font-semibold">{b.name}</span>
                  </>
                ) : null
              })()}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

/* ---------- Library card (draggable) ---------- */

function LibraryCard({
  banner,
  inPlaylist,
  onAdd,
}: {
  banner: Banner
  inPlaylist: boolean
  onAdd: () => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `lib-${banner.id}`,
  })
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={`glass-inset group relative cursor-grab overflow-hidden active:cursor-grabbing ${
        isDragging ? "opacity-40" : ""
      } ${inPlaylist ? "border-ok/50" : ""}`}
      title={inPlaylist ? "In playlist — drag to move" : "Drag into the playlist, or click +"}
    >
      <div className="relative aspect-[16/10] bg-black/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={banner.thumbUrl || banner.url}
          alt={banner.name}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        {banner.type === "video" && (
          <span className="absolute right-1.5 top-1.5 rounded-md bg-black/60 p-1">
            <FileVideo className="h-3 w-3" />
          </span>
        )}
        {inPlaylist && (
          <span className="absolute left-1.5 top-1.5 rounded-md bg-ok/85 px-1.5 py-0.5 text-[10px] font-bold text-black">
            IN PLAYLIST
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 p-2">
        <span className="truncate text-xs font-medium" title={banner.name}>
          {banner.name}
        </span>
        <button
          className="g-btn g-btn-sm ml-auto shrink-0 !px-2"
          onClick={(e) => {
            e.stopPropagation()
            onAdd()
          }}
          onPointerDown={(e) => e.stopPropagation()}
          title="Add to playlist"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}

/* ---------- Playlist row (sortable) ---------- */

function SortableRow({
  row,
  banner,
  index,
  mall,
  onUpdate,
  onRemove,
}: {
  row: PlaylistRow
  banner: Banner
  index: number
  mall: Mall
  onUpdate: (patch: Partial<PlaylistRow>) => void
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `pl-${row.bannerId}`,
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`glass-inset flex flex-wrap items-center gap-3 px-3 py-2.5 sm:flex-nowrap ${
        isDragging ? "z-10 opacity-80 shadow-2xl" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="w-6 text-center text-sm font-bold text-soft">{index + 1}</span>
        <button
          className="cursor-grab rounded-lg p-1.5 text-soft hover:bg-white/10 hover:text-ink active:cursor-grabbing"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={banner.thumbUrl || banner.url}
        alt={banner.name}
        className="h-11 w-[4.5rem] shrink-0 rounded-lg border border-white/15 object-cover"
      />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{banner.name}</div>
        <div className="text-[11px] text-soft">
          {banner.type === "video" ? "Video — plays full length" : "Image"}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <label className="flex items-center gap-1.5 text-[11px] text-soft">
          Duration
          <input
            type="number"
            min={1}
            max={3600}
            placeholder={`${mall.defaultDuration}s`}
            className="g-input !w-16 !px-2 !py-1 !text-xs"
            value={row.durationOverride ?? ""}
            onChange={(e) =>
              onUpdate({
                durationOverride: e.target.value === "" ? null : Math.max(1, Number(e.target.value) || 1),
              })
            }
          />
        </label>
        <select
          className="g-select !w-32 !px-2 !py-1 !text-xs"
          value={row.transitionOverride ?? ""}
          onChange={(e) => onUpdate({ transitionOverride: e.target.value || null })}
          title="Transition override"
        >
          <option value="">FX: mall default</option>
          <option value={RANDOM_TRANSITION}>FX: Random</option>
          {ANIMATIONS.map((a) => (
            <option key={a.id} value={a.id}>
              FX: {a.label}
            </option>
          ))}
        </select>
        <button
          className="g-btn g-btn-danger g-btn-sm !px-2"
          onClick={onRemove}
          title="Remove from playlist"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
