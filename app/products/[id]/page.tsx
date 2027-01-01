import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { z } from "zod"
import ProductDetail from "@/components/ProductDetail"
import { getProduct } from "@/lib/catalog"

type Props = { params: Promise<{ id: string }> }

// No products are built ahead of time. Each page is built on its first visit
// and then reused until refreshCatalog() runs or a minute has passed.
export function generateStaticParams() {
  return []
}

async function loadProduct({ params }: Props) {
  const { id } = await params
  return z.string().uuid().safeParse(id).success ? getProduct(id) : null
}

// Page title and description for browser tabs and search engines
export async function generateMetadata(props: Props): Promise<Metadata> {
  const product = await loadProduct(props)
  if (!product) return { title: "Product not found | Camer-Market" }
  return {
    title: `${product.name} | Camer-Market`,
    description: product.description?.slice(0, 160) || undefined,
  }
}

export default async function Page(props: Props) {
  const product = await loadProduct(props)
  if (!product) notFound()
  return <ProductDetail product={product} />
}
