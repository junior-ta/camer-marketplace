import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase"
import { isAdmin } from "@/lib/admin"
import { z } from "zod"
import Stripe from "stripe"
import { STATUS_TRANSITIONS } from "@/lib/orderStatus"

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-02-25.clover",
})

const updateSchema = z.object({
  status: z.enum(["pending", "paid", "shipped", "cancelled"]),
})

// Reads payment details from Stripe. Returns null if Stripe is unreachable,
// so the admin can still see the rest of the order.
async function getPayment(sessionId: string) {
  try {
    const session = await stripe.checkout.sessions.retrieve(
      sessionId,
      { expand: ["payment_intent.latest_charge"] },
      { timeout: 8000, maxNetworkRetries: 0 }
    )
    const intent = session.payment_intent as Stripe.PaymentIntent | null
    const charge = intent?.latest_charge as Stripe.Charge | null | undefined
    const card = charge?.payment_method_details?.card

    return {
      status: charge?.refunded
        ? "Refunded"
        : charge?.amount_refunded
          ? "Partly refunded"
          : session.payment_status,
      email: session.customer_details?.email ?? null,
      phone: session.customer_details?.phone ?? null,
      card: card ? `${card.brand?.toUpperCase()} ending in ${card.last4}` : null,
      receipt_url: charge?.receipt_url ?? null,
      dashboard_url: intent
        ? `https://dashboard.stripe.com/${session.livemode ? "" : "test/"}payments/${intent.id}`
        : null,
    }
  } catch (err) {
    console.error("Could not load payment from Stripe:", err)
    return null
  }
}

// ── GET /api/admin/orders/[id] ─────────────────────────────────
// Full order for the admin receipt page: items, costs, buyer and payment.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    // Name the user columns: password_hash must never leave the server
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(`
        *,
        users ( id, name, email, created_at ),
        order_items (
          id, quantity, unit_price,
          products ( id, name, images )
        )
      `)
      .eq("id", id)
      .maybeSingle()

    if (error) throw error
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    const payment = await getPayment(order.stripe_session_id)
    return NextResponse.json({ ...order, payment })
  } catch (err) {
    console.error("GET /api/admin/orders/[id] error:", err)
    return NextResponse.json({ error: "Failed to load order" }, { status: 500 })
  }
}

// ── PATCH /api/admin/orders/[id] ───────────────────────────────
// Allows an admin to update an order's status.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // admin check
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params

    const body = await req.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status" },
        { status: 400 }
      )
    }

    const { status: newStatus } = parsed.data

    // Fetch current order status
    const { data: order, error: fetchError } = await supabaseAdmin
      .from("orders")
      .select("id, status")
      .eq("id", id)
      .single()

    if (fetchError || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    // Validate the status transition is allowed
    const allowed = STATUS_TRANSITIONS[order.status] ?? []
    if (!allowed.includes(newStatus)) {
      return NextResponse.json(
        {
          error: `Cannot transition order from "${order.status}" to "${newStatus}"`,
        },
        { status: 400 }
      )
    }

    // Update the order status
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("orders")
      .update({ status: newStatus })
      .eq("id", id)
      .select()
      .single()

    if (updateError) throw updateError

    return NextResponse.json(updated)
  } catch (err) {
    console.error("PATCH /api/admin/orders/[id] error:", err)
    return NextResponse.json(
      { error: "Failed to update order status" },
      { status: 500 }
    )
  }
}