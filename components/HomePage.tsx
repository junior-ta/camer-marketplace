"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import Image from "next/image"
import Link from "next/link"
import ProductCard from "@/components/ProductCard"
import ProductImage from "@/components/ProductImage"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productImages"
import { SHIPPING_FLAT_RATE, SHIPPING_MIN_DAYS, SHIPPING_MAX_DAYS } from "@/lib/shipping"
import heroPhoto from "@/public/hero.jpg"
import type { CatalogProduct, Category, ProductFilters } from "@/lib/catalog"

const ANY_PRICE = 500 // top of the price slider

interface HomePageProps {
  categories: Category[]
  products: CatalogProduct[]
  total: number
  filters: ProductFilters
  pages: number
}

const sameFilters = (a: ProductFilters, b: ProductFilters) =>
  a.search === b.search && a.category === b.category && a.maxPrice === b.maxPrice

// The URL holds the filters and the server sends matching products.
// This component only changes the URL.
export default function HomePage({ categories, products, total, filters, pages }: HomePageProps) {
  const { status: authStatus } = useSession()
  const router = useRouter()
  const [loading, startTransition] = useTransition()

  // What is in the search box and on the slider, which can be ahead of the URL
  const [search, setSearch] = useState(filters.search)
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice)
  // The filters we last asked the server for
  const [requested, setRequested] = useState(filters)
  const selectedCategory = requested.category
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // The URL was changed elsewhere (navbar, back button): follow it
  const [shown, setShown] = useState(filters)
  if (!sameFilters(filters, shown)) {
    setShown(filters)
    if (!sameFilters(filters, requested)) {
      setRequested(filters)
      setSearch(filters.search)
      setMaxPrice(filters.maxPrice)
    }
  }

  function apply(changes: Partial<ProductFilters>, pageCount = 1) {
    clearTimeout(timer.current)
    const next = { search: search.trim(), category: selectedCategory, maxPrice, ...changes }
    setRequested(next)

    const params = new URLSearchParams()
    if (next.search) params.set("search", next.search)
    if (next.category) params.set("category", next.category)
    if (next.maxPrice < ANY_PRICE) params.set("maxPrice", String(next.maxPrice))
    if (pageCount > 1) params.set("pages", String(pageCount))
    const query = params.toString()
    startTransition(() => router.replace(query ? `/?${query}` : "/", { scroll: false }))
  }

  // Waits for a short pause, so each keystroke is not a separate request
  function applySoon(changes: Partial<ProductFilters>) {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => apply(changes), 300)
  }

  function scrollToShop() {
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" })
  }

  // A category with nothing in it yet, rather than a search without results
  const emptyCategory = selectedCategory !== "" && !filters.search && filters.maxPrice === ANY_PRICE

  return (
    <div style={{ backgroundColor: "#fffaf1", minHeight: "100vh", fontFamily: "Inter, sans-serif" }}>

      {/* ── HERO ─────────────────────────────────────────── */}
      <section className="hero">
        <div className="hero-text">
          <h1 className="display-font" style={{ fontSize: "clamp(38px, 4.6vw, 62px)", lineHeight: 1.12 }}>
            The African market, at your door.
          </h1>
          <p style={{ fontSize: 18, lineHeight: 1.65, color: "rgba(255,247,233,0.85)", margin: "24px 0 36px", maxWidth: 440 }}>
            The drinks, snacks, seasonings and styles you grew up with, delivered anywhere in the USA.
          </p>
          <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "center" }}>
            <button className="btn-amber" onClick={scrollToShop}>Shop now</button>
            <Link href="/contact" style={{ fontSize: 15, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 6 }}>
              Contact us
            </Link>
          </div>
        </div>
        <div className="hero-photo">
          <Image
            src={heroPhoto}
            alt="A woman choosing wax print fabrics at a market stall"
            fill preload placeholder="blur"
            sizes="(max-width: 900px) 100vw, 58vw"
            style={{ objectFit: "cover" }}
          />
        </div>
      </section>

      {/* Same price and times as checkout, from lib/shipping.ts */}
      <p style={{ backgroundColor: "#f6a429", color: "#2a1a08", textAlign: "center", fontSize: 14, fontWeight: 600, padding: "12px 16px" }}>
        Flat ${SHIPPING_FLAT_RATE.toFixed(2)} shipping on every order. Delivered in {SHIPPING_MIN_DAYS} to {SHIPPING_MAX_DAYS} business days.
      </p>

      {/* ── CATEGORIES ───────────────────────────────────── */}
      <section style={{ padding: "72px 40px", maxWidth: 1440, margin: "0 auto" }} className="page-padding">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, marginBottom: 28 }}>
          <h2 className="display-font" style={{ fontSize: 30, color: "#123d28" }}>Shop by category</h2>
          <button
            onClick={() => { apply({ category: "" }); scrollToShop() }}
            style={{
              fontSize: 14, fontWeight: 600, color: "#006b35", whiteSpace: "nowrap",
              background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
            }}
          >
            View all
          </button>
        </div>

        <div className="category-tiles">
          {categories.map((cat) => (
            <button
              key={cat.slug}
              className="category-tile"
              aria-pressed={selectedCategory === cat.slug}
              onClick={() => { apply({ category: cat.slug }); scrollToShop() }}
            >
              {cat.image_url?.startsWith(PRODUCT_IMAGE_PREFIX) && (
                <ProductImage src={cat.image_url} alt="" sizes="(max-width: 600px) 50vw, (max-width: 1024px) 25vw, 200px" />
              )}
              <span className="label">{cat.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ── SHOP GRID ─────────────────────────────────────── */}
      <section id="shop" style={{
        padding: "0 40px 80px",
        maxWidth: 1440, margin: "0 auto",
      }} className="page-padding">
        {/* Shop header + filters */}
        <div style={{
          display: "flex", justifyContent: "space-between",
          alignItems: "flex-start", marginBottom: 32, flexWrap: "wrap", gap: 16,
        }}>
          <div>
            <h2 className="display-font" style={{ fontSize: 30, color: "#123d28" }}>
              {selectedCategory
                ? categories.find((c) => c.slug === selectedCategory)?.name ?? "Products"
                : "All Products"}
            </h2>
            <p style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>
              {loading ? "Loading..." : `${total} product${total !== 1 ? "s" : ""} found`}
            </p>
          </div>

          {/* Filters row */}
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            {/* Search */}
            <div style={{
              display: "flex", alignItems: "center",
              backgroundColor: "#fff", borderRadius: 9999,
              padding: "8px 16px", gap: 8,
              border: "1px solid #e8e8e8",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  applySoon({ search: e.target.value.trim() })
                }}
                style={{
                  border: "none", outline: "none", fontSize: 13,
                  color: "#1a1c1c", backgroundColor: "transparent",
                  fontFamily: "Inter, sans-serif", width: 180,
                }}
              />
            </div>

            {/* Max price */}
            <div style={{
              display: "flex", alignItems: "center", gap: 10,
              backgroundColor: "#fff", borderRadius: 9999,
              padding: "8px 16px", border: "1px solid #e8e8e8",
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
            }}>
              <span style={{ fontSize: 12, color: "#6b7280", whiteSpace: "nowrap" }}>
                Max ${maxPrice}
              </span>
              <input
                type="range"
                min={0} max={500} step={10}
                value={maxPrice}
                onChange={(e) => {
                  const price = parseInt(e.target.value)
                  setMaxPrice(price)
                  applySoon({ maxPrice: price })
                }}
                style={{ width: 80, accentColor: "#006b35" }}
              />
            </div>

            {/* Clear filters */}
            {(search || selectedCategory || maxPrice < 500) && (
              <button
                onClick={() => {
                  setSearch("")
                  setMaxPrice(ANY_PRICE)
                  apply({ search: "", category: "", maxPrice: ANY_PRICE })
                }}
                style={{
                  padding: "8px 16px", borderRadius: 9999,
                  border: "1px solid #e8e8e8", backgroundColor: "#fff",
                  fontSize: 12, fontWeight: 600, color: "#ba1a1a",
                  cursor: "pointer", fontFamily: "Inter, sans-serif",
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Product grid */}
        {products.length === 0 ? (
          <div style={{
            textAlign: "center", padding: "80px 0",
            color: "#6b7280",
          }}>
            <p style={{ fontSize: 18, fontWeight: 600, color: "#1a1c1c" }}>
              {emptyCategory ? "New items are coming soon" : "No products found"}
            </p>
            <p style={{ fontSize: 14, marginTop: 8 }}>
              {emptyCategory ? "We are still stocking this category. Please check back later." : "Try adjusting your search or filters"}
            </p>
          </div>
        ) : (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 24,
            // Fade the old results while new ones are on the way
            opacity: loading ? 0.5 : 1,
            transition: "opacity 0.2s",
          }}>
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {products.length < total && (
          <div style={{ textAlign: "center", marginTop: 40 }}>
            <button
              onClick={() => apply({}, pages + 1)}
              disabled={loading}
              style={{
                padding: "14px 32px", borderRadius: 9999,
                border: "1px solid #006b35", backgroundColor: "#fff",
                color: "#006b35", fontSize: 14, fontWeight: 700,
                cursor: loading ? "wait" : "pointer", fontFamily: "Inter, sans-serif",
              }}
            >
              {loading ? "Loading..." : `Show more (${total - products.length} left)`}
            </button>
          </div>
        )}
      </section>

      {/* ── SIGN UP (visitors only: logged-in users already have an account) ── */}
      {authStatus === "unauthenticated" && (
        <section className="page-padding" style={{ backgroundColor: "#ffe9c2", padding: "64px 40px" }}>
          <div style={{
            maxWidth: 1360, margin: "0 auto", display: "flex", flexWrap: "wrap",
            justifyContent: "space-between", alignItems: "center", gap: 28,
          }}>
            <div>
              <h2 className="display-font" style={{ fontSize: 30, color: "#123d28", marginBottom: 8 }}>
                Create your account
              </h2>
              <p style={{ fontSize: 16, color: "#4a3a30" }}>
                Save your cart, check out and follow your orders in one place.
              </p>
            </div>
            <Link href="/register" style={{
              padding: "15px 34px", borderRadius: 9999, backgroundColor: "#123d28",
              color: "#fff", fontWeight: 700, fontSize: 15,
            }}>
              Create account
            </Link>
          </div>
        </section>
      )}
    </div>
  )
}
