import { after } from "next/server"

// ── Emails (server only) ───────────────────────────────────────
// Sent through Resend. Emails are plain text, so nothing a
// customer types can turn into links or code in disguise.
// An email problem is only logged: it must never break an order or a message.

interface Email {
  to: string | undefined
  subject: string
  lines: (string | null)[] // null lines are left out
  replyTo?: string
  // Same key = same email. Resend sends it only once in 24 hours, so events
  // that Stripe repeats do not fill the inbox.
  onceKey?: string
}

// Waits for Resend, so call it inside after() when someone is waiting for a reply
export async function sendEmail({ to, subject, lines, replyTo, onceKey }: Email) {
  const key = process.env.RESEND_API_KEY
  if (!key || !to) {
    console.error(`Email not sent, RESEND_API_KEY or the address is missing: ${subject}`)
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

// To the shop owner (ALERT_EMAIL). Sends after the reply has gone out, so
// shoppers and Stripe never wait for it.
export function emailOwner(email: Omit<Email, "to">) {
  after(() => sendEmail({ to: process.env.ALERT_EMAIL, ...email }))
}
