"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowIcon } from "@/components/Arrows"
import { ImagePlus } from "lucide-react"
import { MAX_PRODUCT_IMAGES, slugify } from "@/lib/productInput"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productImages"
import { resizeImage } from "@/lib/resizeImage"
import StockEditor from "@/components/admin/StockEditor"

export interface ProductRecord {
  id: string
  name: string
  slug: string
  description: string | null
  price: number
  stock_qty: number
  category_id: string | null
  images: string[] | null
  is_active: boolean
}

const label: React.CSSProperties = {
  display: "block", fontSize: 13, fontWeight: 700, color: "#1a1c1c", marginBottom: 6,
}
const hint: React.CSSProperties = { fontSize: 12, color: "#6b7280", marginTop: 6 }
const input: React.CSSProperties = {
  width: "100%", padding: "12px 14px", borderRadius: 12,
  border: "1px solid #c9d1cb", fontSize: 15, fontFamily: "inherit",
  backgroundColor: "#fff", color: "#1a1c1c",
}
const card: React.CSSProperties = {
  backgroundColor: "#fff", borderRadius: 20, padding: 24,
  border: "1px solid #f0f0f0", boxShadow: "0 2px 8px rgba(0,33,12,0.05)",
  display: "grid", gap: 20,
}
const smallButton: React.CSSProperties = {
  border: "none", background: "none", padding: "6px 4px",
  fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
}

// Used for both adding (no product) and editing (product given)
export default function ProductForm({ product }: { product?: ProductRecord }) {
  const router = useRouter()
  const [name, setName] = useState(product?.name ?? "")
  const [slug, setSlug] = useState(product?.slug ?? "")
  // A new product's web name follows its name until the admin edits it.
  // An existing one never changes by itself.
  const [slugEdited, setSlugEdited] = useState(Boolean(product))
  const [description, setDescription] = useState(product?.description ?? "")
  const [price, setPrice] = useState(product ? product.price.toFixed(2) : "")
  const [stock, setStock] = useState(product?.stock_qty ?? 0)
  const [startStock, setStartStock] = useState("")
  const [categoryId, setCategoryId] = useState(product?.category_id ?? "")
  const [images, setImages] = useState<string[]>(product?.images ?? [])
  const [active, setActive] = useState(product?.is_active ?? true)
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setCategories(data))
      .catch(() => setError("Categories could not be loaded. Refresh the page."))
  }, [])

  async function handlePhotos(files: File[]) {
    setError(null)
    const room = MAX_PRODUCT_IMAGES - images.length
    if (files.length > room) {
      setError(`A product can have ${MAX_PRODUCT_IMAGES} photos. You can add ${room} more.`)
      return
    }
    setUploading(true)
    try {
      // One at a time, so the photos keep the order they were chosen in
      for (const file of files) {
        const body = new FormData()
        body.append("file", await resizeImage(file))
        const res = await fetch("/api/admin/upload", { method: "POST", body })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Upload failed")
        setImages((prev) => [...prev, data.url])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await fetch(
        product ? `/api/admin/products/${product.id}` : "/api/admin/products",
        {
          method: product ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name, slug, description, images,
            price: Number(price),
            category_id: categoryId || null,
            is_active: active,
            ...(product ? {} : { stock_qty: Number(startStock) }),
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Failed to save")
        return
      }
      toast.success(product ? "Changes saved" : "Product added")
      router.push("/admin/products")
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const busy = saving || uploading

  return (
    <div style={{
      backgroundColor: "#fffaf1", minHeight: "100vh",
      fontFamily: "Inter, sans-serif", padding: "40px max(16px, 4vw) 80px",
    }}>
      <form onSubmit={handleSubmit} style={{ maxWidth: 760, margin: "0 auto", display: "grid", gap: 24 }}>
        <div>
          <Link href="/admin/products" style={{
            display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 20,
            fontSize: 13, fontWeight: 600, color: "#006b35", textDecoration: "none",
          }}>
            <ArrowIcon direction="left" size={18} /> Back to products
          </Link>
          <h1 style={{ fontSize: 32, fontWeight: 900, letterSpacing: "-0.04em", color: "#123d28" }}>
            {product ? "Edit product" : "Add a product"}
          </h1>
        </div>

        {/* ── Photos ── */}
        <section style={card}>
          <div>
            <span style={label}>Photos</span>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))" }}>
              {images.map((url, i) => (
                <div key={url}>
                  <img src={url} alt={`Photo ${i + 1}`} style={{
                    width: "100%", aspectRatio: "1", objectFit: "cover",
                    borderRadius: 12, backgroundColor: "#f3f3f4", fontSize: 12,
                  }} />
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    {i === 0 ? (
                      <span style={{ ...smallButton, cursor: "default", color: "#123d28" }}>Main photo</span>
                    ) : (
                      <button type="button" style={{ ...smallButton, color: "#006b35" }}
                        onClick={() => setImages((prev) => [url, ...prev.filter((u) => u !== url)])}>
                        Make main
                      </button>
                    )}
                    <button type="button" aria-label={`Remove photo ${i + 1}`}
                      style={{ ...smallButton, color: "#ba1a1a" }}
                      onClick={() => setImages((prev) => prev.filter((u) => u !== url))}>
                      Remove
                    </button>
                  </div>
                  {!url.startsWith(PRODUCT_IMAGE_PREFIX) && (
                    <p style={{ fontSize: 12, color: "#92600a" }}>Outside photo, please replace</p>
                  )}
                </div>
              ))}
              {images.length < MAX_PRODUCT_IMAGES && (
                <label style={{
                  aspectRatio: "1", borderRadius: 12, border: "2px dashed #9bbfa9",
                  display: "flex", flexDirection: "column", gap: 8,
                  alignItems: "center", justifyContent: "center", textAlign: "center",
                  color: "#006b35", fontSize: 13, fontWeight: 700,
                  cursor: uploading ? "wait" : "pointer",
                }}>
                  <ImagePlus size={24} />
                  {uploading ? "Uploading..." : "Add photos"}
                  <input
                    type="file" multiple accept="image/*" disabled={uploading}
                    className="sr-only"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? [])
                      e.target.value = "" // lets the same file be picked again
                      if (files.length) handlePhotos(files)
                    }}
                  />
                </label>
              )}
            </div>
            <p style={hint}>The main photo shows in the shop. Large photos are made smaller for you.</p>
          </div>
        </section>

        {/* ── Details ── */}
        <section style={card}>
          <div>
            <label htmlFor="name" style={label}>Name</label>
            <input id="name" required maxLength={120} style={input} value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (!slugEdited) setSlug(slugify(e.target.value))
              }} />
          </div>
          <div>
            <label htmlFor="slug" style={label}>Web name</label>
            <input id="slug" required style={input} value={slug}
              onChange={(e) => { setSlug(e.target.value); setSlugEdited(true) }} />
            <p style={hint}>Filled in from the name. Must be different for every product.</p>
          </div>
          <div>
            <label htmlFor="description" style={label}>Description</label>
            <textarea id="description" rows={6} maxLength={5000}
              style={{ ...input, resize: "vertical", lineHeight: 1.6 }}
              value={description} onChange={(e) => setDescription(e.target.value)} />
            <p style={hint}>For food and cosmetics, include the weight, ingredients and allergens.</p>
          </div>
          <div style={{ display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <div>
              <label htmlFor="price" style={label}>Price (USD)</label>
              <input id="price" required type="number" min="0.5" step="0.01" inputMode="decimal"
                style={input} value={price} onChange={(e) => setPrice(e.target.value)} />
              <p style={hint}>Before tax and shipping.</p>
            </div>
            <div>
              <label htmlFor="category" style={label}>Category</label>
              <select id="category" style={input} value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">No category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* ── Stock and visibility ── */}
        <section style={card}>
          <div>
            {product ? (
              <>
                <span style={label}>Stock</span>
                <StockEditor productId={product.id} name={product.name} stock={stock} onChange={setStock} />
                <p style={hint}>Stock changes are saved right away.</p>
              </>
            ) : (
              <>
                <label htmlFor="stock" style={label}>Units in stock</label>
                <input id="stock" required type="number" min="0" step="1" inputMode="numeric"
                  style={{ ...input, maxWidth: 200 }} value={startStock}
                  onChange={(e) => setStartStock(e.target.value)} />
              </>
            )}
          </div>
          <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)}
              style={{ width: 20, height: 20, accentColor: "#006b35", flexShrink: 0 }} />
            <span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>Show in the shop</span>
              <span style={{ ...hint, display: "block", marginTop: 2 }}>
                Turn this off to hide the product. Past orders keep its details.
              </span>
            </span>
          </label>
        </section>

        {error && (
          <p role="alert" style={{
            backgroundColor: "#fde8e8", color: "#ba1a1a", borderRadius: 12,
            padding: "14px 18px", fontSize: 14, fontWeight: 600,
          }}>
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} style={{
          justifySelf: "start", padding: "16px 36px", borderRadius: 9999, border: "none",
          background: "#123d28", color: "#fff",
          fontSize: 15, fontWeight: 800, fontFamily: "inherit",
          cursor: busy ? "not-allowed" : "pointer", opacity: busy ? 0.6 : 1,
        }}>
          {uploading ? "Uploading photos..." : saving ? "Saving..." : product ? "Save changes" : "Add product"}
        </button>
      </form>
    </div>
  )
}
