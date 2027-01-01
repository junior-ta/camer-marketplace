"use client"

import { useParams } from "next/navigation"
import Link from "next/link"
import ProductForm, { type ProductRecord } from "@/components/admin/ProductForm"
import { useAdminData } from "@/components/admin/useAdminData"
import { Skeleton } from "@/components/Skeleton"

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>()
  const { data, error } = useAdminData<ProductRecord>(`/api/admin/products/${id}`)

  if (data) return <ProductForm product={data} />
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "40px 16px", minHeight: "100vh", fontFamily: "Inter, sans-serif" }}>
      {error ? (
        <>
          <p style={{ color: "#ba1a1a", fontWeight: 700, marginBottom: 16 }}>{error}</p>
          <Link href="/admin/products" style={{ color: "#006b35", fontWeight: 600 }}>Back to products</Link>
        </>
      ) : (
        <>
          <Skeleton width={240} height={32} style={{ marginBottom: 24 }} />
          <Skeleton height={220} borderRadius={20} style={{ marginBottom: 24 }} />
          <Skeleton height={360} borderRadius={20} />
        </>
      )}
    </div>
  )
}
