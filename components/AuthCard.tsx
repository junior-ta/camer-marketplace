import type { InputHTMLAttributes, ReactNode } from "react"

// The white box and its parts for the forgot and reset password pages
export default function AuthCard({ title, intro, children }: {
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <div style={{
      minHeight: "70vh", display: "flex", alignItems: "center", justifyContent: "center",
      padding: "48px 24px", backgroundColor: "#fffaf1", fontFamily: "Inter, sans-serif",
    }}>
      <div style={{
        width: "100%", maxWidth: 420, backgroundColor: "#fff", borderRadius: 20,
        padding: "36px 32px", boxShadow: "0 20px 40px rgba(0,33,12,0.08)",
      }}>
        <h1 className="display-font" style={{ fontSize: 26, color: "#123d28", marginBottom: 8 }}>{title}</h1>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: "#4b5563", marginBottom: 24 }}>{intro}</p>
        {children}
      </div>
    </div>
  )
}

export function AuthField({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#1a1c1c", marginBottom: 18 }}>
      {label}
      <input required {...input} style={{
        display: "block", width: "100%", marginTop: 6, padding: "12px 16px", borderRadius: 10,
        border: "1px solid #d9d2c3", backgroundColor: "#fff", fontSize: 15, fontFamily: "inherit",
      }} />
    </label>
  )
}

export function AuthError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" style={{
      padding: "12px 16px", borderRadius: 10, backgroundColor: "#fde8e8",
      color: "#ba1a1a", fontSize: 13, fontWeight: 500, marginBottom: 18,
    }}>
      {children}
    </p>
  )
}

export function AuthButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={busy} style={{
      width: "100%", padding: 14, borderRadius: 9999, border: "none", backgroundColor: "#123d28",
      color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "inherit",
      cursor: busy ? "wait" : "pointer", opacity: busy ? 0.7 : 1,
    }}>
      {children}
    </button>
  )
}
