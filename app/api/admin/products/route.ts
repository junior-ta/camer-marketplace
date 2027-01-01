import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase"
import { isAdmin } from "@/lib/admin"
import { z } from "zod"
import { productSchema } from "@/lib/productInput"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productImages"
import { refreshCatalog } from "@/lib/catalog"

// New products also get a starting stock. Later changes go through
// /api/admin/products/[id]/stock so they can't overwrite a sale.
const createSchema = productSchema.extend({
  stock_qty: z.number("Enter the stock").int("Stock must be a whole number").min(0).max(100000),
})

// ── GET /api/admin/products ────────────────────────────────────
// All products, including hidden ones. Admin only.
export async function GET(req: NextRequest) {
  try {
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { data, error } = await supabaseAdmin
      .from("products")
      .select("id, name, price, stock_qty, images, is_active, categories ( name )")
      .order("name")
    if (error) throw error

    return NextResponse.json(data)
  } catch (err) {
    console.error("GET /api/admin/products error:", err)
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 })
  }
}

// ── POST /api/admin/products ───────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const parsed = createSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      )
    }

    // Only photos from our own storage, so they can't vanish or be blocked
    if (!parsed.data.images.every((url) => url.startsWith(PRODUCT_IMAGE_PREFIX))) {
      return NextResponse.json({ error: "Please upload the photos here" }, { status: 400 })
    }

    const { data: sameSlug, error: slugError } = await supabaseAdmin
      .from("products").select("id").eq("slug", parsed.data.slug).limit(1)
    if (slugError) throw slugError
    if (sameSlug.length > 0) {
      return NextResponse.json(
        { error: "Another product already uses this web name" },
        { status: 409 }
      )
    }

    const { data, error } = await supabaseAdmin
      .from("products").insert(parsed.data).select("id").single()
    if (error) throw error

    refreshCatalog() // show it in the shop right away
    return NextResponse.json(data, { status: 201 })
  } catch (err) {
    console.error("POST /api/admin/products error:", err)
    return NextResponse.json({ error: "Failed to add product" }, { status: 500 })
  }
}
