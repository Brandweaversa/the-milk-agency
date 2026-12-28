import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { getSettings } from "@/lib/settings"
import AdminShell from "@/components/admin/AdminShell"

export const dynamic = "force-dynamic"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session) redirect("/login")
  const settings = await getSettings()
  return <AdminShell siteName={settings.siteName}>{children}</AdminShell>
}
