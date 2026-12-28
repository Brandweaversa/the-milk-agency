import { NextResponse } from "next/server"

/** Tells the admin UI which storage backend to use. */
export async function GET() {
  return NextResponse.json({
    blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
  })
}
