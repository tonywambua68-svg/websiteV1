import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProductStore } from '@/store/productStore'
import ProductCard from '@/components/ProductCard'
import ProductRow from '@/components/ProductRow/ProductRow'
import type { ProductRowItem } from '@/components/ProductRow/ProductCard'
import type { CatalogueProduct } from '@/lib/domain'
import RecentlyViewed from '@/components/RecentlyViewed'
import ShopByCategory from '@/components/ShopByCategory'
import { getSupabase } from '@/lib/supabase'
import { classifyProduct, COLLECTION_LABELS } from '@/lib/classification'
import BannerSlot from '@/components/BannerSlot'
import {
  Truck,
  CreditCard,
  ShieldCheck,
  Headphones,
  BadgeCheck,
  RotateCcw,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Laptop,
  Briefcase,
  Monitor,
  HardDrive,
  Network,
  Gamepad2,
  Flame,
  Clock,
  Zap,
  ChevronLeft,
} from 'lucide-react'
import { formatKES } from '@/lib/commerce'

const CATEGORY_TILES = [
  { label: 'Laptops', sub: 'HP, Dell, Lenovo, Mac', icon: Laptop, to: '/shop?category=laptops', color: 'bg-blue-50 text-primary' },
  { label: 'Desktops & PCs', sub: 'Towers & All-in-Ones', icon: Briefcase, to: '/shop?category=desktops', color: 'bg-indigo-50 text-indigo-600' },
  { label: 'Monitors', sub: 'FHD & 4K Displays', icon: Monitor, to: '/shop?category=monitors', color: 'bg-sky-50 text-sky-600' },
  { label: 'Storage & SSDs', sub: 'NVMe, SATA & External', icon: HardDrive, to: '/shop?category=storage-devices', color: 'bg-cyan-50 text-cyan' },
  { label: 'Accessories', sub: 'Chargers, Docks, Bags', icon: Network, to: '/shop?category=computer-accessories', color: 'bg-slate-100 text-slate-700' },
  { label: 'Keyboards & Mice', sub: 'Wireless & Mechanical', icon: Gamepad2, to: '/shop?category=input-devices', color: 'bg-amber-50 text-amber' },
]

const TOP_BRANDS = [
  { name: 'HP', slug: 'hp', tag: 'EliteBook, ProBook & ZBook' },
  { name: 'Dell', slug: 'dell', tag: 'Latitude, XPS & Precision' },
  { name: 'Lenovo', slug: 'lenovo', tag: 'ThinkPad & IdeaPad' },
  { name: 'Apple', slug: 'apple', tag: 'MacBook Air & MacBook Pro' },
  { name: 'ASUS', slug: 'asus', tag: 'ZenBook, VivoBook & ROG' },
  { name: 'Acer', slug: 'acer', tag: 'Swift, Aspire & TravelMate' },
]

const PROMO_SLIDES = [
  {
    title: 'High-Performance Laptops in Kenya',
    subtitle: 'Core i5 & i7 EliteBooks, Latitudes & ThinkPads from leading brands, with full specifications listed on every product.',
    cta: 'Explore Laptops',
    link: '/shop?category=laptops',
    badge: 'GENUINE LAPTOPS & ACCESSORIES',
    bg: 'from-slate-900 via-[#101820] to-blue-950',
    accent: 'text-cyan',
  },
  {
    title: 'Business & Student Workstations',
    subtitle: 'Browse brand-new and refurbished business workstations at competitive prices, clearly described before you buy.',
    cta: 'Shop All Products',
    link: '/shop',
    badge: 'BUY WITH CONFIDENCE',
    bg: 'from-blue-950 via-slate-900 to-[#101820]',
    accent: 'text-amber',
  },
]

// Consistent 6-per-row product grid on large desktops.
const PRODUCT_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6'
const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

// Map a real catalogue product to the JSON-driven ProductRow shape (no fabricated data).
function toRowItem(p: CatalogueProduct): ProductRowItem {
  return {
    id: p.id,
    name: p.name,
    price: p.selling_price,
    old_price: p.comparison_price ?? 0,
    rating: (p as { rating?: number }).rating ?? 0,
    reviews: (p as { review_count?: number }).review_count ?? 0,
    image: p.image_url ?? '',
    link: `/product/${p.slug}`,
  }
}

// Image-based category discovery (representative image pulled from live catalogue).
const CATEGORY_CARDS = [
  { slug: 'laptops', name: 'Laptops', desc: 'Business, student & gaming', to: '/shop?category=laptops' },
  { slug: 'desktops', name: 'Desktops & Workstations', desc: 'Towers & all-in-one PCs', to: '/shop?category=desktops' },
  { slug: 'monitors', name: 'Monitors & Displays', desc: 'Full HD, QHD & 4K', to: '/shop?category=monitors' },
  { slug: 'storage-devices', name: 'Storage & SSDs', desc: 'NVMe, SATA & external', to: '/shop?category=storage-devices' },
  { slug: 'computer-accessories', name: 'Accessories', desc: 'Chargers, bags & docks', to: '/shop?category=computer-accessories' },
  { slug: 'input-devices', name: 'Keyboards & Mice', desc: 'Wireless & mechanical', to: '/shop?category=input-devices' },
]

// Per-category product collections rendered on the homepage (only when non-empty).
const COLLECTIONS = [
  { slug: 'laptops', title: 'Featured Laptops', desc: 'Business, student and everyday laptops.', to: '/shop?category=laptops' },
  { slug: 'desktops', title: 'Desktop Computers & Workstations', desc: 'Towers and all-in-one PCs for work and study.', to: '/shop?category=desktops' },
  { slug: 'monitors', title: 'Monitors & Displays', desc: 'Full HD, QHD and 4K screens.', to: '/shop?category=monitors' },
  { slug: 'storage-devices', title: 'Storage & SSDs', desc: 'NVMe, SATA and external storage upgrades.', to: '/shop?category=storage-devices' },
  { slug: 'computer-accessories', title: 'Computer Accessories', desc: 'Chargers, bags, docks and peripherals.', to: '/shop?category=computer-accessories' },
]

// Browse by use — image cards linking into filtered catalogue views.
const USE_CARDS = [
  { slug: 'laptops', name: 'Business Laptops', desc: 'Durable, secure & reliable for the office', to: '/shop?category=laptops&search=business' },
  { slug: 'laptops', name: 'Student Laptops', desc: 'Affordable & portable for study', to: '/shop?category=laptops&search=student' },
  { slug: 'laptops', name: 'Gaming Laptops', desc: 'High performance with dedicated graphics', to: '/shop?search=gaming' },
  { slug: 'desktops', name: 'Workstations', desc: 'Power for creators & engineers', to: '/shop?category=desktops' },
]

export default function Home() {
  const { products, fetchProducts, loading } = useProductStore()
  const [slideIndex, setSlideIndex] = useState(0)
  const [flashSales, setFlashSales] = useState<any[]>([])
  const [campaign, setCampaign] = useState<any | null>(null)
  const [homeSections, setHomeSections] = useState<any[]>([])
  const [bestSellerIds, setBestSellerIds] = useState<string[]>([])
  const [heroBanners, setHeroBanners] = useState<any[]>([])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    const nowIso = new Date().toISOString()
    supabase
      .from('flash_sales')
      .select('*')
      .eq('is_active', true)
      .lte('starts_at', nowIso)
      .gt('ends_at', nowIso)
      .order('created_at', { ascending: false })
      .limit(12)
      .then(({ data }) => setFlashSales(data || []))
    supabase
      .from('campaigns')
      .select('*')
      .eq('is_active', true)
      .lte('starts_at', nowIso)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order('sort_order')
      .limit(1)
      .then(({ data }) => setCampaign(data && data[0] ? data[0] : null))
    supabase
      .from('homepage_sections')
      .select('*')
      .eq('is_visible', true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order('position', { ascending: true })
      .then(({ data }) => setHomeSections(data || []))
    supabase.rpc('bestseller_product_ids', { p_limit: 12 })
      .then(({ data }) => setBestSellerIds((data || []).map((row: any) => row.product_id)))
    supabase
      .from('banners')
      .select('id, title, subtitle, button_label, link, desktop_url, mobile_url, sort_order')
      .eq('placement', 'hero')
      .eq('is_active', true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order('sort_order')
      .then(({ data }) => setHeroBanners(data || []))
  }, [])

  // Unified hero slides: DB banners (admin uploads) rotate automatically; if none
  // exist, the built-in promo slides are used as a fallback.
  type HeroSlide =
    | { kind: 'banner'; id: string; title: string; subtitle: string; button_label: string; link: string; desktop_url: string; mobile_url: string | null }
    | { kind: 'promo'; id: string; badge: string; title: string; subtitle: string; cta: string; link: string; bg: string; accent: string }
  const heroSlides: HeroSlide[] = heroBanners.length > 0
    ? heroBanners.map((b) => ({ kind: 'banner' as const, id: b.id, title: b.title, subtitle: b.subtitle, button_label: b.button_label, link: b.link || '/shop', desktop_url: b.desktop_url, mobile_url: b.mobile_url }))
    : PROMO_SLIDES.map((s, i) => ({ kind: 'promo' as const, id: `promo-${i}`, badge: s.badge, title: s.title, subtitle: s.subtitle, cta: s.cta, link: s.link, bg: s.bg, accent: s.accent }))

  // Automatic hero slider rotation (DB banners + promo fallback)
  useEffect(() => {
    if (heroSlides.length <= 1) return
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % heroSlides.length)
    }, 6000)
    return () => clearInterval(timer)
  }, [heroSlides.length])

  const published = products.filter((p) => p.publication_status === 'published' || p.availability !== 'unavailable')
  const genuineDeals = published.filter((p) => p.comparison_price && p.comparison_price > p.selling_price)
  const deals = genuineDeals.slice(0, 12)
  const featured = published.filter((p) => p.featured).slice(0, 12)
  const newArrivals = [...published]
    .filter((p) => p.published_at)
    .sort((a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime())
    .slice(0, 12)
  const bestsellers = published.filter((p) => bestSellerIds.includes(p.id)).slice(0, 12)

  const collectionsOf = (p: any): string[] => p.collections ?? classifyProduct({ name: p.name, model: p.model, description: p.description, categorySlug: p.category_slug, processor: p.processor_model, ram: p.ram, graphics: p.graphics }).collections
  const mainGroups = [
    { slug: 'laptops', label: 'Laptops' },
    { slug: 'workstations', label: 'Desktops & Workstations' },
    { slug: 'monitors', label: 'Monitors & Displays' },
    { slug: 'tvs-displays', label: 'TVs & Displays' },
    { slug: 'storage-devices', label: 'Storage & SSDs' },
    { slug: 'computer-accessories', label: 'Accessories' },
    { slug: 'networking-equipment', label: 'Networking Equipment' },
  ]
  const collectionGroups = Object.entries(COLLECTION_LABELS).map(([slug, label]) => ({ slug, label }))
  const autoSections = [
    ...mainGroups.map((g) => ({ key: `main-${g.slug}`, title: g.label, subtitle: '', to: `/shop?category=${g.slug}`, items: published.filter((p) => p.category_slug === g.slug) })),
    ...collectionGroups.map((g) => ({ key: `col-${g.slug}`, title: g.label, subtitle: '', to: `/shop?collection=${g.slug}`, items: published.filter((p) => collectionsOf(p).includes(g.slug)) })),
  ].filter((s) => s.items.length >= 3)
  const autoDealSections = [
    ...mainGroups.map((g) => ({ key: `deal-main-${g.slug}`, title: `${g.label} Deals`, to: `/shop?category=${g.slug}&offers=1`, items: genuineDeals.filter((p) => p.category_slug === g.slug) })),
    ...collectionGroups.map((g) => ({ key: `deal-col-${g.slug}`, title: `${g.label} Deals`, to: `/shop?collection=${g.slug}&offers=1`, items: genuineDeals.filter((p) => collectionsOf(p).includes(g.slug)) })),
  ].filter((s) => s.items.length >= 3)

  const byCategory = (slug: string) => published.filter((p) => p.category_slug === slug)
  const repImage = (slug: string) => byCategory(slug).find((p) => p.image_url)?.image_url || PLACEHOLDER

  return (
    <div className="min-h-screen bg-page pb-16">
      {/* 1. FULL-WIDTH HERO BANNER (DB banners auto-rotate; promo fallback) */}
      <section className="wrap pt-4 md:pt-6">
        <div className="relative overflow-hidden rounded-xl border border-line shadow-sm">
          {(heroSlides.length > 0 ? heroSlides[slideIndex % heroSlides.length] : null) && (() => {
            const slide = heroSlides[slideIndex % heroSlides.length]
            if (slide.kind === 'banner') {
              return (
                <Link to={slide.link} className="relative block min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] w-full">
                  <picture>
                    {slide.mobile_url && <source media="(max-width: 640px)" srcSet={slide.mobile_url} />}
                    <img src={slide.desktop_url} alt={slide.title || 'OREMITECH promotion'} className="h-full w-full object-cover" />
                  </picture>
                  {(slide.title || slide.button_label) && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/30 p-4 text-center text-white">
                      {slide.title && <p className="font-display text-xl font-extrabold sm:text-3xl lg:text-4xl">{slide.title}</p>}
                      {slide.subtitle && <p className="max-w-xl text-xs sm:text-sm text-slate-200">{slide.subtitle}</p>}
                      {slide.button_label && (
                        <span className="mt-1 rounded-lg bg-white px-3 py-1.5 text-[11px] font-extrabold text-primary">{slide.button_label}</span>
                      )}
                    </div>
                  )}
                </Link>
              )
            }
            return (
              <div className={`p-6 sm:p-10 lg:p-12 text-white min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] flex flex-col justify-center bg-gradient-to-r ${slide.bg}`}>
                <div className="max-w-2xl">
                  <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider backdrop-blur ${slide.accent}`}>
                    <Sparkles className="h-3.5 w-3.5" />
                    {slide.badge}
                  </span>
                  <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl md:text-4xl lg:text-5xl">
                    {slide.title}
                  </h1>
                  <p className="mt-3 max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
                    {slide.subtitle}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Link to={slide.link} className="btn btn-primary !h-11 px-6 text-sm font-bold shadow-lg">
                      {slide.cta} <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link to="/shop" className="btn btn-light !h-11 px-6 text-sm font-semibold">
                      All Products
                    </Link>
                    <Link to="/shop?offers=1" className="btn btn-light !h-11 px-6 text-sm font-semibold">
                      View Tech Deals
                    </Link>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Slider Controls (auto-rotating) */}
          {heroSlides.length > 1 && (
            <div className="absolute bottom-4 right-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev === 0 ? heroSlides.length - 1 : prev - 1))}
                className="grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex gap-1.5">
                {heroSlides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    className={`h-2 rounded-full transition-all ${idx === slideIndex % heroSlides.length ? 'w-6 bg-primary' : 'w-2 bg-white/40'}`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % heroSlides.length)}
                className="grid h-8 w-8 place-items-center rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
                aria-label="Next slide"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Slim full-width assurance strip (replaces the old right-side panel) */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 shadow-xs">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-ink">Verified Specifications</p>
              <p className="text-[11px] text-muted">Clear details on every product</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 shadow-xs">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
              <Truck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-ink">Delivery at Checkout</p>
              <p className="text-[11px] text-muted">See options for your location</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-line bg-white px-4 py-3 shadow-xs">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-success">
              <Headphones className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-ink">Customer Support</p>
              <p className="text-[11px] text-muted">Helpful pre &amp; post-sale help</p>
            </div>
          </div>
        </div>
      </section>

      {/* SHOP BY CATEGORY TILE ROW (Step 2 preview — fake data) */}
      <ShopByCategory />

      {/* CAMPAIGN BANNER (DB-driven, only when an active campaign exists) */}
      {campaign && (
        <section className="wrap mt-4">
          <Link
            to={campaign.href || '/shop?offers=1'}
            className="block overflow-hidden rounded-xl border border-line bg-gradient-to-r from-slate-900 to-blue-950 p-6 text-white shadow-sm transition hover:shadow-md"
          >
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan">Featured Campaign</p>
            <h2 className="mt-1 font-display text-xl font-extrabold sm:text-2xl">{campaign.name}</h2>
            {campaign.description && <p className="mt-1 max-w-2xl text-sm text-slate-300">{campaign.description}</p>}
            <span className="btn btn-primary mt-4 !h-10 text-xs font-bold">Shop now →</span>
          </Link>
        </section>
      )}

      {/* FLASH SALES (DB-driven, only when active sales exist) */}
      {flashSales.length > 0 && (
        <section className="wrap mt-8">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink sm:text-xl">
                <Zap className="h-5 w-5 text-error" /> Flash Sales
              </h2>
              <p className="text-xs text-muted">Limited-time prices while the timer runs.</p>
            </div>
            <Link to="/shop?offers=1" className="link-pill">
              All offers →
            </Link>
          </div>
          <div className={`mt-4 ${PRODUCT_GRID}`}>
            {flashSales.map((f) => {
              const p = products.find((x) => x.id === f.product_id)
              if (!p) return null
              const off = p.selling_price > 0 ? Math.round(((p.selling_price - f.promo_price) / p.selling_price) * 100) : 0
              return (
                <div key={f.id} className="market-card group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-xs">
                  <Link to={`/product/${p.slug}`} className="relative block aspect-square border-b border-line bg-white p-3">
                    <img
                      src={p.image_url || PLACEHOLDER}
                      alt={p.name}
                      loading="lazy"
                      className="h-full w-full object-contain"
                      onError={(e) => {
                        e.currentTarget.src = PLACEHOLDER
                      }}
                    />
                    {off > 0 && (
                      <span className="absolute left-2 top-2 rounded bg-error px-1.5 py-0.5 text-[10px] font-extrabold text-white">-{off}%</span>
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col gap-1.5 p-3">
                    <Link to={`/product/${p.slug}`} className="line-clamp-2 min-h-[2.4em] text-xs font-semibold text-ink hover:text-primary">
                      {p.name}
                    </Link>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-base font-extrabold text-ink">{formatKES(f.promo_price)}</span>
                      {off > 0 && <span className="text-[11px] text-muted line-through">{formatKES(p.selling_price)}</span>}
                    </div>
                    <Countdown endsAt={f.ends_at} />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* ADMIN-MANAGED HOMEPAGE SECTIONS (DB-driven, honour visibility + schedule) */}
      {homeSections.map((section) => (
        <HomeSection key={section.id} section={section} products={published} />
      ))}

      {/* AUTOMATIC COLLECTIONS (deterministic classification, hide empty) */}
      {autoSections.map((section) => (
        <div key={section.key} className="wrap mt-8">
          <ProductRow config={{ title: section.title, subtitle: section.subtitle, color: 'blue', see_all_link: section.to, products: section.items.slice(0, 12).map(toRowItem) }} />
        </div>
      ))}
      {autoDealSections.map((section) => (
        <div key={section.key} className="wrap mt-8">
          <ProductRow config={{ title: section.title, subtitle: 'Genuine reference-price reductions only.', color: 'green', see_all_link: section.to, products: section.items.slice(0, 12).map(toRowItem) }} />
        </div>
      ))}
      {bestsellers.length >= 3 && (
        <div className="wrap mt-8">
          <ProductRow config={{ title: 'Bestsellers', subtitle: 'Based on actual completed orders.', color: 'blue', see_all_link: '/shop?sort=bestselling', products: bestsellers.map(toRowItem) }} />
        </div>
      )}
      {newArrivals.length >= 3 && (
        <div className="wrap mt-8">
          <ProductRow config={{ title: 'New Arrivals', subtitle: 'Recently published products.', color: 'green', see_all_link: '/shop?sort=newest', products: newArrivals.map(toRowItem) }} />
        </div>
      )}

      {/* PRODUCT ROWS (real catalogue data, horizontal scroll) */}
      {deals.length >= 3 && (
        <div className="wrap mt-10">
          <ProductRow
            config={{
              title: 'Deals & Discounts',
              subtitle: 'Top tech at reduced prices — limited stock.',
              color: 'blue',
              see_all_link: '/shop?offers=1',
              products: deals.map(toRowItem),
            }}
          />
        </div>
      )}

      {(featured.length > 0 || newArrivals.length > 0) && (
        <div className="wrap mt-6">
          <ProductRow
            config={{
              title: 'Featured Products',
              subtitle: 'Handpicked laptops, SSDs and monitors.',
              color: 'green',
              see_all_link: '/shop?featured=1',
              products: (featured.length > 0 ? featured : newArrivals).map(toRowItem),
            }}
          />
        </div>
      )}

      <div className="wrap mt-4"><BannerSlot placement="home" /></div>

      {/* 2. POPULAR CATEGORIES (repositioned below the hero) */}
      <section className="wrap mt-8">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-ink">Popular Categories</h2>
            <p className="text-xs text-muted">Browse computers, parts, and electronics by category.</p>
          </div>
          <Link to="/shop" className="link-pill">
            All categories →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORY_CARDS.map((cat) => (
            <Link
              key={cat.slug}
              to={cat.to}
              className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary hover:shadow-md"
            >
              <div className="aspect-[4/3] w-full overflow-hidden border-b border-line bg-slate-50">
                <img
                  src={repImage(cat.slug)}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    e.currentTarget.src = PLACEHOLDER
                  }}
                />
              </div>
              <div className="p-3">
                <p className="font-display text-xs font-bold text-ink group-hover:text-primary">{cat.name}</p>
                <p className="mt-0.5 text-[10px] text-muted line-clamp-1">{cat.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. TODAY'S FLASH DEALS (Jumia / Amazon Explosive Deals Section) */}
      {deals.length >= 3 && (
        <section className="wrap mt-10">
          <div className="rounded-xl border border-line bg-white shadow-sm overflow-hidden">
            {/* Header banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-red-600 to-amber-600 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-white animate-pulse" />
                <h2 className="font-display text-base font-extrabold uppercase tracking-wide">
                  Today&rsquo;s Tech Deals &amp; Discounts
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden sm:flex items-center gap-1.5 text-xs font-semibold bg-black/20 px-2.5 py-1 rounded">
                  <Clock className="h-3.5 w-3.5" /> Verified Prices in KSh
                </span>
                <Link to="/shop?offers=1" className="link-pill">
                  See all deals →
                </Link>
              </div>
            </div>

            {/* Deals Grid */}
            <div className="p-4 bg-slate-50/50">
              <div className={PRODUCT_GRID}>
                {deals.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. CATEGORY COLLECTIONS (real published products, 6-col grid) */}
      {COLLECTIONS.map((col) => {
        const items = byCategory(col.slug).slice(0, 12)
        if (items.length === 0) return null
        return (
          <section key={col.slug} className="wrap mt-10">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-ink">{col.title}</h2>
                <p className="text-xs text-muted">{col.desc}</p>
              </div>
              <Link to={col.to} className="link-pill">
                View all →
              </Link>
            </div>
            <div className={`mt-4 ${PRODUCT_GRID}`}>
              {items.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )
      })}

      {/* 5. NEW ARRIVALS */}
      {newArrivals.length > 0 && (
        <section className="wrap mt-10">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-ink">New Arrivals</h2>
              <p className="text-xs text-muted">Recently added to our product catalogue.</p>
            </div>
            <Link to="/shop?sort=newest" className="link-pill">
              View newest →
            </Link>
          </div>

          <div className={`mt-4 ${PRODUCT_GRID}`}>
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* BROWSE BY USE */}
      <section className="wrap mt-10">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-ink">Browse by Use</h2>
            <p className="text-xs text-muted">Find the right device for how you work and study.</p>
          </div>
          <Link to="/shop" className="link-pill">
            Shop all →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {USE_CARDS.map((u) => (
            <Link
              key={u.name}
              to={u.to}
              className="group flex items-center gap-3 rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-slate-50">
                <img
                  src={repImage(u.slug)}
                  alt={u.name}
                  loading="lazy"
                  className="h-full w-full object-contain p-1"
                  onError={(e) => {
                    e.currentTarget.src = PLACEHOLDER
                  }}
                />
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-ink group-hover:text-primary">{u.name}</p>
                <p className="mt-0.5 text-[11px] text-muted line-clamp-2">{u.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. SHOP BY TOP BRANDS */}
      <section className="wrap mt-12">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-ink">Shop by Brand</h2>
            <p className="text-xs text-muted">Leading enterprise and consumer electronics manufacturers.</p>
          </div>
          <Link to="/shop" className="link-pill">
            All brands →
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {TOP_BRANDS.map((b) => (
            <Link
              key={b.slug}
              to={`/shop?brand=${b.slug}`}
              className="flex items-center justify-between rounded-xl border border-line bg-white p-3.5 shadow-xs transition hover:border-primary hover:shadow-sm"
            >
              <div>
                <p className="font-display text-sm font-bold text-ink">{b.name}</p>
                <p className="text-[10px] text-muted">{b.tag}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </Link>
          ))}
        </div>
      </section>

      {/* Recently Viewed Products */}
      <RecentlyViewed />

      {/* EDUCATIONAL / BUYING GUIDES */}
      <section className="wrap mt-14">
        <div className="rounded-xl border border-line bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-ink">Learn &amp; Buy Smarter</h2>
              <p className="mt-1 text-xs text-muted">
                Guides and answers to help you choose the right laptop, storage and accessories.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/laptop-finder" className="btn btn-primary !h-10 text-xs font-bold">
                Laptop Finder
              </Link>
              <Link to="/blog" className="btn btn-primary !h-10 text-xs font-bold">
                Visit the Blog
              </Link>
              <Link to="/faq" className="btn btn-outline !h-10 text-xs font-bold">
                Buying FAQs
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. WHY CHOOSE OREMITECH (Trust & Guarantee Cards) */}
      <section className="wrap mt-14">
        <div className="rounded-xl border border-line bg-white p-6 sm:p-8 shadow-sm">
          <div className="text-center max-w-xl mx-auto mb-8">
            <h2 className="font-display text-xl font-bold text-ink">Why Buy From OREMITECH?</h2>
            <p className="text-xs text-muted mt-1">
              Kenyan technology marketplace committed to verified hardware specifications and transparent pricing.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary">
                <BadgeCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">Verified Specifications</h3>
                <p className="mt-1 text-xs text-muted leading-relaxed">
                  Each listing shows the processor, memory, storage and other specifications provided for that product, so you can compare with confidence.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                <Truck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">Delivery Options at Checkout</h3>
                <p className="mt-1 text-xs text-muted leading-relaxed">
                  Enter your county, town and address at checkout to see the delivery options and any applicable charges for your location before you pay.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-success">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">Clear Order Tracking</h3>
                <p className="mt-1 text-xs text-muted leading-relaxed">
                  Follow your order from confirmation through to delivery using your order number and phone number on our order tracking page.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function HomeSection({ section, products }: { section: any; products: any[] }) {
  const selected: any[] = (section.product_ids || [])
    .map((id: string) => products.find((p) => p.id === id))
    .filter(Boolean)
  // Auto-fill when no explicit products are chosen: fall back to newest published.
  const items = (selected.length > 0 ? selected : products).slice(0, section.max_products || 12)
  if (items.length === 0 && !section.banner_image) return null

  const scrollerRef = useRef<HTMLDivElement>(null)
  const scrollBy = (dir: number) => {
    scrollerRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' })
  }

  return (
    <section className="wrap mt-10">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-ink">{section.title}</h2>
          {section.subtitle && <p className="text-xs text-muted">{section.subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {section.layout === 'carousel' && items.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink hover:border-primary hover:text-primary"
                aria-label="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-ink hover:border-primary hover:text-primary"
                aria-label="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
          {section.banner_link && (
            <Link to={section.banner_link} className="link-pill">
              {section.cta_text || 'View all →'}
            </Link>
          )}
        </div>
      </div>

      {section.banner_image && (
        <Link
          to={section.banner_link || '/shop'}
          className="mt-4 block overflow-hidden rounded-xl border border-line shadow-xs"
        >
          <img src={section.banner_image} alt={section.title} loading="lazy" className="max-h-64 w-full object-cover" />
        </Link>
      )}

      {section.layout === 'carousel' ? (
        <div ref={scrollerRef} className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2">
          {items.map((product) => (
            <div key={product.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[16.666%]">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      ) : (
        <div className={`mt-4 ${PRODUCT_GRID}`}>
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  )
}

function Countdown({ endsAt }: { endsAt: string }) {
  const end = new Date(endsAt).getTime()
  const [remaining, setRemaining] = useState(() => Math.max(0, end - Date.now()))
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, end - Date.now())), 1000)
    return () => clearInterval(t)
  }, [end])
  if (remaining <= 0) return <span className="text-[11px] font-bold text-error">Offer ended</span>
  const h = Math.floor(remaining / 3600000)
  const m = Math.floor((remaining % 3600000) / 60000)
  const s = Math.floor((remaining % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink">
      <Clock className="h-3.5 w-3.5 text-error" />
      Ends in {pad(h)}:{pad(m)}:{pad(s)}
    </span>
  )
}
