import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import { CORE_CATEGORIES, getCategoryMeta, normalizeCategorySlug } from '@/lib/categories'

export interface ShopCategoryTile {
  slug: string
  name: string
  to: string
  image?: string | null
  accentColor?: string
}

function placeholderIcon(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) {
    return '<rect x="95" y="105" width="110" height="78" rx="6"/><line x1="150" y1="183" x2="150" y2="205"/><line x1="118" y1="205" x2="182" y2="205"/>'
  }
  if (n.includes('storage') || n.includes('ssd') || n.includes('drive') || n.includes('accessor') || n.includes('network') || n.includes('printer') || n.includes('audio') || n.includes('power')) {
    return '<path d="M150 100 L205 130 V190 L150 220 L95 190 V130 Z"/><path d="M95 130 L150 160 L205 130"/><line x1="150" y1="160" x2="150" y2="220"/>'
  }
  return '<rect x="100" y="115" width="100" height="68" rx="5"/><path d="M85 195 H215 L228 210 H72 Z"/>'
}

function placeholderTile(name: string, accentColor = '#087BFF'): string {
  const icon = placeholderIcon(name)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101820"/><stop offset="1" stop-color="${accentColor}"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><g fill="none" stroke="#ffffff" stroke-opacity="0.65" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${icon}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export default function ShopByCategory({ tiles: tilesProp }: { tiles?: ShopCategoryTile[] }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(true)
  const [activePage, setActivePage] = useState(0)
  const [pages, setPages] = useState(1)
  const [catImages, setCatImages] = useState<Record<string, string>>({})
  const [dbImages, setDbImages] = useState<Record<string, string>>({})

  useEffect(() => {
    if (tilesProp) return
    const supabase = getSupabase()
    if (!supabase) return

    supabase
      .from('categories')
      .select('slug, image_url')
      .eq('is_active', true)
      .then(({ data }) => {
        const map: Record<string, string> = {}
        for (const row of data || []) {
          const r = row as { slug: string; image_url: string | null }
          const norm = normalizeCategorySlug(r.slug)
          if (r.image_url && !map[norm]) map[norm] = r.image_url
        }
        setDbImages(map)
      })

    supabase
      .from('catalogue_products')
      .select('category_slug, image_url')
      .not('image_url', 'is', null)
      .limit(500)
      .then(({ data }) => {
        const map: Record<string, string> = {}
        for (const row of data || []) {
          const r = row as { category_slug: string; image_url: string | null }
          const norm = normalizeCategorySlug(r.category_slug)
          if (norm && r.image_url && !map[norm]) map[norm] = r.image_url
        }
        setCatImages(map)
      })
  }, [tilesProp])

  const tiles: ShopCategoryTile[] =
    tilesProp ??
    CORE_CATEGORIES.map((c) => ({
      slug: c.slug,
      name: c.shortName,
      to: `/shop?category=${c.slug}`,
      image: dbImages[c.slug] || catImages[c.slug] || null,
      accentColor: c.accentColor,
    }))

  const updateScroll = () => {
    const el = trackRef.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setCanLeft(el.scrollLeft > 4)
    setCanRight(el.scrollLeft < max - 4)
    const pageCount = Math.max(1, Math.ceil(el.scrollWidth / el.clientWidth))
    setPages(pageCount)
    setActivePage(Math.min(pageCount - 1, Math.round((el.scrollLeft / (el.scrollWidth || 1)) * pageCount)))
  }

  useEffect(() => {
    updateScroll()
    const el = trackRef.current
    if (!el) return
    el.addEventListener('scroll', updateScroll, { passive: true })
    window.addEventListener('resize', updateScroll)
    return () => {
      el.removeEventListener('scroll', updateScroll)
      window.removeEventListener('resize', updateScroll)
    }
  }, [tiles.length])

  const scrollBy = (dir: number) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: dir * (el.clientWidth * 0.8), behavior: 'smooth' })
  }

  const goToPage = (page: number) => {
    const el = trackRef.current
    if (!el) return
    el.scrollTo({ left: (el.scrollWidth / pages) * page, behavior: 'smooth' })
  }

  if (tiles.length === 0) return null

  return (
    <section className="wrap mt-3 sm:mt-3.5">
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
        {/* Colored Header Bar */}
        <div
          className="flex items-center justify-between px-3.5 py-2 text-white sm:px-4 sm:py-2.5"
          style={{ background: 'linear-gradient(90deg, #101820 0%, #087BFF 100%)' }}
        >
          <span className="font-display text-sm font-extrabold tracking-tight sm:text-base">
            Shop by Category
          </span>
          <Link
            to="/categories"
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-white transition-colors hover:bg-white/25"
          >
            See all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Tile row */}
        <div className="relative p-2.5 sm:p-3.5">
          {canLeft && (
            <button
              type="button"
              onClick={() => scrollBy(-1)}
              aria-label="Scroll categories left"
              className="absolute left-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-md transition-colors hover:border-primary hover:text-primary sm:grid"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {canRight && (
            <button
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Scroll categories right"
              className="absolute right-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-md transition-colors hover:border-primary hover:text-primary sm:grid"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <div
            ref={trackRef}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1"
          >
            {tiles.map((tile) => {
              const meta = getCategoryMeta(tile.slug)
              const fb = placeholderTile(tile.name, tile.accentColor || meta.accentColor)
              return (
                <Link
                  key={tile.slug}
                  to={tile.to}
                  className="group flex w-[calc(100%/3.6)] shrink-0 snap-start flex-col items-center gap-2 sm:w-[calc(100%/6)] lg:w-[116px]"
                  aria-label={tile.name}
                >
                  <span
                    className="aspect-square w-full overflow-hidden rounded-2xl border-2 border-slate-100 bg-slate-50 p-1.5 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-md"
                    style={{ borderColor: undefined }}
                  >
                    <img
                      src={tile.image || fb}
                      alt={tile.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full rounded-xl object-contain transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        if (e.currentTarget.src !== fb) e.currentTarget.src = fb
                      }}
                    />
                  </span>
                  <span className="line-clamp-2 text-center text-[11px] font-bold text-ink transition-colors group-hover:text-primary sm:text-xs">
                    {tile.name}
                  </span>
                </Link>
              )
            })}
          </div>

          {pages > 1 && (
            <div className="mt-2.5 flex items-center justify-center gap-1.5">
              {Array.from({ length: pages }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goToPage(i)}
                  aria-label={`Go to category page ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${i === activePage ? 'w-5 bg-primary' : 'w-1.5 bg-line'}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
