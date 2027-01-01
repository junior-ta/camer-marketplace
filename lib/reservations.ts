import Stripe from "stripe"
import { supabaseAdmin } from "@/lib/supabase"
import type { UnavailableItem } from "@/lib/reservation-config"

// ── Stock reservation helpers (server only) ────────────────────
// Stock is held for 12 minutes, but Stripe keeps a payment page open for at
// least 30. So before held stock goes back on sale we must close the Stripe
// page too, otherwise two people could pay for the same last item.

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-02-25.clover",
})

interface Reservation {
  id: string
  stripe_session_id: string
}

interface ReservedItem {
  product_id: string
  quantity: number
}

// True once the Stripe page can no longer be paid
async function closeStripeSession(sessionId: string): Promise<boolean> {
  // Checkout never got as far as creating a Stripe page
  if (sessionId.startsWith("temp_")) return true

  try {
    await stripe.checkout.sessions.expire(sessionId)
    return true
  } catch {
    // Expiring fails if the page is already expired, or was already paid
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId)
      return session.status === "expired"
    } catch (err) {
      // Stripe has never heard of it, so nobody can pay it
      return (
        err instanceof Stripe.errors.StripeInvalidRequestError &&
        err.code === "resource_missing"
      )
    }
  }
}

// Closes the payment page, then frees the stock
async function closeReservation(reservation: Reservation) {
  if (await closeStripeSession(reservation.stripe_session_id)) {
    await supabaseAdmin
      .from("stock_reservations")
      .update({ status: "released" })
      .eq("id", reservation.id)
      .eq("status", "pending")
    return
  }

  // Already paid (webhook on its way) or Stripe is unreachable:
  // keep holding the stock so it cannot be sold twice
  await supabaseAdmin
    .from("stock_reservations")
    .update({ expires_at: new Date(Date.now() + 10 * 60_000).toISOString() })
    .eq("id", reservation.id)
    .eq("status", "pending")
}

// Frees a shopper's own pending reservations (all, or one Stripe session)
export async function closeUserReservations(userId: string, sessionId?: string) {
  let query = supabaseAdmin
    .from("stock_reservations")
    .select("id, stripe_session_id")
    .eq("user_id", userId)
    .eq("status", "pending")
  if (sessionId) query = query.eq("stripe_session_id", sessionId)

  const { data, error } = await query
  if (error) throw error
  await Promise.all((data ?? []).map(closeReservation))
}

// Everyone's holds that ran out of time but are not released yet.
// Separate from closing them, so checkout can look them up early.
export async function getExpiredReservations() {
  const { data, error } = await supabaseAdmin
    .from("stock_reservations")
    .select("id, stripe_session_id, items")
    .eq("status", "pending")
    .lte("expires_at", new Date().toISOString())
  if (error) throw error
  return data ?? []
}

// Frees the ones that hold these products. Others are left alone, because
// those shoppers can still finish paying while nobody else wants the item.
export async function closeExpiredReservations(
  expired: Awaited<ReturnType<typeof getExpiredReservations>>,
  productIds: string[]
) {
  const overlapping = expired.filter((r) =>
    (r.items as ReservedItem[]).some((i) => productIds.includes(i.product_id))
  )
  await Promise.all(overlapping.map(closeReservation))
}

// Lists exactly which cart lines cannot be bought, and how many are left
export async function findUnavailableItems(
  items: { product_id: string; name: string; quantity: number }[]
): Promise<UnavailableItem[]> {
  const [products, reservations] = await Promise.all([
    supabaseAdmin
      .from("products")
      .select("id, stock_qty, is_active")
      .in("id", items.map((i) => i.product_id)),
    supabaseAdmin
      .from("stock_reservations")
      .select("items")
      .eq("status", "pending")
      .gt("expires_at", new Date().toISOString()),
  ])
  if (products.error) throw products.error
  if (reservations.error) throw reservations.error

  const heldItems = reservations.data.flatMap((r) => r.items as ReservedItem[])

  return items
    .map((item) => {
      // A product hidden by an admin counts as having no stock
      const product = products.data.find((p) => p.id === item.product_id)
      const stock = product?.is_active ? product.stock_qty : 0
      const held = heldItems
        .filter((h) => h.product_id === item.product_id)
        .reduce((sum, h) => sum + h.quantity, 0)
      return {
        product_id: item.product_id,
        name: item.name,
        requested: item.quantity,
        available: Math.max(0, stock - held),
        held: Math.min(held, stock),
      }
    })
    .filter((item) => item.available < item.requested)
}
