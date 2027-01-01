import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase"
import { isAdmin } from "@/lib/admin"
import { z } from "zod"
import { productSchema } from "@/lib/productInput"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productImages"
import { refreshCatalog } from "@/lib/catalog"

type Context = { params: Promise<{ id: string }> }
const isUuid = (id: string) => z.string().uuid().safeParse(id).success
const notFound = () => NextResponse.json({ error: "Product not found" }, { status: 404 })

// ── GET /api/admin/products/[id] ───────────────────────────────
export async function GET(req: NextRequest, { params }: Context) {
  try {
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const { id } = await params
    if (!isUuid(id)) return notFound()

    const { data, error } = await supabaseAdmin
      .from("products")
      .select("id, name, slug, description, price, stock_qty, category_id, images, is_active")
      .eq("id", id)
      .maybeSingle()
    if (error) throw error
    return data ? NextResponse.json(data) : notFound()
  } catch (err) {
    console.error("GET /api/admin/products/[id] error:", err)
    return NextResponse.json({ error: "Failed to load product" }, { status: 500 })
  }
}

// ── PATCH /api/admin/products/[id] ─────────────────────────────
// Saves the form. Stock is not accepted here on purpose, see ./stock.
export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const { id } = await params
    if (!isUuid(id)) return notFound()

    const parsed = productSchema.safeParse(await req.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Validation failed" },
        { status: 400 }
      )
    }

    const [current, sameSlug] = await Promise.all([
      supabaseAdmin.from("products").select("images").eq("id", id).maybeSingle(),
      supabaseAdmin.from("products").select("id").eq("slug", parsed.data.slug).neq("id", id).limit(1),
    ])
    if (current.error) throw current.error
    if (sameSlug.error) throw sameSlug.error
    if (!current.data) return notFound()
    if (sameSlug.data.length > 0) {
      return NextResponse.json(
        { error: "Another product already uses this web name" },
        { status: 409 }
      )
    }

    // New photos must come from our storage. Older outside photos may stay
    // until they are replaced.
    const existing: string[] = current.data.images ?? []
    if (!parsed.data.images.every((url) => url.startsWith(PRODUCT_IMAGE_PREFIX) || existing.includes(url))) {
      return NextResponse.json({ error: "Please upload the photos here" }, { status: 400 })
    }

    const { error } = await supabaseAdmin.from("products").update(parsed.data).eq("id", id)
    if (error) throw error
    refreshCatalog() // show it in the shop right away
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("PATCH /api/admin/products/[id] error:", err)
    return NextResponse.json({ error: "Failed to save product" }, { status: 500 })
  }
}
