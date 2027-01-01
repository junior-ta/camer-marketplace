"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { Skeleton } from "@/components/Skeleton"
import { STATUS_CONFIG } from "@/components/orderStatusConfig"
import { STATUS_TRANSITIONS } from "@/lib/orderStatus"
import { formatAddress, type ShippingAddress } from "@/lib/shipping"

// ── Types ──────────────────────────────────────────────────────
interface AdminOrder {
  id: string
  status: string
  total_amount: number
  stripe_session_id: string
  created_at: string
  updated_at: string
  shipping_name: string | null
  shipping_address: ShippingAddress | null
  shipping_amount: number | null
  tax_amount: number | null
  users: { id: string; name: string; email: string; created_at: string } | null
  order_items: {
    id: string
    quantity: number
    unit_price: number
    products: { id: string; name: string; images: string[] } | null
  }[]
  // Live details from Stripe; null if Stripe could not be reached
  payment: {
    status: string
    email: string | null
    phone: string | null
    card: string | null
    receipt_url: string | null
    dashboard_url: string | null
  } | null
}

const cardStyle: React.CSSProperties = {
  backgroundColor: "#fff", borderRadius: 20,
  padding: 28, border: "1px solid #f0f0f0",
  boxShadow: "0 2px 8px rgba(0,33,12,0.05)",
}

const linkStyle: React.CSSProperties = {
  color: "#006b35", fontWeight: 600, overflowWrap: "anywhere",
}

const money = (n: number) => `$${n.toFixed(2)}`
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })

// ── Small layout helpers ───────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={cardStyle}>
      <h2 style={{
        fontSize: 16, fontWeight: 800, color: "#1a1c1c",
        letterSpacing: "-0.02em", marginBottom: 20,
      }}>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <p style={{ fontSize: 12, color: "#6b7280", marginBottom: 2 }}>{label}</p>
      <div style={{ fontSize: 14, color: "#1a1c1c", lineHeight: 1.6 }}>{children}</div>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────
export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  // "status" lets us wait for the session to load instead of redirecting early
  const { status: authStatus } = useSession()
  const [order, setOrder] = useState<AdminOrder | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    if (authStatus === "loading") return
    if (authStatus === "unauthenticated") {
      router.push("/login")
      return
    }

    fetch(`/api/admin/orders/${id}`)
      .then(async (res) => {
        if (res.status === 403) {
          router.push("/") // not an admin
          return
        }
        const data = await res.json()
        if (!res.ok) setError(data.error ?? "Failed to load order")
        else setOrder(data)
      })
      .catch(() => setError("Failed to load order"))
  }, [authStatus, id, router])

  async function handleStatusUpdate(newStatus: string) {
    // Cancelling is final, so make sure it is not a misclick
    if (
      newStatus === "cancelled" &&
      !window.confirm(
        "Cancel this order? This cannot be undone. It does not refund the customer or put the items back in stock."
      )
    ) return

    setUpdating(true)
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update order", { duration: 2500 })
        return
      }
      setOrder((prev) => prev && { ...prev, status: newStatus })
      toast.success(`Order marked as ${newStatus}`)
    } catch {
      toast.error("Something went wrong", { duration: 2500 })
    } finally {
      setUpdating(false)
    }
  }

  const pageStyle: React.CSSProperties = {
    backgroundColor: "#f9f9f9", minHeight: "100vh",
    fontFamily: "Inter, sans-serif", padding: "40px max(16px, 4vw) 80px",
  }

  const backLink = (
    <Link href="/admin/orders" style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      fontSize: 13, fontWeight: 600, color: "#006b35",
      textDecoration: "none", marginBottom: 28,
    }}>
      <ArrowLeft size={16} />
      Back to all orders
    </Link>
  )

  if (error) {
    return (
      <div style={pageStyle}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          {backLink}
          <p style={{ fontSize: 16, fontWeight: 700, color: "#ba1a1a" }}>{error}</p>
        </div>
      </div>
    )
  }

  if (!order) {
    return (
      <div style={pageStyle}>
        <div style={{ maxWidth: 1000, margin: "0 auto" }}>
          <Skeleton width={140} height={14} style={{ marginBottom: 28 }} />
          <Skeleton width={280} height={32} style={{ marginBottom: 32 }} />
          <Skeleton height={320} borderRadius={20} style={{ marginBottom: 24 }} />
          <Skeleton height={200} borderRadius={20} />
        </div>
      </div>
    )
  }

  const config = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending
  const nextStatuses = STATUS_TRANSITIONS[order.status] ?? []
  const subtotal = order.order_items.reduce(
    (sum, item) => sum + item.unit_price * item.quantity, 0
  )
  const orderNumber = order.id.slice(0, 8).toUpperCase()
  const accountEmail = order.users?.email
  const paymentEmail = order.payment?.email
  const emailLink = (email: string) => (
    <a
      href={`mailto:${email}?subject=${encodeURIComponent(`Your Camer-Market order #${orderNumber}`)}`}
      style={linkStyle}
    >
      {email}
    </a>
  )

  // Older orders have no separate shipping and tax, so show them combined
  const costRows =
    order.shipping_amount != null && order.tax_amount != null
      ? [
          { label: "Subtotal", amount: subtotal },
          { label: "Shipping", amount: order.shipping_amount },
          { label: "Sales tax", amount: order.tax_amount },
        ]
      : [
          { label: "Subtotal", amount: subtotal },
          { label: "Shipping & tax", amount: order.total_amount - subtotal },
        ]

  return (
    <div style={pageStyle}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        {backLink}

        {/* ── Header: number, status, actions ── */}
        <div style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "flex-start", flexWrap: "wrap", gap: 16, marginBottom: 32,
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <h1 style={{
                fontSize: 32, fontWeight: 900,
                letterSpacing: "-0.04em", color: "#1a3d2b",
              }}>
                Order #{orderNumber}
              </h1>
              <span style={{
                padding: "4px 12px", borderRadius: 9999,
                fontSize: 12, fontWeight: 700,
                backgroundColor: config.bg, color: config.color,
              }}>
                {config.label}
              </span>
            </div>
            <p style={{ fontSize: 13, color: "#6b7280", marginTop: 6 }}>
              Placed {dateTime(order.created_at)}
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            {nextStatuses.map((next) => {
              const isCancel = next === "cancelled"
              return (
                <button
                  key={next}
                  onClick={() => handleStatusUpdate(next)}
                  disabled={updating}
                  style={{
                    padding: "12px 22px", borderRadius: 9999, border: "none",
                    backgroundColor: isCancel ? "#fde8e8" : "#006b35",
                    color: isCancel ? "#ba1a1a" : "#fff",
                    fontSize: 13, fontWeight: 700, fontFamily: "inherit",
                    cursor: updating ? "not-allowed" : "pointer",
                    opacity: updating ? 0.6 : 1,
                  }}
                >
                  {isCancel ? "Cancel order" : `Mark as ${next}`}
                </button>
              )
            })}
          </div>
        </div>

        {/* ── Receipt ── */}
        <div style={{ marginBottom: 24 }}>
          <Section title="Receipt">
            {order.order_items.length === 0 && (
              <p style={{ fontSize: 14, color: "#ba1a1a", marginBottom: 16 }}>
                No items were saved for this order. Check the payment in Stripe.
              </p>
            )}
            {order.order_items.map((item) => (
              <div key={item.id} style={{
                display: "flex", gap: 16, alignItems: "center",
                paddingBottom: 16, marginBottom: 16, borderBottom: "1px solid #f0f0f0",
              }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 12, overflow: "hidden",
                  backgroundColor: "#f3f3f4", flexShrink: 0,
                }}>
                  {item.products?.images?.[0] && (
                    <img
                      src={item.products.images[0]}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  )}
                </div>
                <div style={{ flexGrow: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 14, fontWeight: 700, color: "#1a1c1c" }}>
                    {item.products?.name ?? "Deleted product"}
                  </p>
                  <p style={{ fontSize: 13, color: "#6b7280" }}>
                    {money(item.unit_price)} × {item.quantity}
                  </p>
                </div>
                <p style={{ fontSize: 14, fontWeight: 800, color: "#1a1c1c" }}>
                  {money(item.unit_price * item.quantity)}
                </p>
              </div>
            ))}

            {costRows.map((row) => (
              <div key={row.label} style={{
                display: "flex", justifyContent: "space-between",
                fontSize: 14, marginBottom: 10,
              }}>
                <span style={{ color: "#6b7280" }}>{row.label}</span>
                <span style={{ fontWeight: 600 }}>{money(row.amount)}</span>
              </div>
            ))}
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              borderTop: "2px solid #1a1c1c", paddingTop: 14, marginTop: 14,
            }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>Total paid</span>
              <span style={{ fontSize: 22, fontWeight: 900, color: "#006b35" }}>
                {money(order.total_amount)}
              </span>
            </div>
          </Section>
        </div>

        {/* ── Buyer, delivery, payment ── */}
        <div style={{
          display: "grid", gap: 24,
          gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))",
        }}>
          <Section title="Buyer">
            <Field label="Name">{order.users?.name ?? "Unknown"}</Field>
            <Field label="Email">
              {accountEmail ? emailLink(accountEmail) : "Not available"}
            </Field>
            {/* Only shown when the buyer typed a different one at payment */}
            {paymentEmail && paymentEmail.toLowerCase() !== accountEmail?.toLowerCase() && (
              <Field label="Email used at payment">{emailLink(paymentEmail)}</Field>
            )}
            {order.payment?.phone && (
              <Field label="Phone">
                <a href={`tel:${order.payment.phone}`} style={linkStyle}>{order.payment.phone}</a>
              </Field>
            )}
            {order.users && (
              <Field label="Customer since">
                {new Date(order.users.created_at).toLocaleDateString("en-US", { dateStyle: "long" })}
              </Field>
            )}
          </Section>

          <Section title="Ship to">
            {order.shipping_address ? (
              <address style={{ fontStyle: "normal", fontSize: 14, lineHeight: 1.7 }}>
                {order.shipping_name && (
                  <p style={{ fontWeight: 700 }}>{order.shipping_name}</p>
                )}
                {formatAddress(order.shipping_address).map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </address>
            ) : (
              <p style={{ fontSize: 14, color: "#92600a" }}>
                No address was saved for this order. Email the buyer to ask for it.
              </p>
            )}
          </Section>

          <Section title="Payment">
            {order.payment ? (
              <>
                <Field label="Payment status">
                  {order.payment.status === "paid" ? "Paid" : order.payment.status}
                </Field>
                {order.payment.card && <Field label="Card">{order.payment.card}</Field>}
                {[
                  { url: order.payment.dashboard_url, label: "Open in Stripe (refunds)" },
                  { url: order.payment.receipt_url, label: "Customer's card receipt" },
                ].map((link) => link.url && (
                  <p key={link.label} style={{ marginBottom: 10 }}>
                    <a
                      href={link.url} target="_blank" rel="noopener noreferrer"
                      style={{ ...linkStyle, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      {link.label} <ExternalLink size={14} />
                    </a>
                  </p>
                ))}
              </>
            ) : (
              <p style={{ fontSize: 14, color: "#92600a", marginBottom: 14 }}>
                Payment details could not be loaded from Stripe.
              </p>
            )}
            <Field label="Stripe reference">
              <span style={{ fontFamily: "monospace", fontSize: 12, overflowWrap: "anywhere" }}>
                {order.stripe_session_id}
              </span>
            </Field>
          </Section>
        </div>
      </div>
    </div>
  )
}
