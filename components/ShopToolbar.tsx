"use client"

import { DropdownMenu, Popover } from "radix-ui"
import { ArrowUpDown, Check, Search, SlidersHorizontal } from "lucide-react"
import { PRICE_RANGES, SORT_OPTIONS, type ProductFilters, type SortValue } from "@/lib/productFilters"
import type { Category } from "@/lib/catalog"

// Search, filters and sorting above the product grid.
// Radix tells the menus where their button is, so they grow out of it
// ("menu-pop" in globals.css), and closes them on an outside click or Escape.
export default function ShopToolbar({ search, filters, categories, onSearch, onChange }: {
  search: string
  filters: ProductFilters
  categories: Category[]
  onSearch: (text: string) => void
  onChange: (changes: Partial<ProductFilters>) => void
}) {
  const hasPrice = (r: (typeof PRICE_RANGES)[number]) =>
    r.min === filters.minPrice && r.max === filters.maxPrice
  const activeCount =
    (filters.category ? 1 : 0) + (hasPrice(PRICE_RANGES[0]) ? 0 : 1) + (filters.inStock ? 1 : 0)
  const sortLabel = SORT_OPTIONS.find((o) => o.value === filters.sort)?.label

  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      {/* Folded to an icon. Opens on hover or focus, and stays open while it has text. */}
      <label className="search-fold" data-filled={search !== ""}>
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          aria-label="Search products"
          placeholder="Search products..."
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
      </label>

      <Popover.Root>
        <Popover.Trigger className="tool-btn">
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters
          {activeCount > 0 && <span className="tool-count">{activeCount}</span>}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="menu-pop" align="end" sideOffset={10} collisionPadding={16}
            aria-label="Filters" style={{ width: 320, padding: 20 }}>
            <FilterGroup title="Category">
              {[{ name: "All", slug: "" }, ...categories].map((c) => (
                <Chip key={c.slug} on={filters.category === c.slug} onClick={() => onChange({ category: c.slug })}>
                  {c.name}
                </Chip>
              ))}
            </FilterGroup>
            <FilterGroup title="Price">
              {PRICE_RANGES.map((r) => (
                <Chip key={r.label} on={hasPrice(r)} onClick={() => onChange({ minPrice: r.min, maxPrice: r.max })}>
                  {r.label}
                </Chip>
              ))}
            </FilterGroup>
            <label style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              fontSize: 14, fontWeight: 600, color: "#1a1c1c", cursor: "pointer",
            }}>
              Hide sold out items
              <input
                type="checkbox" role="switch" className="switch"
                checked={filters.inStock}
                onChange={(e) => onChange({ inStock: e.target.checked })}
              />
            </label>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger className="tool-btn">
          <ArrowUpDown size={16} strokeWidth={1.75} aria-hidden="true" />
          {filters.sort === "newest" ? "Sort by" : sortLabel}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="menu-pop" align="end" sideOffset={10} collisionPadding={16}
            style={{ width: 230, padding: 8 }}>
            <DropdownMenu.RadioGroup
              value={filters.sort}
              onValueChange={(v) => onChange({ sort: v as SortValue })}
            >
              {SORT_OPTIONS.map((o) => (
                <DropdownMenu.RadioItem key={o.value} value={o.value} className="menu-item">
                  {o.label}
                  <DropdownMenu.ItemIndicator><Check size={16} /></DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title} style={{ marginBottom: 20 }}>
      <p style={{ fontSize: 13, fontWeight: 700, color: "#123d28", marginBottom: 10 }}>{title}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{children}</div>
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className="chip" aria-pressed={on} onClick={onClick}>{children}</button>
}
