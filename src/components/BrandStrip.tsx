import { useEffect, useRef, useState, useCallback } from 'react'

const BRANDS = [
  { name: 'HP', slug: 'hp', tag: 'EliteBook, ProBook & ZBook' },
  { name: 'Dell', slug: 'dell', tag: 'Latitude, XPS & Precision' },
  { name: 'Lenovo', slug: 'lenovo', tag: 'ThinkPad & IdeaPad' },
  { name: 'Apple', slug: 'apple', tag: 'MacBook Air & MacBook Pro' },
  { name: 'ASUS', slug: 'asus', tag: 'ZenBook, VivoBook & ROG' },
  { name: 'Acer', slug: 'acer', tag: 'Swift, Aspire & TravelMate' },
  { name: 'Microsoft', slug: 'microsoft', tag: 'Surface & accessories' },
  { name: 'Samsung', slug: 'samsung', tag: 'Monitors & storage' },
]

export default function BrandStrip() {
  const containerRef = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const [mounted, setMounted] = useState(false)

  // Respect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = () => setPaused(true)
    mq.addEventListener('change', handler)
    setMounted(true)
    return () => mq.removeEventListener('change', handler)
  }, [])

  const handleMouseEnter = useCallback(() => setPaused(true), [])
  const handleMouseLeave = useCallback(() => setPaused(false), [])

  if (!mounted) return null

  const dup = paused ? 1 : 2
  const items = []
  for (let i = 0; i < dup; i++) {
    items.push(...BRANDS)
  }

  return (
    <section
      className="wrap my-4 sm:my-5"
      aria-label="Brands available at OREMITECH"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="inline-flex rounded-lg bg-ink px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg">
          Brands Available at OREMITECH
        </h2>
        <p className="hidden sm:block text-[11px] text-muted">Technology brands stocked by OREMITECH</p>
      </div>

      <div
        ref={containerRef}
        className="overflow-hidden rounded-xl border border-line bg-white shadow-xs"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div
          className={`flex gap-8 sm:gap-10 ${paused ? 'paused' : 'animate-marquee'}`}
          style={{ animationDuration: paused ? '0s' : '25s' }}
        >
          {items.map((brand, idx) => (
            <a
              key={`${brand.slug}-${idx}`}
              href={`/shop?brand=${brand.slug}`}
              className="flex flex-col items-center gap-2 shrink-0"
            >
              <div className="h-12 w-24 shrink-0 flex items-center justify-center rounded-lg border border-line bg-slate-50/50">
                <span className="text-[10px] sm:text-xs font-extrabold text-ink opacity-80">
                  {brand.name}
                </span>
              </div>
              <span className="text-[9px] sm:text-[10px] text-muted text-center leading-none">
                {brand.tag}
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
