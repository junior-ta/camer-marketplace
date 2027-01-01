import type { Metadata } from "next"
import Link from "next/link"
import PolicyPage from "@/components/PolicyPage"
import { PHOTO_CREDITS } from "@/lib/photoCredits"
import { RESERVATION_MINUTES } from "@/lib/reservation-config"

export const metadata: Metadata = {
  title: "Terms of Service | Camer-Market",
  description: "The rules for using Camer-Market and buying from us, including returns.",
}

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of Service"
      updated="January 1, 2027"
      intro="These terms apply when you use Camer-Market or buy from us. By creating an account or placing an order, you agree to them."
    >
      <h2>Who can buy</h2>
      <p>
        You must be at least 18 years old, or have permission from a parent or guardian, and have a
        delivery address in the United States.
      </p>

      <h2>Your account</h2>
      <p>
        You need an account to place an order. Please give correct information and keep your password
        private. You are responsible for what happens on your account, so contact us right away if you
        think someone else is using it.
      </p>

      <h2>Products</h2>
      <p>
        We try to show our products accurately, but colors can look different on your screen and
        manufacturers sometimes change their packaging. Brand names belong to their owners.
      </p>
      <p>
        <strong>Food and beauty products:</strong> always read the label before you use a product. If you
        have an allergy or a medical condition, contact us before you order and check with your doctor if
        you are unsure.
      </p>

      <h2>Prices and payment</h2>
      <ul>
        <li>Prices are in US dollars and do not include shipping or sales tax. Both are added before you pay.</li>
        <li>Payments are processed by Stripe.</li>
        <li>Prices can change, but a change never affects an order you have already paid for.</li>
        <li>If we find a clear mistake in a price, we may cancel the order and refund you in full.</li>
      </ul>

      <h2>Stock and order acceptance</h2>
      <p>
        When you start checkout, we hold your items for {RESERVATION_MINUTES} minutes. Adding an item to
        your cart does not reserve it. If we cannot supply something you paid for, we will tell you and
        refund it. We may refuse or cancel an order if we suspect fraud or resale abuse, and we will
        refund any payment.
      </p>

      <h2>Shipping</h2>
      <p>Costs and delivery times are in our <Link href="/shipping-policy">Shipping Policy</Link>.</p>

      <h2 id="returns">Returns and refunds</h2>
      <ul>
        <li>You can return unopened, unused items within 30 days of delivery.</li>
        <li>Contact us before you send anything back, so we can tell you where to send it.</li>
        <li>You pay for return shipping, unless the item was damaged, defective or wrong.</li>
        <li>
          For health and safety reasons, we cannot take back opened food, drinks, beauty products or
          wigs, unless they arrived damaged or defective.
        </li>
        <li>After we receive and check the item, we refund your original payment method. The original shipping fee is refunded only if the mistake was ours.</li>
      </ul>

      <h2>Cancelling an order</h2>
      <p>
        Contact us as soon as possible. We can cancel and refund an order that has not shipped. After it
        ships, the return rules above apply.
      </p>

      <h2>Using this website</h2>
      <p>
        Please do not misuse the site, for example by trying to break into it, overload it or copy its
        content without permission. We may close accounts that do.
      </p>

      <h2>Our responsibility</h2>
      <p>
        We provide the site as it is and cannot promise it will always be available or free of errors. As
        far as the law allows, we are not responsible for indirect losses, and our total responsibility for
        an order is limited to the amount you paid for it. Nothing in these terms removes rights that the
        law gives you as a consumer.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms follow the laws of the United States and of the state where Camer-Market is
        established.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms. The version on this page when you place an order is the one that
        applies to that order.
      </p>

      {/* These photo licenses require naming the author. Remove a line once its photo is replaced. */}
      <h2 id="photo-credits">Photo credits</h2>
      <p>Some photos on this site are shared by their authors under Creative Commons licenses. We cropped or resized them.</p>
      <ul>
        {PHOTO_CREDITS.map((c) => (
          <li key={c.page}>
            <a href={c.page} target="_blank" rel="noopener noreferrer">{c.subject}</a> by {c.author},{" "}
            <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer">{c.license}</a>
          </li>
        ))}
      </ul>
    </PolicyPage>
  )
}
