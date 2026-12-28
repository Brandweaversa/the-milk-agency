"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Lock, User, LoaderCircle } from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState("admin")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await signIn("credentials", {
        username,
        password,
        redirect: false,
      })
      if (res?.error) {
        setError("Wrong username or password")
        setLoading(false)
        return
      }
      router.push("/admin")
      router.refresh()
    } catch {
      setError("Something went wrong — please try again")
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-md">
        <form onSubmit={submit} className="glass-strong p-9">
          <h1 className="text-center text-2xl font-bold tracking-tight">MallCast Admin</h1>
          <p className="mt-2 text-center text-soft text-sm">
            Sign in to manage banners, playlists and screens
          </p>

          <div className="mt-8 space-y-4">
            <div>
              <label className="g-label" htmlFor="username">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
                <input
                  id="username"
                  className="g-input pl-9"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>
            <div>
              <label className="g-label" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
                <input
                  id="password"
                  type="password"
                  className="g-input pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-[#ff6b7a]/40 bg-[#ff6b7a]/10 px-4 py-2.5 text-sm text-[#ffb3bb]">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="g-btn g-btn-primary mt-7 w-full py-3 text-base"
            disabled={loading}
          >
            {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {loading ? "Signing in…" : "Sign in"}
          </button>

          <p className="mt-5 text-center text-xs text-soft">
            Credentials are set with the AUTH_ADMIN_USERNAME and AUTH_ADMIN_PASSWORD environment
            variables.
          </p>
        </form>
      </div>
    </main>
  )
}
