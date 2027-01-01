import { NextRequest, NextResponse } from "next/server"
import { getToken } from "next-auth/jwt"
import { supabaseAdmin } from "@/lib/supabase"
import Stripe from "stripe"
import {
  SHIPPING_FLAT_RATE_CENTS,
  SHIPPING_LABEL,
  SHIPPING_MIN_DAYS,
  SHIPPING_MAX_DAYS,
} from "@/lib/shipping"
import { RESERVATION_MINUTES } from "@/lib/reservation-config"
import {
  closeExpiredReservations,
  closeUserReservations,
  getExpiredReservations,
  findUnavailableItems,
} from "@/lib/reservations"

// Initialize Stripe with the secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-02-25.clover",
})

// ── POST /api/checkout ─────────────────────────────────────────
// Creates a Stripe checkout session from the user's current cart
export async function POST(req: NextRequest) {
  try {
    // Verify the user is authenticated
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    if (!token?.id) {
      return NextResponse.json({ error: "Unauthorised" }, { status: 401 })
    }

    // These three don't depend on each other, so run them at the same time:
    // 1. Read the cart with live prices
    // 2. Free the stock held by this user's earlier checkout
    // 3. Look up holds that ran out of time
    const [{ data: cartItems, error: cartError }, , expired] = await Promise.all([
      supabaseAdmin
      .from("cart_items")
      .select(`
        id,
        quantity,
        products (
          id, name, price, stock_qty, images, is_active
        )
      `)
      .eq("user_id", token.id),
      closeUserReservations(token.id as string),
      getExpiredReservations(),
    ])

    if (cartError) throw cartError

    // Cart must not be empty
    if (!cartItems || cartItems.length === 0) {
      return NextResponse.json(
        { error: "Your cart is empty" },
        { status: 400 }
      )
    }

    // Build items array for reservation + Stripe

    type CartProduct = {
      id: string
      name: string
      price: number
      stock_qty: number
      images: string[]
      is_active: boolean
    }

    const items = cartItems.map((item) => {
      // Supabase returns joined rows as object or array depending on relation type
      // Cast through unknown to avoid overlap error
      const product = (
        Array.isArray(item.products) ? item.products[0] : item.products
      ) as unknown as CartProduct
      return {
        product_id: product.id,
        quantity:   item.quantity,
        price:      product.price,
        name:       product.name,
        images:     product.images ?? [],
        is_active:  product.is_active,
      }
    })


    // ── Free expired holds on these products ──────────────────────
    // Also closes the matching Stripe page so it can't be paid later.
    await closeExpiredReservations(expired, items.map((i) => i.product_id))

    // Products an admin has hidden can't be bought, even from an older cart
    if (items.some((i) => !i.is_active)) {
      return NextResponse.json(
        {
          error: "Some items are no longer available",
          unavailable: await findUnavailableItems(items),
        },
        { status: 409 }
      )
    }

    // ── Reserve stock atomically before creating Stripe session ──
        // This prevents overselling in the time between add-to-cart and checkout
        
    // Short hold, so one shopper can't lock up a product for long
    const expiresAt = new Date(Date.now() + RESERVATION_MINUTES * 60_000).toISOString()
    const tempSessionId = `temp_${token.id}_${Date.now()}`

    const { data: reservationResult, error: reservationError } = await supabaseAdmin.rpc(
      "reserve_stock_atomic",
      {
        p_session_id: tempSessionId,
        p_user_id:    token.id,
        p_items:      items.map((i) => ({
          product_id: i.product_id,
          quantity:   i.quantity,
        })),
        p_expires_at: expiresAt,
      }
    )

    // A database error is not the same as "out of stock"
    if (reservationError) throw reservationError

    // Not enough stock: tell the shopper exactly which products and how many
    if (!reservationResult?.success) {
      return NextResponse.json(
        {
          error: "Some items are no longer available in the quantity you want",
          unavailable: await findUnavailableItems(items),
        },
        { status: 409 }
      )
    }

    // Build Stripe line items
    const lineItems = items.map((item) => ({
      price_data: {
        currency: "usd",
        product_data: {
          name: item.name,
          images: item.images?.[0] ? [item.images[0]] : [],
          metadata: { product_id: item.product_id },
        },
        unit_amount: Math.round(item.price * 100),
        // US style pricing: tax is added on top of the listed price
        tax_behavior: "exclusive" as const,
      },
      quantity: item.quantity,
    }))

    // Create Stripe session
    let session: Stripe.Checkout.Session
    try {
      session = await stripe.checkout.sessions.create({
        mode: "payment",
        payment_method_types: ["card"],
        line_items: lineItems,
        // Stripe collects the delivery address (we only ship within the US)
        shipping_address_collection: { allowed_countries: ["US"] },
        // One flat rate per order
        shipping_options: [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              display_name: SHIPPING_LABEL,
              fixed_amount: { amount: SHIPPING_FLAT_RATE_CENTS, currency: "usd" },
              tax_behavior: "exclusive",
              tax_code: "txcd_92010001", // Stripe's tax code for shipping
              delivery_estimate: {
                minimum: { unit: "business_day", value: SHIPPING_MIN_DAYS },
                maximum: { unit: "business_day", value: SHIPPING_MAX_DAYS },
              },
            },
          },
        ],
        // Stripe Tax works out sales tax from the delivery address.
        // Requires Stripe Tax to be set up in the Stripe dashboard.
        automatic_tax: { enabled: true },
        metadata: {
          user_id: token.id as string,
          temp_reservation_id: tempSessionId,
          cart_items: JSON.stringify(
            items.map((i) => ({
              product_id: i.product_id,
              quantity:   i.quantity,
              price:      i.price,
            }))
          ),
        },
        success_url: `${process.env.NEXTAUTH_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.NEXTAUTH_URL}/checkout/cancel?session_id={CHECKOUT_SESSION_ID}`,
        // 30 min is the shortest Stripe allows. Our own hold is shorter, and
        // closeExpiredReservations closes this page before reselling the stock.
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      })
    } catch (stripeError) {
      // No Stripe session means no payment, so free the reserved stock now
      // instead of waiting for the hold to run out
      await supabaseAdmin
        .from("stock_reservations")
        .update({ status: "released" })
        .eq("stripe_session_id", tempSessionId)
        .eq("status", "pending")
      throw stripeError
    }

    // Update reservation with the real Stripe session ID
    await supabaseAdmin
      .from("stock_reservations")
      .update({ stripe_session_id: session.id })
      .eq("stripe_session_id", tempSessionId)

    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error("POST /api/checkout error:", err)
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 500 }
    )
  }
}