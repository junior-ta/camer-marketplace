import { createHmac, timingSafeEqual } from "crypto"

// ── Password reset links (server only) ─────────────────────────
// A link holds the user id, an end time and a signature, so nothing has to be
// stored. The signature also covers the current password hash: as soon as the
// password changes, every older link stops working.

export const RESET_LINK_MINUTES = 60
// Requests within the same 5 minutes give the same link, so it is emailed once
const STEP_MS = 5 * 60_000

function sign(userId: string, expires: number, passwordHash: string) {
  return createHmac("sha256", process.env.NEXTAUTH_SECRET!)
    .update(`password-reset:${userId}:${expires}:${passwordHash}`)
    .digest("hex")
}

export function createResetToken(userId: string, passwordHash: string) {
  const expires = Math.ceil(Date.now() / STEP_MS) * STEP_MS + RESET_LINK_MINUTES * 60_000
  return `${userId}.${expires}.${sign(userId, expires, passwordHash)}`
}

// Only reads the token. It proves nothing until isValidSignature says so.
export function readResetToken(token: string) {
  const match = /^([0-9a-f-]{36})\.(\d{13})\.([0-9a-f]{64})$/.exec(token)
  if (!match) return null
  const expires = Number(match[2])
  return expires > Date.now() ? { userId: match[1], expires, signature: match[3] } : null
}

export function isValidSignature(
  token: { userId: string; expires: number; signature: string },
  passwordHash: string
) {
  const expected = sign(token.userId, token.expires, passwordHash)
  return timingSafeEqual(Buffer.from(token.signature), Buffer.from(expected))
}
