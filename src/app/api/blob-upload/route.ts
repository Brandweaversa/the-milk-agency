import { NextResponse } from "next/server"
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client"
import { auth } from "@/auth"

/**
 * Vercel Blob direct-upload endpoint.
 * The browser uploads large media files straight to Blob storage through this
 * token handler, avoiding serverless request-size limits.
 * Requires BLOB_READ_WRITE_TOKEN env var (see the setup guide).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

const body = (await request.json()) as HandleUploadBody

const jsonResponse = await handleUpload({
  body,
  request,
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/svg+xml",
        "video/mp4",
        "video/webm",
        "video/quicktime",
        "video/x-m4v",
      ],
      maximumSizeInBytes: 200 * 1024 * 1024,
      addRandomSuffix: true,
      tokenPayload: JSON.stringify({}),
    }),
    onUploadCompleted: async () => {
      // Banner DB record is created separately by /api/admin/banners
    },
  })

  return NextResponse.json(jsonResponse)
}
