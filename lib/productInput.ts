import { z } from "zod"

// Supabase Storage bucket for product photos
export const PRODUCT_IMAGE_BUCKET = "product_images"

// Every photo uploaded through the admin page has a URL starting with this
export const PRODUCT_IMAGE_PREFIX =
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`

export const MAX_PRODUCT_IMAGES = 8

// ── Validation for the product form (used by create and edit) ──
export const productSchema = z.object({
  name: z.string().trim().min(2, "Enter a product name").max(120, "Name is too long (120 characters max)"),
  slug: z
    .string()
    .max(140, "Web name is too long")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Web name can only use lowercase letters, numbers and single dashes"),
  description: z.string().trim().max(5000, "Description is too long (5000 characters max)"),
  price: z
    .number("Enter a price")
    .min(0.5, "Price must be at least $0.50")
    .max(99999, "Price is too high")
    // Compare in cents with a tolerance: 19.99 * 100 is not exactly 1999
    .refine((p) => Math.abs(p * 100 - Math.round(p * 100)) < 1e-6, "Price can have at most 2 decimals"),
  category_id: z.string().uuid("Choose a category").nullable(),
  images: z.array(z.string()).max(MAX_PRODUCT_IMAGES, `Use at most ${MAX_PRODUCT_IMAGES} photos`),
  is_active: z.boolean(),
})

// "Crème de Karité 200g" -> "creme-de-karite-200g"
export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // drop accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/, "")
}
