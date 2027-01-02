"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { useCart } from "@/components/CartContext"
import { ArrowIcon } from "@/components/Arrows"
import ProductImage from "@/components/ProductImage"
import { Skeleton } from "@/components/Skeleton"
import { toast } from "sonner"
import { ShieldCheck, Lock } from "lucide-react"
import Link from "next/link"
import { SHIPPING_FLAT_RATE } from "@/lib/shipping"
import { RESERVATION_MINUTES, type UnavailableItem } from "@/lib/reservation-config"

export default function CheckoutPage() {
  const { status } = useSession()
  const router = useRouter()
  const { items, subtotal, itemCount, ready, updateItem, removeItem, refreshCart, waitForSaves } = useCart()
  const [loading, setLoading] = useState(false)
  // Products that sold out (or ran low) since they were added to the cart
  const [unavailable, setUnavailable] = useState<UnavailableItem[]>([])
  const [fixingCart, setFixingCart] = useState(false)

  // Redirect to login if not authenticated
  useEffect(() => {
    // After a refresh it takes a moment to know who is signed in and to load
    // the cart, so only leave once we are sure
    if (status === "unauthenticated") {
      router.push("/login")
    } else if (ready && itemCount === 0) {
      router.push("/cart")
    }
  }, [status, ready, itemCount, router])

  if (status !== "authenticated" || itemCount === 0) {
    return (
      <div className="page-padding" style={{ backgroundColor: "#fffaf1", minHeight: "100vh", padding: "40px 40px 80px" }}>
        <div style={{ maxWidth: 960, margin: "0 auto" }}>
          <Skeleton width={220} height={36} style={{ marginBottom: 40 }} />
          <Skeleton height={320} borderRadius={20} />
        </div>
      </div>
    )
  }

  // Lowers each unavailable item to what is left, or removes it if none are.
  // Everything else in the cart stays as it is.
  async function handleFixCart() {
    setFixingCart(true)
    try {
      for (const missing of unavailable) {
        const cartItem = items.find((i) => i.products.id === missing.product_id)
        if (!cartItem) continue
        if (missing.available > 0) await updateItem(cartItem.id, missing.available)
        else await removeItem(cartItem.id)
      }
      setUnavailable([])
      toast.success("Cart updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update cart", { duration: 2500 })
      await refreshCart()
    } finally {
      setFixingCart(false)
    }
  }

  async function handleCheckout() {
    setLoading(true)
    setUnavailable([])
    // Checkout charges for the cart in the database, so the last quantity
    // change must be saved before we start
    try {
      await waitForSaves()
    } catch {
      toast.error("Your last cart change could not be saved. Please check your cart.", { duration: 2500 })
      setLoading(false)
      return
    }
    try {
      // Call our checkout API to create a Stripe session
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      })

      const data = await res.json()

      // Stock problem: show which products instead of a passing toast
      if (res.status === 409 && data.unavailable?.length > 0) {
        setUnavailable(data.unavailable)
        window.scrollTo({ top: 0, behavior: "smooth" })
        return
      }

      if (!res.ok) {
        toast.error(data.error ?? "Failed to start checkout", { duration: 2500 })
        return
      }

      // Redirect to Stripe hosted checkout page
      window.location.href = data.url
    } catch {
      toast.error("Something went wrong. Please try again.", { duration: 2500 })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      backgroundColor: "#fffaf1",
      minHeight: "100vh",
      fontFamily: "Inter, sans-serif",
      padding: "40px 40px 80px",
    }}>
      <div style={{ maxWidth: 960, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ marginBottom: 40 }}>
          <h1 style={{
            fontSize: 36, fontWeight: 900,
            letterSpacing: "-0.04em", color: "#123d28",
          }}>
            Checkout
          </h1>
          <p style={{ fontSize: 14, color: "#6b7280", marginTop: 4 }}>
            Review your order before paying
          </p>
        </div>

        {/* Items that can no longer be bought in the chosen quantity */}
        {unavailable.length > 0 && (
          <div role="alert" style={{
            backgroundColor: "#fff8e1", border: "1px solid #f0d58a",
            borderRadius: 16, padding: "20px 24px", marginBottom: 24,
          }}>
            <p style={{ fontSize: 15, fontWeight: 800, color: "#5c3d00", marginBottom: 10 }}>
              {unavailable.length === 1
                ? "One item in your cart is no longer available in the quantity you chose"
                : `${unavailable.length} items in your cart are no longer available in the quantity you chose`}
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px" }}>
              {unavailable.map((item) => (
                <li key={item.product_id} style={{ fontSize: 14, color: "#5c3d00", lineHeight: 1.6, marginBottom: 6 }}>
                  <strong>{item.name}</strong>: you asked for {item.requested},{" "}
                  {item.available > 0 ? `only ${item.available} left` : "none left"}.
                  {item.held > 0 && (
                    <> Another shopper is paying for {item.held}. If they don&apos;t finish,
                    {item.held === 1 ? " it" : " they"} may be available again within {RESERVATION_MINUTES} minutes.</>
                  )}
                </li>
              ))}
            </ul>
            {items.some((i) => !unavailable.some((u) => u.product_id === i.products.id)) && (
              <p style={{ fontSize: 13, color: "#5c3d00", marginBottom: 14 }}>
                Everything else in your cart is still available.
              </p>
            )}
            <button
              onClick={handleFixCart}
              disabled={fixingCart}
              style={{
                padding: "12px 22px", borderRadius: 9999, border: "none",
                backgroundColor: "#006b35", color: "#fff",
                fontSize: 13, fontWeight: 700, fontFamily: "inherit",
                cursor: fixingCart ? "not-allowed" : "pointer",
                opacity: fixingCart ? 0.6 : 1,
              }}
            >
              {fixingCart
                ? "Updating..."
                : unavailable.every((i) => i.available === 0)
                  ? "Remove from my cart"
                  : "Update my cart to what's left"}
            </button>
          </div>
        )}

        <div className="checkout-grid" 
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 380px",
          gap: 32, alignItems: "start",
        }}>

          {/* ── Order Items ── */}
          <div style={{
            backgroundColor: "#fff",
            borderRadius: 20,
            padding: "28px",
            boxShadow: "0 2px 12px rgba(0,33,12,0.05)",
            border: "1px solid #f0f0f0",
          }}>
            <h2 style={{
              fontSize: 16, fontWeight: 800,
              color: "#1a1c1c", marginBottom: 24,
              letterSpacing: "-0.02em",
            }}>
              Order Items ({itemCount})
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {items.map((item) => (
                <div key={item.id} style={{
                  display: "flex", gap: 16,
                  alignItems: "center",
                  paddingBottom: 20,
                  borderBottom: "1px solid #fffaf1",
                }}>
                  {/* Product image */}
                  <div style={{
                    width: 72, height: 72,
                    borderRadius: 12, overflow: "hidden",
                    backgroundColor: "#f3f3f4", flexShrink: 0,
                  }}>
                    <ProductImage src={item.products.images?.[0]} alt={item.products.name} sizes="72px" />
                  </div>

                  {/* Product info */}
                  <div style={{ flexGrow: 1 }}>
                    <p style={{
                      fontSize: 14, fontWeight: 700,
                      color: "#1a1c1c", marginBottom: 4,
                    }}>
                      {item.products.name}
                    </p>
                    <p style={{ fontSize: 13, color: "#6b7280" }}>
                      Qty: {item.quantity} × ${item.products.price.toFixed(2)}
                    </p>
                  </div>

                  {/* Line total */}
                  <p style={{
                    fontSize: 15, fontWeight: 900,
                    color: "#006b35", flexShrink: 0,
                  }}>
                    ${(item.products.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>

            {/* Back to cart */}
            <Link href="/cart" style={{
              display: "inline-flex", alignItems: "center",
              gap: 6, fontSize: 13, fontWeight: 600,
              color: "#006b35", textDecoration: "none", marginTop: 8,
            }}>
              <ArrowIcon direction="left" size={18} /> Edit Cart
            </Link>
          </div>

          {/* ── Payment Summary ── */}
          <div style={{
            backgroundColor: "#fff",
            borderRadius: 20, padding: "28px",
            boxShadow: "0 2px 12px rgba(0,33,12,0.05)",
            border: "1px solid #f0f0f0",
            position: "sticky", top: 144,
          }}>
            <h2 style={{
              fontSize: 16, fontWeight: 800,
              color: "#1a1c1c", marginBottom: 24,
              letterSpacing: "-0.02em",
            }}>
              Payment Summary
            </h2>

            {/* Totals */}
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 13, color: "#6b7280" }}>Subtotal</span>
                <span style={{ fontSize: 13, fontWeight: 600 }}>${subtotal.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 13, color: "#6b7280" }}>Shipping (flat rate)</span>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  ${SHIPPING_FLAT_RATE.toFixed(2)}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 13, color: "#6b7280" }}>Tax</span>
                <span style={{ fontSize: 13, color: "#006b35", fontWeight: 600 }}>
                  Added at payment
                </span>
              </div>
            </div>

            {/* Total */}
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center",
              borderTop: "2px solid #1a1c1c",
              paddingTop: 20, marginBottom: 28,
            }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: "#1a1c1c" }}>
                Total before tax
              </span>
              <span style={{
                fontSize: 24, fontWeight: 900,
                color: "#006b35", letterSpacing: "-0.03em",
              }}>
                ${(subtotal + SHIPPING_FLAT_RATE).toFixed(2)}
              </span>
            </div>

            {/* Pay button */}
            <button
              onClick={handleCheckout}
              disabled={loading}
              style={{
                width: "100%",
                padding: "16px",
                borderRadius: 9999,
                border: "none",
                background: loading
                  ? "#e8e8e8"
                  : "#123d28",
                color: loading ? "#9ca3af" : "#fff",
                fontWeight: 800, fontSize: 15,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                boxShadow: loading ? "none" : "0 4px 20px rgba(0,107,53,0.3)",
                transition: "transform 0.2s",
                fontFamily: "Inter, sans-serif",
                opacity: loading ? 0.7 : 1,
              }}
              onMouseEnter={(e) => {
                if (!loading) e.currentTarget.style.transform = "scale(1.02)"
              }}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              {loading ? "Preparing checkout..." : "Pay with Stripe"}
              {!loading && <ArrowIcon direction="right" />}
            </button>

            {/* Security badges */}
            <div style={{
              marginTop: 20, display: "flex",
              flexDirection: "column", gap: 10,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11, color: "#006b35" }}>
                  We hold your items for {RESERVATION_MINUTES} minutes once you go to payment.
                  You will come back to this website afterwards.
                </span>
              </div>
              <p></p>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Lock size={14} color="#006b35" />
                <span style={{ fontSize: 11, color: "#6b7280" }}>
                  256-bit SSL encrypted payment
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ShieldCheck size={14} color="#006b35" />
                <span style={{ fontSize: 11, color: "#6b7280" }}>
                  Powered by Stripe — we never store card details
                </span>
              </div>
            </div>

            {/* Test card hint for development */}
            <div style={{
              marginTop: 20, padding: "12px 16px",
              backgroundColor: "#f0f9f4", borderRadius: 10,
              border: "1px solid #c8e6d4",
            }}>
              <p style={{ fontSize: 11, fontWeight: 700, color: "#006b35", marginBottom: 4 }}>
                🧪 Test Mode
              </p>
              <p style={{ fontSize: 11, color: "#3e4a3f", lineHeight: 1.5 }}>
                Use card: <strong>4242 4242 4242 4242</strong><br />
                Any future date · Any CVC · Any ZIP
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}