import type { Metadata, Viewport } from "next"
import { Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
})

export const metadata: Metadata = {
  title: "MallCast — Mall Digital Signage",
  description:
    "Rotate advertising banners on mall TV screens and manage everything remotely: banners, playlists, animations and screens.",
  // Admin-configurable app icon (falls back to the built-in MallCast icon)
  icons: { icon: "/api/branding/icon", apple: "/api/branding/icon" },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1026",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh font-sans text-ink antialiased">
        {/* Standalone baseline for legacy WebViews that cannot parse Tailwind utilities. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/app-fallback.css" precedence="default" />
        <div className="app-bg" aria-hidden />
        {children}
      </body>
    </html>
  )
}
