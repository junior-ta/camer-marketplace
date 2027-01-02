import { revalidateTag, unstable_cache } from "next/cache"
import { supabase } from "@/lib/supabase"
import { ANY_MAX_PRICE, type ProductFilters, type SortValue } from "@/lib/productFilters"

// ── Shop catalog (server only) ─────────────────────────────────
// Pages read products from here and send them with the HTML. Results are
// remembered for a minute, and refreshCatalog() clears them as soon as an
// admin saves a change or an order is paid. Checkout never uses this: it
// always reads live prices and stock.

const CATALOG_TAG = "catalog"
export const PAGE_SIZE = 12

// Holds products that fit nowhere else. Admins can choose it, but shoppers never
// see the category itself, only its products (under All and in search).
const HIDDEN_CATEGORY = "other"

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

// Removes the category label from products in the hidden category
function hideCategory<T extends CatalogProduct>(product: T): T {
  return product.categories?.slug === HIDDEN_CATEGORY ? { ...product, categories: null } : product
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
      .neq("slug", HIDDEN_CATEGORY)
      .order("name")
    if (error) throw error
    return data
  },
  ["categories"],
  { tags: [CATALOG_TAG], revalidate: 60 }
)

const SORT_COLUMNS: Record<SortValue, { column: string; ascending: boolean }> = {
  "newest":     { column: "created_at", ascending: false },
  "price-asc":  { column: "price",      ascending: true },
  "price-desc": { column: "price",      ascending: false },
  "name":       { column: "name",       ascending: true },
}

async function queryProducts(
  { search, minPrice, maxPrice, inStock, sort }: Omit<ProductFilters, "category">,
  categoryId: string | null,
  limit: number
) {
  const { column, ascending } = SORT_COLUMNS[sort]
  let query = supabase
    .from("products")
    .select("id, name, slug, price, stock_qty, images, categories(name, slug)", { count: "exact" })
    .eq("is_active", true)
    .order(column, { ascending })
    .order("id") // products with the same price keep a fixed order
    .range(0, limit - 1)
  if (minPrice > 0) query = query.gte("price", minPrice)
  if (maxPrice < ANY_MAX_PRICE) query = query.lte("price", maxPrice)
  if (inStock) query = query.gt("stock_qty", 0)
  if (categoryId) query = query.eq("category_id", categoryId)
  if (search) query = query.ilike("name", `%${search}%`)

  const { data, error, count } = await query
  if (error) throw error
  return { products: (data as unknown as CatalogProduct[]).map(hideCategory), total: count ?? 0 }
}

const cachedProducts = unstable_cache(queryProducts, ["products"], {
  tags: [CATALOG_TAG], revalidate: 60,
})

export async function getProducts({ category: slug, ...filters }: ProductFilters, limit: number) {
  const category = slug ? (await getCategories()).find((c) => c.slug === slug) : undefined
  // Searches are endless in variety, so remembering them would only waste space
  const run = filters.search ? queryProducts : cachedProducts
  return run(filters, category?.id ?? null, limit)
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
    return data && hideCategory(data as unknown as ProductDetails)
  },
  ["product"],
  { tags: [CATALOG_TAG], revalidate: 60 }
)
