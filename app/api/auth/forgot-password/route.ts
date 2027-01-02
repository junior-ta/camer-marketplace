import { after, NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { supabaseAdmin } from "@/lib/supabase"
import { sendEmail } from "@/lib/email"
import { createResetToken, RESET_LINK_MINUTES } from "@/lib/passwordReset"

const schema = z.object({ email: z.string().trim().email("Invalid email address").max(255) })

// ── POST /api/auth/forgot-password ─────────────────────────────
// Emails a reset link. The reply is always the same and is sent before we look
// for the account, so nobody can use this to find out who has one.
export async function POST(req: NextRequest) {
  try {
    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 })
    }

    after(() => sendResetLink(parsed.data.email))
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("POST /api/auth/forgot-password error:", err)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}

async function sendResetLink(email: string) {
  try {
    const { data: user, error } = await supabaseAdmin
      .from("users")
      .select("id, email, name, password_hash")
      .eq("email", email)
      .maybeSingle()
    if (error) throw error
    if (!user) return

    const token = createResetToken(user.id, user.password_hash)
    await sendEmail({
      to: user.email,
      subject: "Reset your Camer-Market password",
      onceKey: `reset-${token.slice(-64)}`,
      lines: [
        "Someone asked to reset the password of your Camer-Market account.",
        "",
        "Choose a new password here:",
        // After "#", so the token is never sent to servers or saved in their logs
        `${process.env.NEXTAUTH_URL}/reset-password#${token}`,
        "",
        `The link works once, for about ${RESET_LINK_MINUTES} minutes.`,
        "If this was not you, ignore this email. Your password stays the same.",
      ],
    })
  } catch (err) {
    console.error("Password reset email failed:", err)
  }
}
