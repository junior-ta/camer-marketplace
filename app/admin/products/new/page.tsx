"use client"

import ProductForm from "@/components/admin/ProductForm"
import { useAdminData } from "@/components/admin/useAdminData"

export default function NewProductPage() {
  // Only used to send non-admins away
  const { data } = useAdminData<{ isAdmin: boolean }>("/api/admin/products")
  return data ? <ProductForm /> : null
}
