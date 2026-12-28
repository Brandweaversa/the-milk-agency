// Generates 6 sample SVG banners (1920x1080) into public/samples/
import { mkdirSync, writeFileSync } from "fs"
import { dirname, join } from "path"
import { fileURLToPath } from "url"

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "samples")
mkdirSync(outDir, { recursive: true })

const banners = [
  {
    name: "banner-1-summer-sale.svg",
    title: "SUMMER SALE",
    sub: "UP TO 50% OFF · ENTIRE MALL",
    from: "#ff5f6d",
    to: "#ffc371",
    accent: "#ffffff",
  },
  {
    name: "banner-2-new-arrivals.svg",
    title: "NEW ARRIVALS",
    sub: "AUTUMN COLLECTION · LEVEL 2",
    from: "#4f8bff",
    to: "#9d7bff",
    accent: "#eaf2ff",
  },
  {
    name: "banner-3-food-court.svg",
    title: "FOOD COURT",
    sub: "TASTE THE WORLD · OPEN TILL 9PM",
    from: "#11998e",
    to: "#38ef7d",
    accent: "#eafff3",
  },
  {
    name: "banner-4-tech-week.svg",
    title: "TECH WEEK",
    sub: "GADGETS &amp; DEALS · LEVEL 1",
    from: "#0f2027",
    to: "#2c5364",
    accent: "#7be0ff",
  },
  {
    name: "banner-5-fashion.svg",
    title: "FASHION WEEK",
    sub: "RUNWAY LOOKS · STORE DIRECTORY",
    from: "#8e2de2",
    to: "#4a00e0",
    accent: "#f3e8ff",
  },
  {
    name: "banner-6-cinema.svg",
    title: "CINEMA NIGHT",
    sub: "TICKETS 2-FOR-1 · FRIDAYS",
    from: "#232526",
    to: "#7a1c1c",
    accent: "#ffd36b",
  },
]

const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${b.from}"/>
      <stop offset="1" stop-color="${b.to}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.8" cy="0.15" r="0.9">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/>
      <stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#bg)"/>
  <rect width="1920" height="1080" fill="url(#glow)"/>
  <circle cx="1700" cy="880" r="380" fill="#ffffff" opacity="0.08"/>
  <circle cx="220" cy="140" r="260" fill="#ffffff" opacity="0.07"/>
  <rect x="120" y="380" width="180" height="14" rx="7" fill="${b.accent}" opacity="0.9"/>
  <text x="120" y="560" font-family="Arial, Helvetica, sans-serif" font-size="150" font-weight="800" fill="${b.accent}" letter-spacing="6">${b.title}</text>
  <text x="124" y="650" font-family="Arial, Helvetica, sans-serif" font-size="52" font-weight="500" fill="${b.accent}" opacity="0.85" letter-spacing="10">${b.sub}</text>
  <text x="120" y="980" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="600" fill="${b.accent}" opacity="0.6" letter-spacing="4">MALLCAST · DIGITAL SIGNAGE DEMO</text>
</svg>
`

for (const b of banners) {
  writeFileSync(join(outDir, b.name), svg(b))
  console.log("wrote", b.name)
}
