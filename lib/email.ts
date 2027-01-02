import { after } from "next/server"

// ── Emails to the shop owner (server only) ─────────────────────
// Sent through Resend to ALERT_EMAIL. Emails are plain text, so nothing a
// customer types can turn into links or code in disguise.
// An email problem is only logged: it must never break an order or a message.

interface OwnerEmail {
  subject: string
  lines: (string | null)[] // null lines are left out
  replyTo?: string
  // Same key = same email. Resend sends it only once in 24 hours, so events
  // that Stripe repeats do not fill the inbox.
  onceKey?: string
}

async function send({ subject, lines, replyTo, onceKey }: OwnerEmail) {
  const key = process.env.RESEND_API_KEY
  const to = process.env.ALERT_EMAIL
  if (!key || !to) {
    console.error(`Email not sent, RESEND_API_KEY or ALERT_EMAIL is missing: ${subject}`)
    return
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(onceKey ? { "Idempotency-Key": onceKey } : {}),
      },
      body: JSON.stringify({
        // Resend's test sender only reaches the Resend account's own address.
        // Set EMAIL_FROM once the shop has its own verified domain.
        from: process.env.EMAIL_FROM || "Camer-Market <onboarding@resend.dev>",
        to: [to],
        subject: subject.replace(/\s+/g, " ").slice(0, 150),
        text: lines.filter((line) => line !== null).join("\n"),
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
    console.log(`📧 Email accepted by Resend: ${subject}`)
  } catch (err) {
    console.error(`Email not sent: ${subject}:`, err instanceof Error ? err.message : err)
  }
}

// Sends after the reply has gone out, so shoppers and Stripe never wait for it
export function emailOwner(email: OwnerEmail) {
  after(() => send(email))
}
