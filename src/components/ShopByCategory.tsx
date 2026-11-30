import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'

// Coordinated brand tints so category circles are recognisable but not identical.
const TILE_TINTS = ['bg-sky-soft', 'bg-tint', 'bg-sky-pale', 'bg-white', 'bg-soft']

export interface ShopCategoryTile {
  slug: string
  name: string
  to: string
  image?: string | null
}

// Starter tiles for Step 2 (fake photos). Replaced by DB categories in Step 4.
const STARTER_TILES: ShopCategoryTile[] = [
  { slug: 'laptops', name: 'Laptops', to: '/shop?category=laptops' },
  { slug: 'desktops', name: 'Desktops & Workstations', to: '/shop?category=desktops' },
  { slug: 'monitors', name: 'Monitors & Displays', to: '/shop?category=monitors' },
  { slug: 'storage-devices', name: 'Storage & SSDs', to: '/shop?category=storage-devices' },
  { slug: 'laptop-bags', name: 'Laptop Bags', to: '/shop?category=laptop-bags' },
  { slug: 'input-devices', name: 'Keyboards & Mice', to: '/shop?category=input-devices' },
  { slug: 'networking', name: 'Networking', to: '/shop?category=networking' },
  { slug: 'accessories', name: 'Accessories', to: '/shop?category=computer-accessories' },
]

// Deterministic navy/blue placeholder (data URL) so a category with no photo
// still shows a clean branded tile with a neutral outline icon. The category
// name is rendered once at the bottom of the tile (never inside the image).
function placeholderIcon(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) {
    // Monitor outline
    return '<rect x="95" y="105" width="110" height="78" rx="6"/><line x1="150" y1="183" x2="150" y2="205"/><line x1="118" y1="205" x2="182" y2="205"/>'
  }
  if (n.includes('storage') || n.includes('ssd') || n.includes('drive') || n.includes('bag') || n.includes('accessor') || n.includes('network') || n.includes('charger') || n.includes('keyboard') || n.includes('mouse')) {
    // Box outline
    return '<path d="M150 100 L205 130 V190 L150 220 L95 190 V130 Z"/><path d="M95 130 L150 160 L205 130"/><line x1="150" y1="160" x2="150" y2="220"/>'
  }
  // Laptop outline (default)
  return '<rect x="100" y="115" width="100" height="68" rx="5"/><path d="M85 195 H215 L228 210 H72 Z"/>'
}

function placeholderTile(name: string): string {
  const icon = placeholderIcon(name)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101820"/><stop offset="1" stop-color="#087BFF"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><g fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${icon}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const FAKE_PHOTOS: Record<string, string> = {
  laptops: placeholderTile('Laptops'),
  desktops: placeholderTile('Desktops'),
  monitors: placeholderTile('Monitors'),
  'storage-devices': placeholderTile('Storage'),
  'laptop-bags': placeholderTile('Laptop Bags'),
  'input-devices': placeholderTile('Keyboards'),
  networking: placeholderTile('Networking'),
  accessories: placeholderTile('Accessories'),
}

export default function ShopByCategory({ tiles: tilesProp }: { tiles?: ShopCategoryTile[] }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(true)
  const [activePage, setActivePage] = useState(0)
  const [pages, setPages] = useState(1)
  const [catImages, setCatImages] = useState<Record<string, string>>({})
  const [dbTiles, setDbTiles] = useState<ShopCategoryTile[] | null>(null)

  // Load categories (with their uploaded image) from the database so the row
  // always reflects what is configured in Admin → Categories.
  useEffect(() => {
    if (tilesProp) return
    const supabase = getSupabase()
    if (!supabase) return
    supabase
      .from('categories')
      .select('slug, name, image_url, parent_id, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        const rows = (data || []) as Array<{ slug: string; name: string; image_url: string | null }>
        if (rows.length > 0) {
          setDbTiles(rows.map((c) => ({ slug: c.slug, name: c.name, to: `/category/${c.slug}`, image: c.image_url })))
        }
      })
  }, [tilesProp])

  const tiles = tilesProp ?? dbTiles ?? STARTER_TILES

  // Pull a real product photo for each category so tiles are never blank.
  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    const slugs = tiles.map((t) => t.slug)
    if (slugs.length === 0) return
    supabase
      .from('catalogue_products')
      .select('category_slug, image_url')
      .in('category_slug', slugs)
      .not('image_url', 'is', null)
      .limit(1000)
      .then(({ data }) => {
        const map: Record<string, string> = {}
        for (const row of data || []) {
          const slug = (row as { category_slug: string }).category_slug
          const img = (row as { image_url: string | null }).image_url
          if (slug && img && !map[slug]) map[slug] = img
        }
        setCatImages(map)
      })
  }, [tiles])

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
    <section className="wrap mt-4">
      <div className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
        {/* Header bar */}
        <Link
          to="/categories"
          className="flex items-center justify-between bg-ink px-4 py-3 text-white transition-colors hover:bg-ink/90"
        >
          <span className="flex items-center gap-2 font-display text-sm font-extrabold sm:text-base">
            Shop by Category
            <ArrowRight className="h-4 w-4" />
          </span>
        </Link>

        {/* Tile row */}
        <div className="relative p-3 sm:p-4">
          {canLeft && (
            <button
              type="button"
              onClick={() => scrollBy(-1)}
              aria-label="Scroll categories left"
              className="absolute left-1 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-md transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {canRight && (
            <button
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Scroll categories right"
              className="absolute right-1 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-md transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <div
            ref={trackRef}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1"
          >
            {tiles.map((tile, i) => (
              <Link
                key={tile.slug}
                to={`/category/${tile.slug}`}
                className="group flex w-[calc(100%/3.25)] shrink-0 snap-start flex-col items-center gap-2 sm:w-[calc(100%/5.5)] lg:w-[132px]"
                aria-label={tile.name}
              >
                <span
                  className={`aspect-square w-full overflow-hidden rounded-full p-1.5 ring-1 ring-line transition-all duration-300 group-hover:scale-105 group-hover:shadow-md ${
                    TILE_TINTS[i % TILE_TINTS.length]
                  }`}
                >
                  <span className="block h-full w-full overflow-hidden rounded-full bg-white">
                    <img
                      src={tile.image || catImages[tile.slug] || FAKE_PHOTOS[tile.slug] || placeholderTile(tile.name)}
                      alt={tile.name}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        const fb = FAKE_PHOTOS[tile.slug] || placeholderTile(tile.name)
                        if (e.currentTarget.src !== fb) e.currentTarget.src = fb
                      }}
                    />
                  </span>
                </span>
                <span className="line-clamp-2 text-center text-[11px] font-bold text-ink group-hover:text-primary sm:text-xs">
                  {tile.name}
                </span>
              </Link>
            ))}
          </div>

          {/* Dots */}
          {pages > 1 && (
            <div className="mt-3 flex items-center justify-center gap-1.5">
              {Array.from({ length: pages }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goToPage(i)}
                  aria-label={`Go to category page ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${i === activePage ? 'w-5 bg-primary' : 'w-2 bg-line'}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}