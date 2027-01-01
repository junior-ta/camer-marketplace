"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"

// Loads an admin-only API URL. Sends visitors to login and non-admins home.
// The real protection is isAdmin() in the API; this only tidies the page.
export function useAdminData<T>(url: string) {
  const { status } = useSession()
  const router = useRouter()
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(url)
      if (res.status === 403) {
        router.push("/")
        return
      }
      const body = await res.json()
      if (res.ok) setData(body)
      else setError(body.error ?? "Failed to load")
    } catch {
      setError("Failed to load. Check your connection and refresh.")
    }
  }, [url, router])

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login")
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch, not during the effect
    if (status === "authenticated") load()
  }, [status, load, router])

  return { data, setData, error }
}
