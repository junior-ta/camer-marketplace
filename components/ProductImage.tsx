import Image from "next/image"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productImages"

// Shows a product photo at the right size for the screen. Fills its parent,
// so the parent decides the shape. "sizes" is how wide the photo appears.
export default function ProductImage({
  src, alt, sizes, preload = false,
}: {
  src: string | null | undefined
  alt: string
  sizes: string
  preload?: boolean // only for the main photo of a page
}) {
  if (!src?.startsWith(PRODUCT_IMAGE_PREFIX)) {
    return (
      <span style={{
        width: "100%", height: "100%",
        display: "flex", alignItems: "center", justifyContent: "center",
        textAlign: "center", color: "#6b7280", fontSize: 11,
        backgroundColor: "#f3f3f4",
      }}>
        No image
      </span>
    )
  }
  return (
    <span style={{ display: "block", position: "relative", width: "100%", height: "100%" }}>
      <Image src={src} alt={alt} fill sizes={sizes} preload={preload} style={{ objectFit: "cover" }} />
    </span>
  )
}
