// ── Shipping settings ──────────────────────────────────────────
// Single source of truth for the flat shipping rate.
// Used by the Stripe checkout API and by every page that shows shipping,
// so the price customers see always matches the price they are charged.
// This file holds no secrets, so it is safe to import in client components.

// Flat rate per order, in cents (699 = $6.99)
export const SHIPPING_FLAT_RATE_CENTS = 699

// Same rate in dollars, for display
export const SHIPPING_FLAT_RATE = SHIPPING_FLAT_RATE_CENTS / 100

// Name and delivery estimate (business days) shown to customers
export const SHIPPING_LABEL = "Standard Shipping"
export const SHIPPING_MIN_DAYS = 5
export const SHIPPING_MAX_DAYS = 14

// Shape of orders.shipping_address (same fields as a Stripe address)
export interface ShippingAddress {
  line1: string | null
  line2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
}

// Turns a saved address into display lines, skipping empty parts
export function formatAddress(a: ShippingAddress): string[] {
  const region = [a.state, a.postal_code].filter(Boolean).join(" ")
  const cityLine = [a.city, region].filter(Boolean).join(", ")
  return [a.line1, a.line2, cityLine, a.country].filter(
    (line): line is string => Boolean(line)
  )
}
