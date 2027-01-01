import type { Metadata } from "next"
import Link from "next/link"
import PolicyPage from "@/components/PolicyPage"
import { SHIPPING_FLAT_RATE, SHIPPING_MIN_DAYS, SHIPPING_MAX_DAYS } from "@/lib/shipping"

export const metadata: Metadata = {
  title: "Shipping Policy | Camer-Market",
  description: "Where we ship, what it costs and how long delivery takes.",
}

// The price and delivery times come from lib/shipping.ts, so this page always
// matches what checkout charges
export default function ShippingPolicyPage() {
  const rate = `$${SHIPPING_FLAT_RATE.toFixed(2)}`
  return (
    <PolicyPage
      title="Shipping Policy"
      updated="January 1, 2027"
      intro={`We ship within the United States for a flat ${rate} per order, no matter how many items you buy.`}
    >
      <h2>Where we ship</h2>
      <p>We only deliver to addresses in the United States. We do not ship to other countries at this time.</p>

      <h2>Cost</h2>
      <p>
        Shipping is {rate} per order. Sales tax depends on your delivery address. You will see
        the full total, with shipping and tax, before you pay.
      </p>

      <h2>Processing and delivery times</h2>
      <ul>
        <li>We prepare and ship orders within 1 to 2 business days after payment.</li>
        <li>Delivery is estimated at {SHIPPING_MIN_DAYS} to {SHIPPING_MAX_DAYS} business days.</li>
        <li>Business days are Monday to Friday, except US federal holidays.</li>
      </ul>
      <p>
        These times are estimates. Bad weather, carrier delays and busy holiday periods can make a
        delivery take longer.
      </p>

      <h2>Following your order</h2>
      <p>
        Sign in and open <Link href="/orders">My Orders</Link> to see the status of your order.
      </p>

      <h2>Your delivery address</h2>
      <p>
        Please check your address carefully at checkout. If you made a mistake, contact us right away
        and we will try to correct it before the order ships. We cannot change the address once the
        package is with the carrier. If a package comes back to us because the address was wrong or
        incomplete, we may ask you to pay shipping again to resend it.
      </p>

      <h2>Late, lost or damaged packages</h2>
      <ul>
        <li>
          If your order has not arrived after {SHIPPING_MAX_DAYS} business days, contact us and we will
          look into it with the carrier.
        </li>
        <li>If the carrier confirms your package is lost, we will send a replacement or refund you.</li>
        <li>
          If something arrives damaged, or an item is wrong or missing, tell us within 7 days of delivery
          and keep the packaging and a few photos. We will replace the item or refund it.
        </li>
      </ul>

      <h2>Returns</h2>
      <p>
        Our return rules are in the <Link href="/terms#returns">Terms of Service</Link>.
      </p>
    </PolicyPage>
  )
}
