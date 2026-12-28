import { NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import { auth } from "@/auth"
import { allowedContentType } from "@/lib/utils"

/**
 * Local-development upload fallback (used when BLOB_READ_WRITE_TOKEN is not
 * configured — e.g. in this sandbox preview). On Vercel, uploads go directly
 * to Vercel Blob via /api/blob-upload instead.
 */
export const runtime = "nodejs"

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const form = await request.formData()
  const file = form.get("file")
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 })
  }
  if (!allowedContentType(file.type)) {
    return NextResponse.json({ error: `Unsupported file type: ${file.type}` }, { status: 400 })
  }
  if (file.size > 30 * 1024 * 1024) {
    return NextResponse.json({ error: "Local uploads are limited to 30 MB" }, { status: 400 })
  }

  const ext = (file.name.match(/\.([a-zA-Z0-9]+)$/)?.[1] ?? "bin").toLowerCase()
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const dir = path.join(process.cwd(), "public", "uploads")
  await mkdir(dir, { recursive: true })
  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(path.join(dir, safeName), buffer)

  return NextResponse.json({ url: `/uploads/${safeName}`, size: file.size })
}
