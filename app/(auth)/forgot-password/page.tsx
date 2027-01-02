"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import AuthCard, { AuthButton, AuthError, AuthField } from "@/components/AuthCard"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError("")
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      if (res.ok) setSent(true)
      else setError((await res.json()).error ?? "Something went wrong. Please try again.")
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  const backLink = (
    <Link href="/login" style={{ display: "block", textAlign: "center", marginTop: 20, fontSize: 14, fontWeight: 600, color: "#006b35" }}>
      Back to sign in
    </Link>
  )

  if (sent) {
    return (
      <AuthCard
        title="Check your email"
        intro={`If ${email.trim()} has an account, we sent it a link to choose a new password. It can take a few minutes. Please check your spam folder too.`}
      >
        {backLink}
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Forgot your password?" intro="Enter your email address and we will send you a link to choose a new one.">
      <form onSubmit={handleSubmit}>
        <AuthField
          label="Email address" type="email" autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)}
        />
        <AuthError>{error}</AuthError>
        <AuthButton busy={busy}>{busy ? "Sending..." : "Send the link"}</AuthButton>
      </form>
      {backLink}
    </AuthCard>
  )
}
