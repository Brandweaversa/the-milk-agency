import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"

/**
 * Constant-time string comparison via Web Crypto (works in the Edge runtime
 * where middleware runs, and in Node where API routes run).
 */
async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest("SHA-256", data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)])
  if (ha.length !== hb.length) return false
  let diff = 0
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i)
  return diff === 0
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Admin",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = process.env.AUTH_ADMIN_USERNAME || "admin"
        const password = process.env.AUTH_ADMIN_PASSWORD || ""
        const okUser = await safeEqual(String(credentials?.username ?? ""), username)
        const okPass = await safeEqual(String(credentials?.password ?? ""), password)
        if (okUser && okPass) {
          return { id: "admin", name: username }
        }
        return null
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.name = user.name
      return token
    },
  },
})
