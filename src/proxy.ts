import { NextResponse } from "next/server"

import { auth } from "@/auth"

// Protect the admin dashboard and all admin APIs.
// (Next.js 16 renamed middleware to proxy.)
export default auth((req) => {
  const path = req.nextUrl.pathname
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
    if (!req.auth) {
      if (path.startsWith("/api/admin")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      const loginUrl = new URL("/login", req.url)
      return NextResponse.redirect(loginUrl)
    }
  }
})

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
}
