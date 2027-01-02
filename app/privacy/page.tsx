import type { Metadata } from "next"
import PolicyPage from "@/components/PolicyPage"

export const metadata: Metadata = {
  title: "Privacy Policy | Camer-Market",
  description: "What information Camer-Market collects, why, and the choices you have.",
}

// Describes what the code really does. Update this page when adding things like
// analytics, ads, a newsletter or an email service.
export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      updated="January 1, 2027"
      intro="We collect only what we need to run the shop and deliver your orders. We do not sell your personal information."
    >
      <h2>Information we collect</h2>
      <ul>
        <li><strong>Account:</strong> your name, your email address and your password. We store the password only in scrambled (hashed) form and cannot read it.</li>
        <li><strong>Orders:</strong> the products you buy, the amount paid, your delivery name and address, and your order status.</li>
        <li><strong>Cart:</strong> the items you add to your cart while signed in.</li>
        <li><strong>Messages:</strong> your name, email address and message when you use the contact form.</li>
        <li><strong>Technical data:</strong> your IP address, which we use to block abuse such as repeated login attempts. Our hosting providers may also keep standard server logs.</li>
      </ul>

      <h2>Payments</h2>
      <p>
        Payments are handled by Stripe on its own secure page. We never see or store your full card
        number. Stripe uses your payment details, email and address to process the payment, calculate
        sales tax and prevent fraud, under{" "}
        <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">Stripe&apos;s privacy policy</a>.
      </p>

      <h2>How we use your information</h2>
      <ul>
        <li>To create your account and keep you signed in</li>
        <li>To process, deliver and support your orders</li>
        <li>To answer your messages</li>
        <li>To protect the site against fraud and abuse</li>
        <li>To meet tax, accounting and other legal duties</li>
      </ul>

      <h2>Who we share it with</h2>
      <p>We share information only with those who help us run the shop, and only what they need:</p>
      <ul>
        <li>Stripe, for payments and sales tax</li>
        <li>Supabase, which hosts our database and product photos</li>
        <li>Resend, which sends our emails: order details and contact messages to us, and password reset links to you</li>
        <li>The company that hosts this website</li>
        <li>Shipping carriers, who receive your name and delivery address</li>
        <li>Authorities, when the law requires it</li>
      </ul>

      <h2>Cookies</h2>
      <p>
        We use only the cookies needed to sign you in, keep you signed in and protect your account.
        We do not use advertising or tracking cookies. Stripe may set its own cookies on its payment page.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your account information while your account is open. We keep order records for as long as
        tax and accounting rules require, even if you close your account. We keep contact messages for as
        long as we need them to help you.
      </p>

      <h2>Your choices</h2>
      <p>
        You can ask us for a copy of your information, ask us to correct it, or ask us to delete your
        account. We may need to confirm who you are first, and we may have to keep some order records by
        law. Depending on your state, you may have other privacy rights, and we will not treat you
        differently for using them.
      </p>

      <h2>Security</h2>
      <p>
        We protect your information with encrypted connections, hashed passwords and limited access to our
        database. No website can promise perfect security, so please use a strong password that you do not
        use anywhere else.
      </p>

      <h2>Children</h2>
      <p>
        This shop is not meant for children under 13, and we do not knowingly collect their information.
        If you think a child has given us personal information, contact us and we will delete it.
      </p>

      <h2>Changes to this policy</h2>
      <p>If we change this policy, we will post the new version here and update the date at the top.</p>
    </PolicyPage>
  )
}
