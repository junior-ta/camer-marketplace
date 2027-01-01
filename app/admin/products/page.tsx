"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import AdminTabs from "@/components/admin/AdminTabs"
import StockEditor from "@/components/admin/StockEditor"
import { useAdminData } from "@/components/admin/useAdminData"
import { Skeleton } from "@/components/Skeleton"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productInput"

interface AdminProduct {
  id: string
  name: string
  price: number
  stock_qty: number
  images: string[] | null
  is_active: boolean
  categories: { name: string } | null
}

const LOW_STOCK = 10

const FILTERS: { key: string; label: string; test: (p: AdminProduct) => boolean }[] = [
  { key: "all",    label: "All",         test: () => true },
  { key: "low",    label: "Low stock",   test: (p) => p.stock_qty <= LOW_STOCK },
  { key: "hidden", label: "Hidden",      test: (p) => !p.is_active },
  { key: "photo",  label: "Needs photo", test: (p) => !p.images?.[0]?.startsWith(PRODUCT_IMAGE_PREFIX) },
]

export default function AdminProductsPage() {
  const { data: products, setData: setProducts, error } = useAdminData<AdminProduct[]>("/api/admin/products")
  const [filter, setFilter] = useState("all")
  const [search, setSearch] = useState("")

  const test = FILTERS.find((f) => f.key === filter)!.test
  const shown = (products ?? []).filter(
    (p) => test(p) && p.name.toLowerCase().includes(search.trim().toLowerCase())
  )

  return (
    <div style={{
      backgroundColor: "#f9f9f9", minHeight: "100vh",
      fontFamily: "Inter, sans-serif", padding: "40px max(16px, 4vw) 80px",
    }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <AdminTabs active="products" />

        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          flexWrap: "wrap", gap: 16, marginBottom: 24,
        }}>
          <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: "-0.04em", color: "#1a3d2b" }}>
            Products
          </h1>
          <Link href="/admin/products/new" style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            padding: "14px 26px", borderRadius: 9999, textDecoration: "none",
            background: "linear-gradient(135deg, #006b35, #008744)",
            color: "#fff", fontSize: 14, fontWeight: 800,
          }}>
            <Plus size={18} /> Add product
          </Link>
        </div>

        {/* ── Search and filters ── */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
          <input
            type="search" placeholder="Search products" aria-label="Search products"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{
              flex: "1 1 220px", padding: "11px 16px", borderRadius: 9999,
              border: "1px solid #c9d1cb", fontSize: 14, fontFamily: "inherit", backgroundColor: "#fff",
            }}
          />
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} style={{
              padding: "11px 16px", borderRadius: 9999, cursor: "pointer",
              border: "1px solid", borderColor: filter === f.key ? "#006b35" : "#dfe5e0",
              backgroundColor: filter === f.key ? "#e8f5ee" : "#fff",
              color: filter === f.key ? "#006b35" : "#4b5563",
              fontSize: 13, fontWeight: 700, fontFamily: "inherit",
            }}>
              {f.label}{products && ` (${products.filter(f.test).length})`}
            </button>
          ))}
        </div>

        {error && <p role="alert" style={{ color: "#ba1a1a", fontWeight: 700 }}>{error}</p>}
        {!products && !error && [1, 2, 3, 4].map((i) => (
          <Skeleton key={i} height={88} borderRadius={16} style={{ marginBottom: 12 }} />
        ))}
        {products && shown.length === 0 && (
          <p style={{ textAlign: "center", padding: "60px 0", color: "#6b7280" }}>
            {products.length === 0 ? "No products yet. Add your first one." : "No products match."}
          </p>
        )}

        {/* ── List ── */}
        <div style={{ display: "grid", gap: 12 }}>
          {shown.map((p) => (
            <div key={p.id} style={{
              backgroundColor: "#fff", borderRadius: 16, padding: "14px 20px",
              border: "1px solid #f0f0f0", boxShadow: "0 2px 8px rgba(0,33,12,0.04)",
              display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center",
            }}>
              <div style={{ display: "flex", gap: 16, alignItems: "center", flex: "1 1 300px", minWidth: 0 }}>
                <div style={{
                  width: 60, height: 60, borderRadius: 12, overflow: "hidden",
                  backgroundColor: "#f3f3f4", flexShrink: 0,
                }}>
                  {p.images?.[0] && (
                    <img src={p.images[0]} alt="" loading="lazy"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <Link href={`/admin/products/${p.id}`} style={{
                    fontSize: 14, fontWeight: 700, color: "#006b35",
                    textDecoration: "underline", textUnderlineOffset: 3,
                  }}>
                    {p.name}
                  </Link>
                  <p style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>
                    ${p.price.toFixed(2)} · {p.categories?.name ?? "No category"}
                    {!p.is_active && (
                      <strong style={{ color: "#92600a" }}> · Hidden</strong>
                    )}
                  </p>
                </div>
              </div>
              <StockEditor
                productId={p.id} name={p.name} stock={p.stock_qty}
                onChange={(stock_qty) =>
                  setProducts((prev) => prev && prev.map((x) => (x.id === p.id ? { ...x, stock_qty } : x)))
                }
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
