import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import ProductCard from '@/components/ProductCard'
import type { CatalogueProduct } from '@/lib/domain'

type Accent = 'blue' | 'amber' | 'neutral'
type Tone = 'white' | 'blue' | 'pale' | 'neutral' | 'tint' | 'deals'

const ACCENT: Record<Accent, { bar: string }> = {
  blue: { bar: 'bg-primary' },
  amber: { bar: 'bg-amber' },
  neutral: { bar: 'bg-ink' },
}

// Coordinated section backgrounds. Product cards stay white so they always
// contrast against the tinted panel behind them.
const TONE: Record<Tone, { panel: string; border: string; divider: string }> = {
  white: { panel: 'bg-white', border: 'border-line', divider: 'border-line' },
  blue: { panel: 'bg-sky-soft', border: 'border-primary/15', divider: 'border-primary/15' },
  pale: { panel: 'bg-sky-pale', border: 'border-primary/20', divider: 'border-primary/20' },
  neutral: { panel: 'bg-soft', border: 'border-line', divider: 'border-line' },
  tint: { panel: 'bg-tint', border: 'border-ink/10', divider: 'border-ink/10' },
  deals: { panel: 'bg-soft', border: 'border-amber/40', divider: 'border-amber/30' },
}

interface ProductSectionProps {
  title: string
  subtitle?: string
  to?: string
  ctaLabel?: string
  products: CatalogueProduct[]
  accent?: Accent
  tone?: Tone
  carousel?: boolean
  className?: string
  headerExtra?: ReactNode
}

export default function ProductSection({
  title,
  subtitle,
  to,
  ctaLabel = 'View all',
  products,
  accent = 'blue',
  tone = 'white',
  carousel = true,
  className = '',
  headerExtra,
}: ProductSectionProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const scrollBy = (dir: number) => {
    const el = trackRef.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  if (products.length === 0) return null

  const bar = ACCENT[accent].bar
  const t = TONE[tone]
  // Few products: use a tidy grid (no half-empty carousel track). Enough
  // products: horizontal carousel with working prev/next controls.
  const asCarousel = carousel && products.length > 6
  const showArrows = asCarousel
  // 1–3 items span the row evenly; 4–6 use the standard 6-up grid.
  const gridClass =
    products.length <= 3
      ? 'grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4'
      : 'grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4 lg:grid-cols-6'

  return (
    <section className={`wrap mt-8 ${className}`}>
      <div className={`overflow-hidden rounded-xl border shadow-xs ${t.panel} ${t.border}`}>
        <div className={`flex items-center justify-between gap-3 border-b px-3 py-3 sm:px-4 ${t.divider}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={`h-6 w-1.5 shrink-0 rounded-full ${bar}`} aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-extrabold text-ink sm:text-lg">{title}</h2>
              {subtitle && <p className="truncate text-[11px] text-muted sm:text-xs">{subtitle}</p>}
            </div>
            {headerExtra}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {showArrows && (
              <>
                <button
                  type="button"
                  onClick={() => scrollBy(-1)}
                  aria-label={`Scroll ${title} left`}
                  className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-primary hover:text-primary"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollBy(1)}
                  aria-label={`Scroll ${title} right`}
                  className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-primary hover:text-primary"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
            {to && (
              <Link to={to} className="link-pill">
                {ctaLabel} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {asCarousel ? (
          <div ref={trackRef} className="product-row-track p-3 sm:p-4">
            {products.map((p) => (
              <div key={p.id} className="product-row-card">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        ) : (
          <div className={gridClass}>
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}