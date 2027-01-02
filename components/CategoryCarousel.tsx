"use client"

import { useEffect, useRef, useState, type PointerEvent } from "react"
import ProductImage from "@/components/ProductImage"
import { ArrowIcon } from "@/components/Arrows"
import { PRODUCT_IMAGE_PREFIX } from "@/lib/productImages"
import type { Category } from "@/lib/catalog"

// How each card looks, by how far it is from the center one.
// x is in card widths. The three front cards are sharp, the rest blurry.
const DEPTH = [
  { x: 0,    scale: 1,    blur: 0, opacity: 1 },
  { x: 0.86, scale: 0.86, blur: 0, opacity: 1 },
  { x: 1.5,  scale: 0.72, blur: 3, opacity: 0.8 },
  { x: 1.98, scale: 0.6,  blur: 6, opacity: 0.45 },
]
const FIRST_STEP_MS = 180  // short wait, so just passing by does not turn it
const NEXT_STEP_MS = 1150  // then it keeps turning while the pointer stays

export default function CategoryCarousel({ categories, selected, onSelect }: {
  categories: Category[]
  selected: string
  onSelect: (slug: string) => void
}) {
  const count = categories.length
  const [active, setActive] = useState(() =>
    Math.max(0, categories.findIndex((c) => c.slug === selected))
  )
  // Side of the center card the mouse is on: -1 left, 1 right, 0 neither
  const [side, setSide] = useState(0)
  const swipeStart = useRef<number | null>(null)
  const swiped = useRef(false)

  const turn = (step: number) => setActive((a) => (a + step + count) % count)

  useEffect(() => {
    if (side === 0 || count < 2) return
    const step = () => setActive((a) => (a + side + count) % count)
    let repeat: ReturnType<typeof setInterval>
    const first = setTimeout(() => {
      step()
      repeat = setInterval(step, NEXT_STEP_MS)
    }, FIRST_STEP_MS)
    return () => {
      clearTimeout(first)
      clearInterval(repeat)
    }
  }, [side, count])

  function handleMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return
    const box = e.currentTarget.getBoundingClientRect()
    const fromCenter = e.clientX - (box.left + box.width / 2)
    const card = e.currentTarget.querySelector<HTMLElement>(".depth-card")
    const half = (card?.offsetWidth ?? 300) / 2
    setSide(Math.abs(fromCenter) <= half ? 0 : Math.sign(fromCenter))
  }

  // Phones: swipe left or right
  function handleUp(e: PointerEvent<HTMLDivElement>) {
    if (swipeStart.current === null) return
    const distance = e.clientX - swipeStart.current
    swipeStart.current = null
    if (Math.abs(distance) < 40) return
    swiped.current = true
    turn(distance < 0 ? 1 : -1)
  }

  if (count === 0) return null

  return (
    <div role="group" aria-label="Product categories">
      <div
        className="depth-stage"
        onPointerMove={handleMove}
        onPointerLeave={() => setSide(0)}
        onPointerDown={(e) => {
          swiped.current = false
          swipeStart.current = e.pointerType === "mouse" ? null : e.clientX
        }}
        onPointerUp={handleUp}
        onPointerCancel={() => { swipeStart.current = null }}
      >
        {categories.map((cat, i) => {
          // Shortest way around the circle, for example -3 to 3 with 7 cards
          const half = Math.floor(count / 2)
          const offset = ((i - active + half + count) % count) - half
          const distance = Math.abs(offset)
          const look = DEPTH[Math.min(distance, DEPTH.length - 1)]
          return (
            <button
              key={cat.slug}
              className="depth-card"
              aria-pressed={selected === cat.slug}
              // Tabbing to a card brings it to the front
              onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setActive(i) }}
              onClick={() => { if (!swiped.current) onSelect(cat.slug) }}
              style={{
                transform: `translateX(calc(var(--card) * var(--spread) * ${Math.sign(offset) * look.x})) scale(${look.scale})`,
                filter: `blur(${look.blur}px)`,
                opacity: distance < DEPTH.length ? look.opacity : 0,
                zIndex: 10 - distance,
              }}
            >
              {cat.image_url?.startsWith(PRODUCT_IMAGE_PREFIX) && (
                <ProductImage src={cat.image_url} alt="" sizes="(max-width: 600px) 60vw, 320px" />
              )}
              <span className="label">{cat.name}</span>
            </button>
          )
        })}
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 20 }}>
        <button className="round-btn" aria-label="Previous category" onClick={() => turn(-1)}>
          <ArrowIcon direction="left" />
        </button>
        <button className="round-btn" aria-label="Next category" onClick={() => turn(1)}>
          <ArrowIcon direction="right" />
        </button>
      </div>
    </div>
  )
}
