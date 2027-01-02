// ── Shop filters and sorting ───────────────────────────────────
// Shared by the server (lib/catalog.ts, app/page.tsx) and the filter menus.
// Holds no secrets, so it is safe to import in client components.

export const ANY_MAX_PRICE = 500 // this or more means "no upper limit"

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
] as const

export type SortValue = (typeof SORT_OPTIONS)[number]["value"]

export const PRICE_RANGES = [
  { label: "Any price", min: 0, max: ANY_MAX_PRICE },
  { label: "Under $10", min: 0, max: 10 },
  { label: "$10 to $25", min: 10, max: 25 },
  { label: "$25 to $50", min: 25, max: 50 },
  { label: "$50 and up", min: 50, max: ANY_MAX_PRICE },
]

export interface ProductFilters {
  search: string
  category: string
  minPrice: number
  maxPrice: number
  inStock: boolean
  sort: SortValue
}

export const NO_FILTERS: ProductFilters = {
  search: "", category: "", minPrice: 0, maxPrice: ANY_MAX_PRICE, inStock: false, sort: "newest",
}

export const sameFilters = (a: ProductFilters, b: ProductFilters) =>
  (Object.keys(NO_FILTERS) as (keyof ProductFilters)[]).every((key) => a[key] === b[key])
