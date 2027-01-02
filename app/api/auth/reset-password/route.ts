import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { supabaseAdmin } from "@/lib/supabase"
import { isValidSignature, readResetToken } from "@/lib/passwordReset"

const schema = z.object({
  token: z.string().max(200),
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
})

// ── POST /api/auth/reset-password ──────────────────────────────
// Sets a new password. The signed link from the email is the proof of identity.
export async function POST(req: NextRequest) {
  const badLink = () =>
    NextResponse.json(
      { error: "This link is no longer valid. Please ask for a new one." },
      { status: 400 }
    )

  try {
    const parsed = schema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 })
    }

    const token = readResetToken(parsed.data.token)
    if (!token) return badLink()

    const { data: user, error } = await supabaseAdmin
      .from("users")
      .select("id, password_hash")
      .eq("id", token.userId)
      .maybeSingle()
    if (error) throw error
    if (!user || !isValidSignature(token, user.password_hash)) return badLink()

    // Only if the password is still the old one, so a link can't be used twice
    // even when two requests arrive together
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("users")
      .update({ password_hash: await bcrypt.hash(parsed.data.password, 12) })
      .eq("id", user.id)
      .eq("password_hash", user.password_hash)
      .select("id")
    if (updateError) throw updateError
    if (updated.length === 0) return badLink()

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("POST /api/auth/reset-password error:", err)
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 })
  }
}
