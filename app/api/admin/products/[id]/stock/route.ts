import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/lib/supabase"
import { isAdmin } from "@/lib/admin"
import { z } from "zod"
import { refreshCatalog } from "@/lib/catalog"

const stockSchema = z.object({
  change: z
    .number("Enter a number")
    .int("Use a whole number")
    .min(-100000)
    .max(100000)
    .refine((n) => n !== 0, "Enter a number other than 0"),
})

// ── POST /api/admin/products/[id]/stock ────────────────────────
// Adds or removes units, e.g. { change: 20 } or { change: -3 }.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin(req))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    const { id } = await params
    const parsed = stockSchema.safeParse(await req.json())
    if (!parsed.success || !z.string().uuid().safeParse(id).success) {
      return NextResponse.json(
        { error: parsed.error?.issues[0]?.message ?? "Product not found" },
        { status: 400 }
      )
    }

    // Save only if stock is still what we just read. If a sale changed it in
    // between, nothing is written and we try again with the new number.
    for (let attempt = 0; attempt < 8; attempt++) {
      const { data: product, error: readError } = await supabaseAdmin
        .from("products").select("stock_qty").eq("id", id).maybeSingle()
      if (readError) throw readError
      if (!product) {
        return NextResponse.json({ error: "Product not found" }, { status: 404 })
      }

      const next = product.stock_qty + parsed.data.change
      if (next < 0) {
        return NextResponse.json(
          { error: `You can't remove that many: only ${product.stock_qty} in stock` },
          { status: 400 }
        )
      }

      const { data: updated, error } = await supabaseAdmin
        .from("products")
        .update({ stock_qty: next })
        .eq("id", id)
        .eq("stock_qty", product.stock_qty)
        .select("stock_qty")
      if (error) throw error
      if (updated.length > 0) {
        refreshCatalog() // show it in the shop right away
        return NextResponse.json({ stock_qty: next })
      }
    }

    return NextResponse.json(
      { error: "Stock is changing quickly right now. Please try again." },
      { status: 409 }
    )
  } catch (err) {
    console.error("POST /api/admin/products/[id]/stock error:", err)
    return NextResponse.json({ error: "Failed to change stock" }, { status: 500 })
  }
}
