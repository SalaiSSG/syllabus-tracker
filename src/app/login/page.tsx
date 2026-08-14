"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    try {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })

      if (res?.error) {
        setError("Invalid email or password. Please check your credentials.")
        setIsLoading(false)
        return
      }

      // Successful login -> refresh session & let middleware route to role dashboard
      router.refresh()
      router.push("/")
    } catch {
      setError("An unexpected authentication error occurred. Please try again.")
      setIsLoading(false)
    }
  }

  const fillDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword("Password123!")
    setError(null)
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-2 text-center">
          <div className="inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            Y3 Syllabus Tracker
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Account Sign In
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter your institutional email and password to access your role dashboard.
          </p>
        </div>

        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400 border border-red-200 dark:border-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1 text-left">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300" htmlFor="email">
              Institutional Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. teacher@y3demo.local"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1 text-left">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? "Signing In..." : "Sign In"}
          </Button>
        </form>

        {/* Demo Accounts Quick-Select for Development Testing */}
        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="mb-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            Development Demo Accounts (Click to test):
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => fillDemoAccount("teacher@y3demo.local")}
              className="rounded border border-slate-200 p-2 text-left hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
            >
              <div className="font-medium text-slate-800 dark:text-slate-200">Teacher</div>
              <div className="text-[10px] text-slate-500">teacher@y3demo.local</div>
            </button>

            <button
              type="button"
              onClick={() => fillDemoAccount("coordinator@y3demo.local")}
              className="rounded border border-slate-200 p-2 text-left hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
            >
              <div className="font-medium text-slate-800 dark:text-slate-200">Coordinator</div>
              <div className="text-[10px] text-slate-500">coordinator@y3demo.local</div>
            </button>

            <button
              type="button"
              onClick={() => fillDemoAccount("principal@y3demo.local")}
              className="rounded border border-slate-200 p-2 text-left hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
            >
              <div className="font-medium text-slate-800 dark:text-slate-200">Principal</div>
              <div className="text-[10px] text-slate-500">principal@y3demo.local</div>
            </button>

            <button
              type="button"
              onClick={() => fillDemoAccount("admin@y3demo.local")}
              className="rounded border border-slate-200 p-2 text-left hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
            >
              <div className="font-medium text-slate-800 dark:text-slate-200">Admin</div>
              <div className="text-[10px] text-slate-500">admin@y3demo.local</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
