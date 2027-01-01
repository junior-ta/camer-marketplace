import HomePage from "@/components/HomePage"
import { getCategories, getProducts, PAGE_SIZE, PRICE_LIMIT } from "@/lib/catalog"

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

  const filters = {
    search: text("search").trim().slice(0, 100),
    category: text("category"),
    maxPrice: number("maxPrice", PRICE_LIMIT, 0, PRICE_LIMIT),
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
