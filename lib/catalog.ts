import { revalidateTag, unstable_cache } from "next/cache"
import { supabase } from "@/lib/supabase"

// ── Shop catalog (server only) ─────────────────────────────────
// Pages read products from here and send them with the HTML. Results are
// remembered for a minute, and refreshCatalog() clears them as soon as an
// admin saves a change or an order is paid. Checkout never uses this: it
// always reads live prices and stock.

const CATALOG_TAG = "catalog"
export const PAGE_SIZE = 12
export const PRICE_LIMIT = 500 // top of the price slider, meaning "any price"

export interface Category {
  id: string
  name: string
  slug: string
  image_url: string | null
}

export interface CatalogProduct {
  id: string
  name: string
  slug: string
  price: number
  stock_qty: number
  images: string[] | null
  categories: { name: string; slug: string } | null
}

export interface ProductDetails extends CatalogProduct {
  description: string | null
}

export interface ProductFilters {
  search: string
  category: string
  maxPrice: number
}

// Call after anything that changes products, prices or stock
export function refreshCatalog() {
  revalidateTag(CATALOG_TAG, { expire: 0 })
}

// Errors are thrown, never returned, so a failed request is not remembered
export const getCategories = unstable_cache(
  async (): Promise<Category[]> => {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, image_url")
      .order("name")
    if (error) throw error
    return data
  },
  ["categories"],
  { tags: [CATALOG_TAG], revalidate: 60 }
)

async function queryProducts(
  search: string, categoryId: string | null, maxPrice: number, limit: number
) {
  let query = supabase
    .from("products")
    .select("id, name, slug, price, stock_qty, images, categories(name, slug)", { count: "exact" })
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .range(0, limit - 1)
  if (maxPrice < PRICE_LIMIT) query = query.lte("price", maxPrice)
  if (categoryId) query = query.eq("category_id", categoryId)
  if (search) query = query.ilike("name", `%${search}%`)

  const { data, error, count } = await query
  if (error) throw error
  return { products: data as unknown as CatalogProduct[], total: count ?? 0 }
}

const cachedProducts = unstable_cache(queryProducts, ["products"], {
  tags: [CATALOG_TAG], revalidate: 60,
})

export async function getProducts(filters: ProductFilters, limit: number) {
  const category = filters.category
    ? (await getCategories()).find((c) => c.slug === filters.category)
    : undefined
  // Searches are endless in variety, so remembering them would only waste space
  const run = filters.search ? queryProducts : cachedProducts
  return run(filters.search, category?.id ?? null, filters.maxPrice, limit)
}

// Returns null if the product does not exist or is hidden
export const getProduct = unstable_cache(
  async (id: string): Promise<ProductDetails | null> => {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, slug, description, price, stock_qty, images, categories(name, slug)")
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle()
    if (error) throw error
    return data as unknown as ProductDetails | null
  },
  ["product"],
  { tags: [CATALOG_TAG], revalidate: 60 }
)
