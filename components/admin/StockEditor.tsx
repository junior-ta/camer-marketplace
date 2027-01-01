"use client"

import { useState } from "react"
import { toast } from "sonner"

// Adds or removes units instead of typing a new total, so a sale that
// happens while you are editing is never overwritten.
export default function StockEditor({
  productId, name, stock, onChange,
}: {
  productId: string
  name: string
  stock: number
  onChange: (stock: number) => void
}) {
  const [amount, setAmount] = useState("")
  const [saving, setSaving] = useState(false)
  const units = /^\d+$/.test(amount) ? Number(amount) : 0

  async function change(by: number) {
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/products/${productId}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ change: by }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Failed to change stock", { duration: 3000 })
        return
      }
      onChange(data.stock_qty)
      setAmount("")
      toast.success(`${name}: ${data.stock_qty} in stock`)
    } catch {
      toast.error("Something went wrong", { duration: 2500 })
    } finally {
      setSaving(false)
    }
  }

  const button: React.CSSProperties = {
    padding: "9px 14px", borderRadius: 9999, border: "none",
    fontSize: 13, fontWeight: 700, fontFamily: "inherit",
    cursor: units && !saving ? "pointer" : "not-allowed",
    opacity: units && !saving ? 1 : 0.5,
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <span style={{
        fontSize: 13, fontWeight: 700, minWidth: 84,
        color: stock === 0 ? "#ba1a1a" : stock <= 10 ? "#92600a" : "#1a1c1c",
      }}>
        {stock === 0 ? "Sold out" : `${stock} in stock`}
      </span>
      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        inputMode="numeric"
        placeholder="Units"
        aria-label={`Units to add or remove for ${name}`}
        style={{
          width: 72, padding: "9px 12px", borderRadius: 10,
          border: "1px solid #c9d1cb", fontSize: 14, fontFamily: "inherit",
        }}
      />
      <button type="button" disabled={!units || saving} onClick={() => change(units)}
        style={{ ...button, backgroundColor: "#006b35", color: "#fff" }}>
        Add
      </button>
      <button type="button" disabled={!units || saving} onClick={() => change(-units)}
        style={{ ...button, backgroundColor: "#f0f2f0", color: "#1a1c1c" }}>
        Remove
      </button>
    </div>
  )
}
