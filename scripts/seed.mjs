// Seeds demo data: one mall, sample banners, playlist, global settings.
// Run: node scripts/seed.mjs   (with DATABASE_URL set)
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

const SAMPLES = [
  "/samples/banner-1-summer-sale.svg",
  "/samples/banner-2-new-arrivals.svg",
  "/samples/banner-3-food-court.svg",
  "/samples/banner-4-tech-week.svg",
  "/samples/banner-5-fashion.svg",
  "/samples/banner-6-cinema.svg",
]

async function main() {
  // settings
  const settings = [
    ["siteName", "MallCast"],
    ["transition", "random"],
    ["duration", "10"],
    ["speed", "900"],
  ]
  for (const [key, value] of settings) {
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })
  }
  console.log("settings seeded")

  // banners
  const bannerIds = []
  for (const url of SAMPLES) {
    const name = url.split("/").pop().replace(/^\d+-/, "").replace(/\.svg$/, "").replace(/-/g, " ")
    const existing = await prisma.banner.findFirst({ where: { url } })
    const banner =
      existing ??
      (await prisma.banner.create({
        data: {
          name: name.replace(/\b\w/g, (c) => c.toUpperCase()),
          type: "image",
          url,
          thumbUrl: url,
        },
      }))
    bannerIds.push(banner.id)
  }
  console.log(`banners seeded: ${bannerIds.length}`)

  // mall + playlist
  const mall = await prisma.mall.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: "Sandton City Mall",
      location: "Johannesburg, South Africa",
      timezone: "Africa/Johannesburg",
      defaultDuration: 10,
      transition: "random",
      transitionSpeed: 900,
      muted: true,
      showClock: true,
      playlist: {
        create: {
          items: {
            create: bannerIds.map((bannerId, position) => ({
              bannerId,
              position,
              durationOverride: null,
              transitionOverride: null,
            })),
          },
        },
      },
    },
    include: { playlist: { include: { items: true } } },
  })
  console.log(`mall seeded: ${mall.name} (${mall.playlist?.items.length ?? 0} playlist items)`)

  const counts = {
    malls: await prisma.mall.count(),
    banners: await prisma.banner.count(),
    items: await prisma.playlistItem.count(),
  }
  console.log("done", counts)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
