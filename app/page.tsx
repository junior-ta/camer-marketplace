import HomePage from "@/components/HomePage"
import { getCategories, getProducts, PAGE_SIZE } from "@/lib/catalog"
import { ANY_MAX_PRICE, SORT_OPTIONS, type ProductFilters } from "@/lib/productFilters"

// Runs on the server, so the products arrive with the page instead of being
// requested after the code has loaded.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "")
  const number = (key: string, fallback: number, min: number, max: number) => {
    const n = parseInt(text(key))
    return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n))
  }

  const filters: ProductFilters = {
    search: text("search").trim().slice(0, 100),
    category: text("category"),
    minPrice: number("minPrice", 0, 0, ANY_MAX_PRICE),
    maxPrice: number("maxPrice", ANY_MAX_PRICE, 0, ANY_MAX_PRICE),
    inStock: text("inStock") === "1",
    sort: SORT_OPTIONS.find((o) => o.value === text("sort"))?.value ?? "newest",
  }
  // ?pages=2 shows the first two pages of products
  const pages = number("pages", 1, 1, 50)

  const [categories, { products, total }] = await Promise.all([
    getCategories(),
    getProducts(filters, pages * PAGE_SIZE),
  ])

  return (
    <HomePage
      categories={categories}
      products={products}
      total={total}
      filters={filters}
      pages={pages}
    />
  )
}
