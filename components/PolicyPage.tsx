import Link from "next/link"
import type { ReactNode } from "react"

// Shared look for the shipping, privacy and terms pages
export default function PolicyPage({ title, intro, updated, children }: {
  title: string
  intro: string
  updated: string
  children: ReactNode
}) {
  return (
    <div style={{ backgroundColor: "#fffaf1", padding: "56px max(16px, 4vw) 96px" }}>
      <article className="policy" style={{ maxWidth: 720, margin: "0 auto" }}>
        <h1 className="display-font" style={{ fontSize: "clamp(32px, 5vw, 46px)", lineHeight: 1.15, color: "#123d28" }}>
          {title}
        </h1>
        <p style={{ fontSize: 13, color: "#6b5d55", marginTop: 12 }}>Last updated: {updated}</p>
        <p style={{ fontSize: 17, marginTop: 24 }}>{intro}</p>
        {children}
        <h2>Questions?</h2>
        <p>
          Send us a message on the <Link href="/contact">contact page</Link> and we will get back to you.
        </p>
      </article>
    </div>
  )
}
