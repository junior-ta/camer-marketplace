import { NextRequest, NextResponse } from "next/server"
import { createHash } from "crypto"
import Stripe from "stripe"
import { supabaseAdmin } from "@/lib/supabase"
import { refreshCatalog } from "@/lib/catalog"
import { emailOwner } from "@/lib/email"

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-02-25.clover",
})

// ── POST /api/stripe ───────────────────────────────────────────
// Handles incoming Stripe webhook events
// This route must NOT parse the body as JSON — Stripe needs the raw bytes
// to verify the signature
export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = req.headers.get("stripe-signature")

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 })
  }

  let event: Stripe.Event

  try {
    // Verify the webhook came from Stripe using the webhook secret
    // This prevents anyone from faking a successful payment event
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    console.error("Webhook signature verification failed:", err)
    return NextResponse.json(
      { error: "Invalid signature" },
      { status: 400 }
    )
  }

  try {
    if (event.type === "checkout.session.completed") {
      // Payment succeeded — confirm reservation + create order
      await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
    }

    if (event.type === "checkout.session.expired") {
      // User abandoned checkout or session timed out — release reservation
      await handleCheckoutExpired(event.data.object as Stripe.Checkout.Session)
    }
  } catch (err) {
    console.error("Webhook handler error:", err)
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session
      emailOwner({
        subject: "Problem: a paid order is not fully saved",
        onceKey: `order-failed-${session.id}`,
        lines: [
          "A customer paid, but the site could not finish saving the order.",
          "",
          `Customer: ${session.customer_details?.email ?? "unknown"}`,
          `Paid: $${((session.amount_total ?? 0) / 100).toFixed(2)}`,
          `Reason: ${err instanceof Error ? err.message : "unknown"}`,
          "",
          "What to do: usually nothing. Stripe tries again by itself, and you get the",
          "\"New order\" email once it works. If that has not come after a few hours,",
          "look up this payment in Stripe and check the order in the admin pages:",
          `Stripe session: ${session.id}`,
          `${process.env.NEXTAUTH_URL}/admin/orders`,
        ],
      })
    }
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

// ── getPaidItems ───────────────────────────────────────────────
// Asks Stripe what was paid for. Checkout puts our product id on every line,
// so this works for a cart of any size.
async function getPaidItems(sessionId: string) {
  const lines = await stripe.checkout.sessions.listLineItems(sessionId, {
    limit: 100, // the most lines a Stripe payment page can have
    expand: ["data.price.product"],
  })

  const items = lines.data.map((line) => {
    const product = line.price?.product as Stripe.Product | undefined
    const product_id = product?.metadata?.product_id
    if (!product_id || !line.quantity || line.price?.unit_amount == null) {
      throw new Error(`Cannot read line item ${line.id} of ${sessionId}`)
    }
    return {
      product_id,
      name: line.description ?? product.name,
      quantity: line.quantity,
      price: line.price.unit_amount / 100,
    }
  })

  if (items.length === 0) throw new Error(`No line items in ${sessionId}`)
  return items
}

// ── findOrCreateOrder ──────────────────────────────────────────
// Stripe can send the same payment more than once. The database allows one
// order per Stripe session, so a repeat always gets the same order back.
async function findOrCreateOrder(session: Stripe.Checkout.Session, userId: string, total: number) {
  const find = () =>
    supabaseAdmin
      .from("orders")
      .select("id, order_items(id)")
      .eq("stripe_session_id", session.id)
      .maybeSingle()

  const existing = await find()
  if (existing.error) throw existing.error
  if (existing.data) return { id: existing.data.id as string, hasItems: existing.data.order_items.length > 0 }

  const { data, error } = await supabaseAdmin
    .from("orders")
    .insert({ user_id: userId, stripe_session_id: session.id, status: "paid", total_amount: total })
    .select("id")
    .single()

  // A repeat created it at the same moment (23505 = already exists): use that one
  if (error?.code === "23505") {
    const other = await find()
    if (other.data) return { id: other.data.id as string, hasItems: other.data.order_items.length > 0 }
  }
  if (error || !data) throw new Error(`Failed to create order: ${error?.message}`)
  return { id: data.id as string, hasItems: false }
}

// The same order and product always give the same row id, so the same line
// can never be saved twice, even if two repeats arrive together.
function orderItemId(orderId: string, productId: string) {
  const h = createHash("sha256").update(`${orderId}:${productId}`).digest("hex")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`
}

// ── handleCheckoutCompleted ────────────────────────────────────
// Called when a Stripe payment succeeds.
// Creates the order, decrements stock, and clears the cart.
//
// If a step throws, Stripe gets an error reply and sends the payment again
// later (for up to 3 days with live payments). So every step must be safe to
// repeat: it finishes what is missing and never does anything twice.
async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const { user_id, temp_reservation_id } = session.metadata ?? {}

  if (!user_id) {
    throw new Error("Missing metadata in Stripe session")
  }

  // Read first: if Stripe cannot be reached, nothing is half saved
  const paidItems = await getPaidItems(session.id)

  const totalAmount = session.amount_total
    ? session.amount_total / 100 // convert cents back to dollars
    : paidItems.reduce((sum, item) => sum + item.price * item.quantity, 0)

  // ── 1. Create the order record, or find it if this is a repeat ──
  const order = await findOrCreateOrder(session, user_id, totalAmount)
  const orderNumber = order.id.slice(0, 8).toUpperCase()
  const orderLink = `${process.env.NEXTAUTH_URL}/admin/orders/${order.id}`

  // ── Save delivery address, shipping and tax ────────────────
  // Done separately from the insert above so that a problem here
  // can never stop a paid order from being recorded.
  // Older Stripe API versions put the address in session.shipping_details.
  const shipping =
    session.collected_information?.shipping_details ??
    (session as unknown as {
      shipping_details?: Stripe.Checkout.Session.CollectedInformation.ShippingDetails | null
    }).shipping_details

  const { error: shippingError } = await supabaseAdmin
    .from("orders")
    .update({
      shipping_name:    shipping?.name ?? null,
      shipping_address: shipping?.address ?? null,
      shipping_amount:  (session.total_details?.amount_shipping ?? 0) / 100,
      tax_amount:       (session.total_details?.amount_tax ?? 0) / 100,
    })
    .eq("id", order.id)

  if (shippingError || !shipping?.address) {
    console.error(
      `⚠️ SHIPPING ALERT: Order ${order.id} — address not saved, look it up in Stripe (${session.id}):`,
      shippingError?.message ?? "no address in Stripe session"
    )
    emailOwner({
      subject: `Problem: no delivery address for order #${orderNumber}`,
      onceKey: `no-address-${order.id}`,
      lines: [
        "This order is paid, but its delivery address could not be saved.",
        "",
        "What to do: find the payment in Stripe and copy the address from there",
        "before you ship.",
        `Stripe session: ${session.id}`,
        `Order: ${orderLink}`,
      ],
    })
  }

  // ── 2. Create order items ──────────────────────────────────
  // All lines are saved together or not at all
  if (!order.hasItems) {
    const { error: itemsError } = await supabaseAdmin.from("order_items").upsert(
      paidItems.map((item) => ({
        id:         orderItemId(order.id, item.product_id),
        order_id:   order.id,
        product_id: item.product_id,
        quantity:   item.quantity,
        unit_price: item.price,
      })),
      { onConflict: "id", ignoreDuplicates: true }
    )

    if (itemsError) {
      // Throwing makes Stripe send the payment again, and that run adds the items
      console.error(
        `⚠️ ORDER ALERT: Order ${order.id} is paid but its items are not saved yet (${session.id}):`,
        itemsError.message
      )
      throw new Error("Failed to save order items")
    }
  }

  const itemList = paidItems.map((i) => `- ${i.quantity} x ${i.name} ($${i.price.toFixed(2)} each)`)
  const emailStockProblem = () =>
    emailOwner({
      subject: `Problem: stock not lowered for order #${orderNumber}`,
      onceKey: `stock-${order.id}`,
      lines: [
        "This order is paid, but the stock was not lowered. The shop may show more",
        "items than you have.",
        "",
        "What to do: lower the stock by hand for these products:",
        ...itemList,
        "",
        `${process.env.NEXTAUTH_URL}/admin/products`,
      ],
    })
  const emailNewOrder = () =>
    emailOwner({
      subject: `New order #${orderNumber}: $${totalAmount.toFixed(2)}`,
      onceKey: `new-order-${order.id}`,
      lines: [
        "You have a new paid order.",
        "",
        ...itemList,
        "",
        `Total paid: $${totalAmount.toFixed(2)} (with shipping and tax)`,
        `Customer: ${session.customer_details?.email ?? "see the order"}`,
        shipping?.address
          ? `Ship to: ${shipping.name}, ${shipping.address.city}, ${shipping.address.state}`
          : null,
        "",
        `Full address and details: ${orderLink}`,
      ],
    })

  // ── 3. Confirm reservation + decrement stock atomically ────
  // Only the run that changes the hold to "confirmed" may go on, so a repeat
  // never takes the stock twice or empties a cart the shopper has refilled.
  // The hold still has its temporary id if checkout could not rename it.
  const holdIds = [session.id, temp_reservation_id].filter((id): id is string => !!id)
  const { data: confirmed, error: confirmError } = await supabaseAdmin
    .from("stock_reservations")
    .update({ status: "confirmed" })
    .in("stripe_session_id", holdIds)
    .neq("status", "confirmed")
    .select("id")

  if (confirmError) throw confirmError

  if (confirmed.length === 0) {
    const { count, error } = await supabaseAdmin
      .from("stock_reservations")
      .select("id", { count: "exact", head: true })
      .in("stripe_session_id", holdIds)
    if (error) throw error
    if (!count) {
      console.error(`⚠️ STOCK ALERT: Order ${order.id} — no reservation found, lower its stock by hand`)
      emailStockProblem()
      emailNewOrder()
    }
    return
  }

  // Now actually decrement the real stock
  const { error: stockError } = await supabaseAdmin.rpc(
    "decrement_stock_atomic",
    {
      items: paidItems.map((i) => ({
        product_id: i.product_id,
        quantity:   i.quantity,
      })),
    }
  )

  if (stockError) {
    // Payment taken, reservation confirmed, but real stock decrement failed.
    // The reservation system prevented overselling at checkout time,
    // so this is likely a DB error, not an oversell.
    // Log for manual review.
    console.error(
      `⚠️ STOCK ALERT: Order ${order.id} — stock decrement failed:`,
      stockError.message
    )
    emailStockProblem()
  }

  // The shop pages should show the new stock right away
  refreshCatalog()

  // ── 4. Clear cart ──────────────────────────────────────────
  await supabaseAdmin
    .from("cart_items")
    .delete()
    .eq("user_id", user_id)

  emailNewOrder()
  console.log(`✅ Order ${order.id} created for user ${user_id}`)
}


// ── Payment expired / cancelled ────────────────────────────────
// User left the Stripe page without paying — release the reservation
// so other users can buy those items
async function handleCheckoutExpired(session: Stripe.Checkout.Session) {
  const { error } = await supabaseAdmin
    .from("stock_reservations")
    .update({ status: "released" })
    .eq("stripe_session_id", session.id)
    .eq("status", "pending") // only release if still pending

  if (error) {
    console.error("Failed to release reservation:", error.message)
  } else {
    console.log(`🔓 Reservation released for expired session ${session.id}`)
  }
}