// The site's own arrows: thin lines with round ends. They take the text color.
// Inside a link or button they slide or turn a little on hover (see globals.css).

const line = {
  fill: "none", stroke: "currentColor", strokeWidth: 1.75,
  strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true,
} as const

// Long arrow, for "next step" and "go back"
export function ArrowIcon({ direction, size = 20 }: { direction: "left" | "right"; size?: number }) {
  return (
    <svg className={`arrow arrow-${direction}`} width={size} height={size} viewBox="0 0 24 24" {...line}>
      <path d={direction === "right" ? "M3 12h18m-5.5-5.5L21 12l-5.5 5.5" : "M21 12H3m5.5-5.5L3 12l5.5 5.5"} />
    </svg>
  )
}

// Small angle without a tail. "down" turns upside down when open.
export function ChevronIcon({ direction, size = 16, open = false }: {
  direction: "left" | "right" | "down"
  size?: number
  open?: boolean
}) {
  const path = { left: "M14.5 6 8.5 12l6 6", right: "M9.5 6l6 6-6 6", down: "M6 9.5l6 6 6-6" }[direction]
  return (
    <svg
      className="arrow" width={size} height={size} viewBox="0 0 24 24" {...line}
      style={{ transform: open ? "rotate(180deg)" : undefined }}
    >
      <path d={path} />
    </svg>
  )
}
