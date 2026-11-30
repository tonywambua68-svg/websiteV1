import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import ProductCard from '@/components/ProductCard'
import type { CatalogueProduct } from '@/lib/domain'

export interface CollectionSectionProps {
  title: string
  subtitle?: string
  to?: string
  ctaLabel?: string
  products: CatalogueProduct[]
  /** CSS background colour (hex). Defaults to white. */
  background?: string
  headingColor?: string
  textColor?: string
  accentColor?: string
  layout?: 'carousel' | 'grid'
  countdownEndsAt?: string
  headerExtra?: ReactNode
  className?: string
}

function isDark(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return false
  const n = parseInt(m[1], 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  // Perceived luminance
  return (0.299 * r + 0.587 * g + 0.114 * b) < 140
}

export default function CollectionSection({
  title,
  subtitle,
  to,
  ctaLabel = 'See all',
  products,
  background = '#FFFFFF',
  headingColor,
  textColor,
  accentColor = '#1677FF',
  layout = 'carousel',
  countdownEndsAt,
  headerExtra,
  className = '',
}: CollectionSectionProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dark = isDark(background)
  const heading = headingColor ?? (isDark(accentColor) ? '#FFFFFF' : '#101828')
  const text = textColor ?? (dark ? '#E2E8F0' : '#64748B')
  const asCarousel = layout === 'carousel' && products.length > 0
  const showArrows = asCarousel && products.length > 2

  const scrollBy = (dir: number) => {
    const el = trackRef.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  if (products.length === 0) return null

  return (
    <section className={`wrap mt-8 ${className}`}>
      <div
        className="overflow-hidden rounded-xl border shadow-xs"
        style={{ background, borderColor: dark ? 'rgba(255,255,255,0.12)' : '#E2E8F0' }}
      >
        <div className="p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className="inline-flex max-w-full items-center truncate rounded-lg px-3 py-1.5 font-display text-base font-extrabold shadow-xs sm:text-lg"
                  style={{ background: accentColor, color: heading }}
                >
                  {title}
                </h2>
                {headerExtra}
              </div>
              {subtitle && (
                <p className="mt-1.5 truncate text-[11px] sm:text-xs" style={{ color: text }}>
                  {subtitle}
                </p>
              )}
            </div>

          <div className="flex shrink-0 items-center gap-2">
            {countdownEndsAt && <CountdownPill endsAt={countdownEndsAt} dark={dark} />}
            {showArrows && (
              <>
                <button
                  type="button"
                  onClick={() => scrollBy(-1)}
                  aria-label={`Scroll ${title} left`}
                  className={`grid h-8 w-8 place-items-center rounded-full border transition-colors ${
                    dark
                      ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                      : 'border-line bg-white text-ink hover:border-primary hover:text-primary'
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBy(1)}
                  aria-label={`Scroll ${title} right`}
                  className={`grid h-8 w-8 place-items-center rounded-full border transition-colors ${
                    dark
                      ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                      : 'border-line bg-white text-ink hover:border-primary hover:text-primary'
                  }`}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
            {to &&
              (dark ? (
                <Link
                  to={to}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-extrabold shadow-sm transition hover:bg-slate-100"
                  style={{ color: accentColor }}
                >
                  {ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <Link to={to} className="link-pill">
                  {ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ))}
          </div>
        </div>

        {asCarousel ? (
          <div ref={trackRef} className="product-row-track mt-4">
            {products.map((p, i) => (
              <div key={p.id} className="product-row-card">
                <ProductCard product={p} priority={i < 6} />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 6} />
            ))}
          </div>
        )}
        </div>
      </div>
    </section>
  )
}

export function CountdownPill({ endsAt, dark }: { endsAt: string; dark: boolean }) {
  const end = new Date(endsAt).getTime()
  const [remaining, setRemaining] = useState(() => Math.max(0, end - Date.now()))
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, end - Date.now())), 1000)
    return () => clearInterval(t)
  }, [end])
  if (remaining <= 0) return null
  const h = Math.floor(remaining / 3600000)
  const m = Math.floor((remaining % 3600000) / 60000)
  const s = Math.floor((remaining % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-extrabold tabular-nums ${
        dark ? 'bg-white text-ink' : 'bg-ink text-white'
      }`}
    >
      Ends in {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  )
}