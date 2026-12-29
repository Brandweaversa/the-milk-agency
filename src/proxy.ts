import { NextResponse } from "next/server"

import { auth } from "@/auth"

// Protect the admin dashboard and all admin APIs.
// (Next.js 16 renamed middleware to proxy.)
export default auth((req) => {
  const path = req.nextUrl.pathname
  const userAgent = req.headers.get("user-agent") || ""
  const chromeMatch = userAgent.match(/(?:Chrome|CriOS)\/(\d+)/)
  const oldChrome = chromeMatch ? Number(chromeMatch[1]) < 111 : false

  // Serve a lightweight home page to legacy browsers that cannot run the modern app shell.
  // A rewrite keeps the public start URL at / for installed app launches.
  if (path === "/" && oldChrome) {
    return NextResponse.rewrite(new URL("/home-tv.html", req.url))
  }

  // Route legacy TV browsers to the standalone compatibility player.
  // Modern browsers continue using the full React display page.
  if (path === "/display" && oldChrome) {
    return NextResponse.redirect(new URL("/display-tv.html", req.url))
  }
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
  matcher: ["/", "/display", "/admin/:path*", "/api/admin/:path*"],
}
