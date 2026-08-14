import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { getDashboardForRole } from "@/lib/auth-helpers"

export default async function Home() {
  const session = await auth()

  if (session?.user) {
    redirect(getDashboardForRole(session.user.role))
  }

  redirect("/login")
}
