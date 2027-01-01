// Supabase Storage bucket for product photos
export const PRODUCT_IMAGE_BUCKET = "product_images"

// Every photo uploaded through the admin page has a URL starting with this.
// Photos from anywhere else are not shown.
export const PRODUCT_IMAGE_PREFIX =
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`
