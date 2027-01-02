"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import Image from "next/image"
import Link from "next/link"
import ProductCard from "@/components/ProductCard"
import CategoryCarousel from "@/components/CategoryCarousel"
import ShopToolbar from "@/components/ShopToolbar"
import { ANY_MAX_PRICE, NO_FILTERS, sameFilters, type ProductFilters } from "@/lib/productFilters"
import { SHIPPING_FLAT_RATE, SHIPPING_MIN_DAYS, SHIPPING_MAX_DAYS } from "@/lib/shipping"
import heroPhoto from "@/public/hero.jpg"
import type { CatalogProduct, Category } from "@/lib/catalog"

interface HomePageProps {
  categories: Category[]
  products: CatalogProduct[]
  total: number
  filters: ProductFilters
  pages: number
}

// The URL holds the filters and the server sends matching products.
// This component only changes the URL.
export default function HomePage({ categories, products, total, filters, pages }: HomePageProps) {
  const { status: authStatus } = useSession()
  const router = useRouter()
  const [loading, startTransition] = useTransition()

  // What is in the search box, which can be ahead of the URL
  const [search, setSearch] = useState(filters.search)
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
    }
  }

  function apply(changes: Partial<ProductFilters>, pageCount = 1) {
    clearTimeout(timer.current)
    const next = { ...requested, search: search.trim(), ...changes }
    setRequested(next)

    const params = new URLSearchParams()
    if (next.search) params.set("search", next.search)
    if (next.category) params.set("category", next.category)
    if (next.minPrice > 0) params.set("minPrice", String(next.minPrice))
    if (next.maxPrice < ANY_MAX_PRICE) params.set("maxPrice", String(next.maxPrice))
    if (next.inStock) params.set("inStock", "1")
    if (next.sort !== NO_FILTERS.sort) params.set("sort", next.sort)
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
  const emptyCategory = filters.category !== "" &&
    sameFilters({ ...filters, category: "", sort: NO_FILTERS.sort }, NO_FILTERS)
  // Sorting alone is not a filter, so it does not bring up "Clear filters"
  const isFiltered = search !== "" || !sameFilters({ ...requested, sort: NO_FILTERS.sort }, NO_FILTERS)

  const shippingText = `Flat $${SHIPPING_FLAT_RATE.toFixed(2)} shipping on every order. Delivered in ${SHIPPING_MIN_DAYS} to ${SHIPPING_MAX_DAYS} business days.`

  return (
    <div style={{ backgroundColor: "#fffaf1", minHeight: "100vh", fontFamily: "Inter, sans-serif" }}>

      {/* ── HERO ─────────────────────────────────────────── */}
      <section className="hero">
        <div className="hero-text">
          <h1 className="display-font" style={{ fontSize: "clamp(38px, 4.6vw, 62px)", lineHeight: 1.12 }}>
            The African market, at your door<span className="blink-dot">.</span>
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

      {/* Same price and times as checkout, from lib/shipping.ts. The text is repeated
          so the loop has no gap; screen readers hear it once. */}
      <div className="ticker">
        <p className="sr-only">{shippingText}</p>
        <div className="ticker-track" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => <span key={i}>{shippingText}</span>)}
        </div>
      </div>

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

        <CategoryCarousel
          categories={categories}
          selected={selectedCategory}
          onSelect={(slug) => { apply({ category: slug }); scrollToShop() }}
        />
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

          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            {isFiltered && (
              <button
                className="tool-btn"
                style={{ color: "#ba1a1a" }}
                onClick={() => {
                  setSearch("")
                  apply({ ...NO_FILTERS, sort: requested.sort })
                }}
              >
                Clear filters
              </button>
            )}
            <ShopToolbar
              search={search}
              filters={requested}
              categories={categories}
              onSearch={(text) => {
                setSearch(text)
                applySoon({ search: text.trim() })
              }}
              onChange={(changes) => apply(changes)}
            />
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
