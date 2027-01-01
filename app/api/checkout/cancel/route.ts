import { NextRequest, NextResponse } from "next/server"
import { getToken } from "next-auth/jwt"
import { z } from "zod"
import { closeUserReservations } from "@/lib/reservations"

const cancelSchema = z.object({
  session_id: z.string().max(255).nullish(),
})

// ── POST /api/checkout/cancel ──────────────────────────────────
// Called when user lands on the cancel page.
// Releases any pending stock reservations for this user.
// This is a fallback for when Stripe's checkout.session.expired
// webhook hasn't fired yet (common in development).
export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    if (!token?.id) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
    }

    const parsed = cancelSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    }

    // Frees this session's stock, or all of the user's holds if no ID was sent.
    // Also closes the Stripe page so it can't be paid after the stock is freed.
    await closeUserReservations(token.id as string, parsed.data.session_id ?? undefined)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("POST /api/checkout/cancel error:", err)
    return NextResponse.json(
      { error: "Failed to release reservation" },
      { status: 500 }
    )
  }
}