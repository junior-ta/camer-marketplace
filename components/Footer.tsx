"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { Category } from "@/lib/catalog"

// Policy pages, also linked from the login and register pages
export const POLICY_LINKS = [
  { label: "Shipping Policy", href: "/shipping-policy" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
]

// Shown at the bottom of every shop page (from app/layout.tsx)
export default function Footer({ categories }: { categories: Category[] }) {
  const pathname = usePathname()
  // Login and register have their own small footer, and admin needs none
  if (["/admin", "/login", "/register"].some((p) => pathname.startsWith(p))) return null

  const columns = [
    {
      title: "Shop",
      links: [
        { label: "All Products", href: "/#shop" },
        ...categories.map((c) => ({ label: c.name, href: `/?category=${c.slug}#shop` })),
      ],
    },
    { title: "Policies", links: POLICY_LINKS },
    { title: "Support", links: [{ label: "Contact Us", href: "/contact" }] },
  ]

  return (
    <footer style={{ backgroundColor: "#123d28", color: "#fff7e9", padding: "64px 40px 32px" }}>
      <div className="footer-grid" style={{
        maxWidth: 1360, margin: "0 auto 48px",
        display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 48,
      }}>
        <div>
          <p className="display-font" style={{ fontSize: 24, marginBottom: 12 }}>Camer-Market</p>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: "rgba(255,247,233,0.75)", maxWidth: 280 }}>
            African food, beauty, fashion and home goods, delivered across the USA.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="eyebrow" style={{ color: "#f6a429", marginBottom: 18 }}>{col.title}</h2>
            <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="footer-link">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p style={{
        maxWidth: 1360, margin: "0 auto", paddingTop: 24, fontSize: 12,
        borderTop: "1px solid rgba(255,247,233,0.18)", color: "rgba(255,247,233,0.7)",
      }}>
        © 2027 Camer-Market. All rights reserved.
      </p>
    </footer>
  )
}
