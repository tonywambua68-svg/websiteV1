import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'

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
// still shows a clean branded tile with its name, never a grey "Laptop" box.
function placeholderTile(name: string): string {
  const label = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101820"/><stop offset="1" stop-color="#087BFF"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><text x="150" y="158" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text></svg>`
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

export default function ShopByCategory({ tiles = STARTER_TILES }: { tiles?: ShopCategoryTile[] }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(true)
  const [activePage, setActivePage] = useState(0)
  const [pages, setPages] = useState(1)
  const [catImages, setCatImages] = useState<Record<string, string>>({})

  // Pull a real product photo for each category so tiles are never blank.
  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    const slugs = tiles.map((t) => t.slug)
    if (slugs.length === 0) return
    supabase
      .from('products')
      .select('category_slug, image_url')
      .eq('publication_status', 'published')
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
              className="absolute left-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-md transition-colors hover:border-primary hover:text-primary lg:grid"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {canRight && (
            <button
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Scroll categories right"
              className="absolute right-1 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-md transition-colors hover:border-primary hover:text-primary lg:grid"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}

          <div
            ref={trackRef}
            className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-1"
          >
            {tiles.map((tile) => (
              <Link
                key={tile.slug}
                to={`/category/${tile.slug}`}
                className="group relative aspect-square w-[calc(100%/2.5)] shrink-0 snap-start overflow-hidden rounded-xl sm:w-[calc(100%/4.25)] lg:w-[150px]"
                aria-label={tile.name}
              >
                <img
                  src={tile.image || catImages[tile.slug] || FAKE_PHOTOS[tile.slug] || placeholderTile(tile.name)}
                  alt={tile.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    const fb = FAKE_PHOTOS[tile.slug] || placeholderTile(tile.name)
                    if (e.currentTarget.src !== fb) e.currentTarget.src = fb
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <span className="absolute bottom-2 left-2 right-2 line-clamp-2 text-xs font-extrabold text-white drop-shadow sm:text-[13px]">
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