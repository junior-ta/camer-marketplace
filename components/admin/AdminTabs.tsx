import Link from "next/link"

// Switches between the admin sections
export default function AdminTabs({ active }: { active: "orders" | "products" }) {
  return (
    <nav aria-label="Admin" style={{ display: "flex", gap: 8, marginBottom: 28 }}>
      {(["orders", "products"] as const).map((tab) => (
        <Link
          key={tab}
          href={`/admin/${tab}`}
          aria-current={tab === active ? "page" : undefined}
          style={{
            padding: "10px 20px", borderRadius: 9999,
            fontSize: 13, fontWeight: 700, textDecoration: "none",
            backgroundColor: tab === active ? "#1a3d2b" : "#e8f5ee",
            color: tab === active ? "#fff" : "#006b35",
          }}
        >
          {tab === "orders" ? "Orders" : "Products"}
        </Link>
      ))}
    </nav>
  )
}
