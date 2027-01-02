"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import AuthCard, { AuthButton, AuthError, AuthField } from "@/components/AuthCard"

// Opened from the email. The token is in the address after "#".
export default function ResetPasswordPage() {
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError("The two passwords are not the same")
      return
    }
    setBusy(true)
    setError("")
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: window.location.hash.slice(1), password }),
      })
      if (res.ok) setDone(true)
      else setError((await res.json()).error ?? "Something went wrong. Please try again.")
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <AuthCard title="Password changed" intro="You can now sign in with your new password.">
        <Link href="/login" style={{
          display: "block", textAlign: "center", padding: 14, borderRadius: 9999,
          backgroundColor: "#123d28", color: "#fff", fontSize: 15, fontWeight: 700,
        }}>
          Sign in
        </Link>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Choose a new password" intro="Use at least 6 characters, and a password you do not use anywhere else.">
      <form onSubmit={handleSubmit}>
        <AuthField
          label="New password" type="password" autoComplete="new-password" minLength={6}
          value={password} onChange={(e) => setPassword(e.target.value)}
        />
        <AuthField
          label="New password again" type="password" autoComplete="new-password" minLength={6}
          value={confirm} onChange={(e) => setConfirm(e.target.value)}
        />
        <AuthError>{error}</AuthError>
        <AuthButton busy={busy}>{busy ? "Saving..." : "Save new password"}</AuthButton>
      </form>
      <Link href="/forgot-password" style={{ display: "block", textAlign: "center", marginTop: 20, fontSize: 14, fontWeight: 600, color: "#006b35" }}>
        Ask for a new link
      </Link>
    </AuthCard>
  )
}
