"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  CloudUpload,
  Plus,
  Link2,
  Pencil,
  Trash2,
  Search,
  FileVideo,
  Eye,
  EyeOff,
  LoaderCircle,
  Copy,
} from "lucide-react"
import { upload as blobUpload } from "@vercel/blob/client"
import {
  PageHeader,
  Modal,
  ConfirmModal,
  EmptyState,
  Spinner,
  useToast,
  jfetch,
} from "@/components/ui"
import { formatBytes, guessMediaType, slugNameFromFilename } from "@/lib/utils"

type Banner = {
  id: number
  name: string
  type: "image" | "video"
  url: string
  thumbUrl: string | null
  sizeBytes: number | null
  isActive: boolean
  createdAt: string
  _count: { items: number }
}

type UploadJob = { id: number; name: string; stage: string }

export default function BannersPage() {
  const toast = useToast()
  const [banners, setBanners] = useState<Banner[] | null>(null)
  const [blobEnabled, setBlobEnabled] = useState(false)
  const [jobs, setJobs] = useState<UploadJob[]>([])
  const [query, setQuery] = useState("")
  const [dragOver, setDragOver] = useState(false)
  const [urlModal, setUrlModal] = useState(false)
  const [urlName, setUrlName] = useState("")
  const [urlValue, setUrlValue] = useState("")
  const [editTarget, setEditTarget] = useState<Banner | null>(null)
  const [editName, setEditName] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<Banner | null>(null)
  const [deleting, setDeleting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const jobSeq = useRef(1)

  useEffect(() => {
    loadBanners()
    jfetch<{ blob: boolean }>("/api/admin/storage")
      .then((s) => setBlobEnabled(s.blob))
      .catch(() => {})
  }, [])

  const loadBanners = useCallback(async () => {
    try {
      setBanners(await jfetch<Banner[]>("/api/admin/banners"))
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }, [toast])

  /* ---------- thumbnails ---------- */

  async function imageThumb(src: string): Promise<string | null> {
    return new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.onload = () => {
        try {
          const scale = 320 / (img.naturalWidth || 320)
          const canvas = document.createElement("canvas")
          canvas.width = 320
          canvas.height = Math.max(1, Math.round((img.naturalHeight || 200) * scale))
          canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height)
          resolve(canvas.toDataURL("image/jpeg", 0.55))
        } catch {
          resolve(null)
        }
      }
      img.onerror = () => resolve(null)
      img.src = src
      setTimeout(() => resolve(null), 10000)
    })
  }

  async function videoThumb(src: string): Promise<string | null> {
    return new Promise((resolve) => {
      const video = document.createElement("video")
      video.crossOrigin = "anonymous"
      video.muted = true
      video.preload = "auto"
      let done = false
      const finish = (v: string | null) => {
        if (done) return
        done = true
        resolve(v)
      }
      video.onloadeddata = () => {
        try {
          video.currentTime = Math.min(0.5, (video.duration || 1) / 3)
        } catch {
          /* some browsers */
        }
      }
      video.onseeked = () => {
        try {
          const scale = 320 / (video.videoWidth || 320)
          const canvas = document.createElement("canvas")
          canvas.width = 320
          canvas.height = Math.max(1, Math.round((video.videoHeight || 180) * scale))
          canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height)
          finish(canvas.toDataURL("image/jpeg", 0.55))
        } catch {
          finish(null)
        }
      }
      video.onerror = () => finish(null)
      video.src = src
      setTimeout(() => finish(null), 12000)
    })
  }

  /* ---------- upload pipeline ---------- */

  async function setStage(id: number, stage: string) {
    setJobs((js) => js.map((j) => (j.id === id ? { ...j, stage } : j)))
  }

  async function processFile(file: File) {
    const id = jobSeq.current++
    setJobs((js) => [...js, { id, name: file.name, stage: "Uploading…" }])
    try {
      const type = guessMediaType(file.name, file.type)
      let url: string
      if (blobEnabled) {
        await setStage(id, "Uploading to Vercel Blob…")
        const res = await blobUpload(`${Date.now()}-${file.name}`, file, {
          access: "public",
          handleUploadUrl: "/api/blob-upload",
          contentType: file.type,
        })
        url = res.url
      } else {
        await setStage(id, "Uploading (local storage)…")
        const fd = new FormData()
        fd.append("file", file)
        const r = await fetch("/api/admin/upload", { method: "POST", body: fd })
        if (!r.ok) {
          const err = await r.json().catch(() => ({}))
          throw new Error(err.error ?? `Upload failed (${r.status})`)
        }
        url = ((await r.json()) as { url: string }).url
      }

      await setStage(id, "Creating thumbnail…")
      const objectUrl = URL.createObjectURL(file)
      const thumb =
        type === "video" ? await videoThumb(objectUrl) : await imageThumb(objectUrl)
      URL.revokeObjectURL(objectUrl)

      await setStage(id, "Saving…")
      await jfetch("/api/admin/banners", {
        method: "POST",
        body: JSON.stringify({
          name: slugNameFromFilename(file.name),
          type,
          url,
          thumbUrl: thumb,
          sizeBytes: file.size,
        }),
      })
      await loadBanners()
      toast("ok", `Uploaded “${slugNameFromFilename(file.name)}”`)
    } catch (e) {
      toast("err", `${file.name}: ${(e as Error).message}`)
    } finally {
      setJobs((js) => js.filter((j) => j.id !== id))
    }
  }

  function pickFiles(files: FileList | null) {
    if (!files) return
    Array.from(files).forEach((f) => processFile(f))
    if (fileInput.current) fileInput.current.value = ""
  }

  async function addByUrl() {
    if (!urlValue.trim()) return
    try {
      const type = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(urlValue) ? "video" : "image"
      const thumb = type === "image" ? await imageThumb(urlValue) : null
      await jfetch("/api/admin/banners", {
        method: "POST",
        body: JSON.stringify({
          name: urlName.trim() || slugNameFromFilename(urlValue),
          type,
          url: urlValue.trim(),
          thumbUrl: thumb,
        }),
      })
      toast("ok", "Banner added from URL")
      setUrlModal(false)
      setUrlName("")
      setUrlValue("")
      await loadBanners()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function saveRename() {
    if (!editTarget) return
    try {
      await jfetch(`/api/admin/banners/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName }),
      })
      toast("ok", "Banner renamed")
      setEditTarget(null)
      await loadBanners()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function toggleActive(b: Banner) {
    try {
      await jfetch(`/api/admin/banners/${b.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !b.isActive }),
      })
      await loadBanners()
    } catch (e) {
      toast("err", (e as Error).message)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await jfetch(`/api/admin/banners/${deleteTarget.id}`, { method: "DELETE" })
      toast("ok", "Banner deleted (removed from all playlists)")
      setDeleteTarget(null)
      await loadBanners()
    } catch (e) {
      toast("err", (e as Error).message)
    } finally {
      setDeleting(false)
    }
  }

  const filtered = (banners ?? []).filter((b) =>
    b.name.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div>
      <PageHeader
        title="Banners"
        subtitle="Your media library. Upload images or videos, or add them by URL. Active banners are available for all playlists."
        actions={
          <>
            <button className="g-btn" onClick={() => setUrlModal(true)}>
              <Link2 className="h-4 w-4" /> Add by URL
            </button>
            <button className="g-btn g-btn-primary" onClick={() => fileInput.current?.click()}>
              <Plus className="h-4 w-4" /> Upload
            </button>
          </>
        }
      />

      <input
        ref={fileInput}
        type="file"
        multiple
        accept="image/*,video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => pickFiles(e.target.files)}
      />

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          pickFiles(e.dataTransfer.files)
        }}
        onClick={() => fileInput.current?.click()}
        className={`glass cursor-pointer p-8 text-center transition-all ${
          dragOver ? "border-accent/70 bg-accent/10 scale-[1.01]" : ""
        }`}
      >
        <CloudUpload className="mx-auto h-8 w-8 text-accent" />
        <p className="mt-3 text-sm font-medium">
          Drag &amp; drop images or videos here, or click to browse
        </p>
        <p className="mt-1 text-xs text-soft">
          JPG, PNG, WebP, GIF, SVG, MP4, WebM, MOV — stored on{" "}
          {blobEnabled ? "Vercel Blob" : "local storage (configure Vercel Blob before going live)"}
        </p>
      </div>

      {/* Upload jobs */}
      {jobs.length > 0 && (
        <div className="glass mt-4 space-y-2 p-4">
          {jobs.map((j) => (
            <div key={j.id} className="flex items-center gap-3 text-sm">
              <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-accent" />
              <span className="truncate font-medium">{j.name}</span>
              <span className="ml-auto shrink-0 text-xs text-soft">{j.stage}</span>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="mt-6 flex items-center gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
          <input
            className="g-input pl-9"
            placeholder="Search banners…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="text-xs text-soft">
          {banners ? `${filtered.length} of ${banners.length}` : ""}
        </span>
      </div>

      {/* Grid */}
      {!banners ? (
        <Spinner label="Loading library…" />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<CloudUpload className="h-6 w-6" />} title="No banners yet">
          Upload your first image or video above — then build a playlist for a mall.
        </EmptyState>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {filtered.map((b) => (
            <div
              key={b.id}
              className={`glass glass-hover overflow-hidden ${b.isActive ? "" : "opacity-55"}`}
            >
              <div className="relative aspect-[16/10] bg-black/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.thumbUrl || b.url}
                  alt={b.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="g-chip absolute left-2 top-2 !bg-black/55 text-[10px]">
                  {b.type === "video" ? (
                    <>
                      <FileVideo className="h-3 w-3" /> Video
                    </>
                  ) : (
                    "Image"
                  )}
                </span>
                {!b.isActive && (
                  <span className="g-chip absolute right-2 top-2 !bg-black/55 text-[10px]">
                    Hidden
                  </span>
                )}
              </div>
              <div className="p-3.5">
                <div className="truncate text-sm font-semibold" title={b.name}>
                  {b.name}
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-soft">
                  {b.sizeBytes ? <span>{formatBytes(b.sizeBytes)}</span> : null}
                  {b._count.items > 0 && <span>· in {b._count.items} playlist(s)</span>}
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    className="g-btn g-btn-sm"
                    title={b.isActive ? "Hide from TVs" : "Show on TVs"}
                    onClick={() => toggleActive(b)}
                  >
                    {b.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    className="g-btn g-btn-sm"
                    title="Copy URL"
                    onClick={() => {
                      navigator.clipboard.writeText(b.url).then(
                        () => toast("ok", "URL copied"),
                        () => toast("err", "Could not copy")
                      )
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="g-btn g-btn-sm"
                    title="Rename"
                    onClick={() => {
                      setEditTarget(b)
                      setEditName(b.name)
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    className="g-btn g-btn-danger g-btn-sm ml-auto"
                    title="Delete"
                    onClick={() => setDeleteTarget(b)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add by URL */}
      <Modal open={urlModal} onClose={() => setUrlModal(false)} title="Add banner by URL">
        <div className="space-y-4">
          <div>
            <label className="g-label">Display name</label>
            <input
              className="g-input"
              value={urlName}
              onChange={(e) => setUrlName(e.target.value)}
              placeholder="e.g. Summer Sale 2026"
            />
          </div>
          <div>
            <label className="g-label">Image or video URL</label>
            <input
              className="g-input"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder="https://…/banner.jpg or https://…/ad.mp4"
            />
            <p className="mt-1.5 text-xs text-soft">
              The URL must be publicly reachable so the TV boxes can play it.
            </p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button className="g-btn" onClick={() => setUrlModal(false)}>
            Cancel
          </button>
          <button className="g-btn g-btn-primary" onClick={addByUrl} disabled={!urlValue.trim()}>
            Add banner
          </button>
        </div>
      </Modal>

      {/* Rename */}
      <Modal open={!!editTarget} onClose={() => setEditTarget(null)} title="Rename banner">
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

      {/* Delete */}
      <ConfirmModal
        open={!!deleteTarget}
        title="Delete banner?"
        message={`“${deleteTarget?.name}” will be removed from the library and from every playlist that uses it. This cannot be undone.`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
        busy={deleting}
      />
    </div>
  )
}
