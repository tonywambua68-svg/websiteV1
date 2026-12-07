import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProductStore } from '@/store/productStore'
import type { CatalogueProduct } from '@/lib/domain'
import RecentlyViewed from '@/components/RecentlyViewed'
import ShopByCategory from '@/components/ShopByCategory'
import HeroSlider from '@/components/HeroSlider'
import CollectionSection, { CountdownPill } from '@/components/CollectionSection'
import BrandStrip from '@/components/BrandStrip'
import { getSupabase } from '@/lib/supabase'
import { Truck, ShieldCheck, BadgeCheck, ChevronRight, Zap, CreditCard } from 'lucide-react'
import { formatKES } from '@/lib/commerce'
import { CORE_CATEGORIES, normalizeCategorySlug } from '@/lib/categories'

const C = {
  white: '#FFFFFF',
  blue: '#EFF6FF',
  pale: '#EAF2FF',
  neutral: '#F8FAFC',
  tint: '#E9EEF6',
  navy: '#101828',
  electric: '#087BFF',
  amber: '#F59E0B',
  jumiaBg: '#F1F1F2',
  jumiaCard: '#FFFFFF',
  jumiaBorder: '#E0E0E0',
}

const TOP_BRANDS = [
  { name: 'HP', slug: 'hp', tag: 'EliteBook, ProBook & ZBook' },
  { name: 'Dell', slug: 'dell', tag: 'Latitude, XPS & Precision' },
  { name: 'Lenovo', slug: 'lenovo', tag: 'ThinkPad & IdeaPad' },
  { name: 'Apple', slug: 'apple', tag: 'MacBook Air & MacBook Pro' },
  { name: 'ASUS', slug: 'asus', tag: 'ZenBook, VivoBook & ROG' },
  { name: 'Acer', slug: 'acer', tag: 'Swift, Aspire & TravelMate' },
]

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

const CATEGORY_CARDS = [
  { slug: 'laptops', name: 'Laptops', desc: 'Business, student & gaming', to: '/shop?category=laptops', image: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=600&h=400&fit=crop' },
  { slug: 'desktops', name: 'Desktops & Workstations', desc: 'Towers & all-in-one PCs', to: '/shop?category=desktops', image: 'https://images.unsplash.com/photo-1526336618465-29325072796e?w=600&h=400&fit=crop' },
  { slug: 'monitors', name: 'Monitors & Displays', desc: 'Full HD, QHD & 4K', to: '/shop?category=monitors', image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600&h=400&fit=crop' },
  { slug: 'storage-devices', name: 'Storage & SSDs', desc: 'NVMe, SATA & external', to: '/shop?category=storage-devices', image: 'https://images.unsplash.com/photo-1591447883140-5e24bf4d4383?w=600&h=400&fit=crop' },
  { slug: 'computer-accessories', name: 'Accessories', desc: 'Chargers, bags & docks', to: '/shop?category=computer-accessories', image: 'https://images.unsplash.com/photo-1588977373148-f26929ba35cf?w=600&h=400&fit=crop' },
  { slug: 'input-devices', name: 'Keyboards & Mice', desc: 'Wireless & mechanical', to: '/shop?category=input-devices', image: 'https://images.unsplash.com/photo-1587829741301-dc798b93a407?w=600&h=400&fit=crop' },
]

/**
 * Dedup filter: returns products not already seen, and adds new ones to the seen set.
 * Ensures the same product never appears in two different homepage sections.
 */
function dedupSection(items: CatalogueProduct[], seen: Set<string>, max: number): CatalogueProduct[] {
  const result: CatalogueProduct[] = []
  for (const p of items) {
    if (result.length >= max) break
    if (seen.has(p.id)) continue
    seen.add(p.id)
    result.push(p)
  }
  return result
}

export default function Home() {
  const { products, fetchProducts, loading } = useProductStore()
  const [flashSales, setFlashSales] = useState<any[]>([])
  const [homeSections, setHomeSections] = useState<any[]>([])
  const [bestSellerIds, setBestSellerIds] = useState<string[]>([])
  const [collections, setCollections] = useState<
    Array<{ id: string; name: string; slug: string; description: string; image_url: string | null; sort_order: number; is_active: boolean }>
  >([])
  const [activeCatSlug, setActiveCatSlug] = useState<string>('laptops')

  useEffect(() => {
    fetchProducts({ pageSize: 120 })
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
      .from('homepage_sections')
      .select('*')
      .eq('is_visible', true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order('position', { ascending: true })
      .then(({ data }) => setHomeSections(data || []))
    supabase.rpc('bestseller_product_ids', { p_limit: 12 }).then(({ data }) => setBestSellerIds((data || []).map((row: any) => row.product_id)))
    supabase
      .from('product_collections')
      .select('id, name, slug, description, image_url, sort_order, is_active')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) =>
        setCollections(
          (data || []).map((c: any) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            description: c.description,
            image_url: c.image_url,
            sort_order: c.sort_order,
            is_active: c.is_active,
          })),
        ),
      )
  }, [])

  const published = useMemo(
    () => products.filter((p) => p.publication_status === 'published' || p.availability !== 'unavailable'),
    [products],
  )

  const genuineDeals = published.filter((p) => p.comparison_price && p.comparison_price > p.selling_price)
  const featured = published.filter((p) => p.featured)
  const newArrivals = [...published]
    .filter((p) => p.published_at)
    .sort((a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime())
  const bestsellers = published.filter((p) => bestSellerIds.includes(p.id))

  const seen = new Set<string>()
  const deals = dedupSection(genuineDeals, seen, 12)
  const featuredItems = dedupSection(featured, seen, 12)
  const newArrivalItems = dedupSection(newArrivals, seen, 12)
  const bestsellerItems = dedupSection(bestsellers, seen, 12)

  // Canonical clean category sections with vibrant, theme-consistent colored titles
  const byCategory = (slug: string) =>
    published.filter((p) => normalizeCategorySlug(p.category_slug) === slug)

  const categorySections = CORE_CATEGORIES.map((cat) => ({
    key: cat.slug,
    title: cat.name,
    shortName: cat.shortName,
    description: cat.description,
    to: `/shop?category=${cat.slug}`,
    accentColor: cat.accentColor,
    headerGradient: cat.accentBg,
    items: dedupSection(byCategory(cat.slug), seen, 10),
  })).filter((s) => s.items.length > 0)

  // Track which category section is currently visible as user scrolls
  useEffect(() => {
    if (categorySections.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const slug = entry.target.getAttribute('data-cat-slug')
            if (slug) setActiveCatSlug(slug)
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.05 },
    )
    for (const s of categorySections) {
      const el = document.getElementById(`cat-section-${s.key}`)
      if (el) {
        el.setAttribute('data-cat-slug', s.key)
        observer.observe(el)
      }
    }
    return () => observer.disconnect()
  }, [categorySections.length])

  const collectionSections = collections
    .map((g) => ({
      key: g.slug,
      title: g.name,
      to: `/shop?collection=${g.slug}`,
      items: dedupSection(
        published.filter((p) => Array.isArray(p.collections) && p.collections.includes(g.name)),
        seen,
        8,
      ),
    }))
    .filter((s) => s.items.length > 0)

  const repImage = (slug: string) =>
    published.find((p) => normalizeCategorySlug(p.category_slug) === slug && p.image_url)?.image_url || PLACEHOLDER

  const scrollToCategory = (slug: string) => {
    setActiveCatSlug(slug)
    const el = document.getElementById(`cat-section-${slug}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="min-h-screen bg-[#F1F1F2] pb-20 sm:pb-16">
      {/* 1. HERO */}
      <HeroSlider />

      {/* 2. SLIM ASSURANCE STRIP (Jumia / AliExpress Trust Bar) */}
      <div className="wrap mt-4">
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-line bg-white p-3 shadow-xs sm:grid-cols-4 sm:gap-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-ink">Verified Tech Specs</p>
              <p className="truncate text-[10px] text-muted">Honest hardware details</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-emerald-50 text-success">
              <Truck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-ink">Nationwide Delivery</p>
              <p className="truncate text-[10px] text-muted">Rates shown at checkout</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <CreditCard className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-ink">M-PESA &amp; COD</p>
              <p className="truncate text-[10px] text-muted">Transparent KSh checkout</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cyan/10 text-sky-700">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-ink">Order Tracking</p>
              <p className="truncate text-[10px] text-muted">Live updates per order</p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. SHOP BY CATEGORY */}
      <ShopByCategory />

      {/* Loading skeleton */}
      {loading && products.length === 0 && <HomeSkeleton />}

      {/* 4. TODAY'S TECH DEALS */}
      {deals.length >= 3 && (
        <CollectionSection
          title="Today's Tech Deals"
          subtitle="Genuine reference-price reductions only."
          to="/shop?offers=1"
          ctaLabel="See all deals"
          products={deals}
          background={C.navy}
          headerGradient="linear-gradient(90deg, #101820 0%, #DC2626 100%)"
          accentColor={C.amber}
        />
      )}

      {/* 5. FEATURED PRODUCTS */}
      <CollectionSection
        title="Featured Products"
        subtitle="Handpicked laptops, desktops, monitors and SSDs."
        to="/shop?featured=1"
        products={featuredItems.length > 0 ? featuredItems : newArrivalItems}
        background={C.white}
        headerGradient="linear-gradient(90deg, #101820 0%, #087BFF 100%)"
        accentColor={C.electric}
      />

      {/* 6. NEW ARRIVALS */}
      {newArrivalItems.length > 0 && (
        <CollectionSection
          title="New Arrivals"
          subtitle="Recently added to our catalogue."
          to="/shop?sort=newest"
          products={newArrivalItems}
          background={C.white}
          headerGradient="linear-gradient(90deg, #0C4A6E 0%, #00C8E8 100%)"
          accentColor={C.electric}
        />
      )}

      {/* 7. BESTSELLERS */}
      {bestsellerItems.length >= 3 && (
        <CollectionSection
          title="Bestsellers"
          subtitle="Based on actual completed orders."
          to="/shop?sort=bestselling"
          products={bestsellerItems}
          background={C.white}
          headerGradient="linear-gradient(90deg, #101820 0%, #1D4ED8 100%)"
          accentColor={C.electric}
        />
      )}

      {/* 8. STICKY SCROLLING CATEGORY JUMP BAR (colorful active category title while scrolling) */}
      {categorySections.length > 0 && (
        <div className="sticky top-[140px] md:top-[140px] z-30 mt-6 border-y border-line bg-white/95 backdrop-blur-md shadow-xs">
          <div className="wrap flex items-center gap-2 overflow-x-auto no-scrollbar py-2.5">
            <span className="shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              Browse:
            </span>
            {categorySections.map((sec) => {
              const active = activeCatSlug === sec.key
              return (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => scrollToCategory(sec.key)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all whitespace-nowrap ${
                    active ? 'text-white shadow-sm scale-[1.02]' : 'border border-line bg-page text-ink hover:border-primary/40'
                  }`}
                  style={active ? { background: sec.headerGradient } : undefined}
                >
                  {sec.shortName}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 9. CATEGORY SECTIONS — each with clean colored gradient title header */}
      {categorySections.map((section) => (
        <CollectionSection
          key={section.key}
          id={`cat-section-${section.key}`}
          title={section.title}
          subtitle={section.description}
          to={section.to}
          products={section.items}
          background={C.white}
          headerGradient={section.headerGradient}
          accentColor={section.accentColor}
          layout="carousel"
        />
      ))}

      {/* 10. COLLECTION SECTIONS */}
      {collectionSections.map((section, i) => (
        <CollectionSection
          key={section.key}
          title={section.title}
          to={section.to}
          products={section.items}
          background={C.white}
          headerGradient={
            i % 2 === 0
              ? 'linear-gradient(90deg, #101820 0%, #087BFF 100%)'
              : 'linear-gradient(90deg, #0F172A 0%, #0284C7 100%)'
          }
          accentColor={C.electric}
          layout="carousel"
        />
      ))}

      {/* 11. ADMIN-MANAGED SECTIONS */}
      {homeSections.map((section) => {
        const selected: CatalogueProduct[] = (section.product_ids || [])
          .map((id: string) => published.find((p) => p.id === id))
          .filter(Boolean) as CatalogueProduct[]
        const deduped = dedupSection(selected, seen, section.max_products || 12)
        const items = deduped.slice(0, section.max_products || 12)
        if (items.length === 0 && !section.banner_image) return null
        return (
          <div key={section.id}>
            {section.banner_image && section.layout === 'banner' && (
              <div className="wrap mt-6">
                <Link to={section.banner_link || '/shop'} className="block overflow-hidden rounded-xl border border-line shadow-xs">
                  <img src={section.banner_image} alt={section.title} loading="lazy" className="max-h-72 w-full object-cover" />
                </Link>
              </div>
            )}
            <CollectionSection
              title={section.title}
              subtitle={section.subtitle ?? undefined}
              to={section.banner_link ?? undefined}
              ctaLabel={section.cta_text || 'See all'}
              products={items}
              background={section.background_color || C.white}
              headingColor={section.heading_color || undefined}
              textColor={section.text_color || undefined}
              accentColor={section.accent_color || C.electric}
              layout={section.layout === 'grid' ? 'grid' : 'carousel'}
            />
          </div>
        )
      })}

      {/* 12. POPULAR CATEGORIES GRID (canonical core categories only — no broken slugs) */}
      <section className="wrap mt-8">
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
          <div
            className="flex items-center justify-between gap-3 px-4 py-3 text-white"
            style={{ background: 'linear-gradient(90deg, #101820 0%, #087BFF 100%)' }}
          >
            <div>
              <h2 className="font-display text-base font-extrabold sm:text-lg">Popular Categories</h2>
              <p className="text-[11px] text-white/85">Browse computers, parts, and electronics by category.</p>
            </div>
            <Link to="/categories" className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-extrabold text-ink hover:bg-slate-100">
              All categories →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4 lg:grid-cols-6">
            {CATEGORY_CARDS.map((cat) => (
              <Link
                key={cat.slug}
                to={cat.to}
                className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-line bg-slate-50">
                  <img
                    src={cat.image}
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
        </div>
      </section>

      {/* 13. SHOP BY TOP BRANDS */}
      <section className="wrap mt-8">
        <div className="rounded-xl border border-ink/10 bg-tint p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="min-w-0">
              <h2 className="inline-flex rounded-lg bg-primary px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg">
                Shop by Brand
              </h2>
              <p className="mt-1.5 truncate text-[11px] text-muted sm:text-xs">Leading enterprise and consumer electronics manufacturers.</p>
            </div>
            <Link to="/shop" className="link-pill">All brands →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
      </div>
    </section>

      {/* 13b. MOVING BRAND STRIP */}
      <BrandStrip />

      {/* 14. SHOP BY USE (collections — database-driven) */}
      {collections.length > 0 && (
        <section className="wrap mt-8">
          <div className="rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4">
            <div className="flex items-center justify-between gap-3 pb-3">
              <div className="min-w-0">
                <h2 className="inline-flex rounded-lg bg-ink px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg">
                  Shop by Use
                </h2>
                <p className="mt-1.5 truncate text-[11px] text-muted sm:text-xs">Find the right device for how you work and study.</p>
              </div>
              <Link to="/shop" className="link-pill">Shop all →</Link>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {collections.map((u) => {
                const count = published.filter((p) => Array.isArray(p.collections) && p.collections.includes(u.name)).length
                if (count === 0) return null
                return (
                  <Link
                    key={u.slug}
                    to={`/shop?collection=${u.slug}`}
                    className="group flex items-center gap-3 rounded-xl border border-line bg-white p-3 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-slate-50">
                      <img
                        src={u.image_url || repImage('laptops') || PLACEHOLDER}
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
                      <p className="mt-0.5 text-[11px] text-muted line-clamp-2">{u.description}</p>
                      <span className="text-[10px] font-bold text-muted">{count} product{count !== 1 ? 's' : ''}</span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {/* 15. FLASH SALES */}
      {flashSales.length > 0 && (
        <section className="wrap mt-8">
          <div className="rounded-xl border border-white/10 p-4 shadow-xs sm:p-5" style={{ background: C.navy }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-7 w-1.5 shrink-0 rounded-full" style={{ background: C.amber }} aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="flex items-center gap-1.5 truncate font-display text-lg font-extrabold text-white sm:text-xl">
                    <Zap className="h-4 w-4" style={{ color: C.amber }} /> Flash Sales
                  </h2>
                  <p className="truncate text-[11px] text-slate-300 sm:text-xs">Limited-time prices while the timer runs.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CountdownPill endsAt={flashSales[0].ends_at} dark />
                <Link to="/shop?offers=1" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-extrabold text-primary">
                  All offers <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
            <div className="product-row-track mt-4">
              {flashSales.map((f) => {
                const p = published.find((x) => x.id === f.product_id)
                if (!p || seen.has(p.id)) return null
                seen.add(p.id)
                return (
                  <div key={f.id} className="product-row-card">
                    <div className="market-card group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-xs">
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
                      </Link>
                      <div className="flex flex-1 flex-col gap-1.5 p-3">
                        <Link to={`/product/${p.slug}`} className="line-clamp-2 min-h-[2.4em] text-xs font-semibold text-ink hover:text-primary">
                          {p.name}
                        </Link>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-extrabold text-ink">{formatKES(f.promo_price)}</span>
                          <span className="text-[11px] text-muted line-through">{formatKES(p.selling_price)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      )}

      <RecentlyViewed />

      <div className="wrap mt-8">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">Questions about an order or a product?</p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-primary-hover"
          >
            Contact Us →
          </Link>
        </div>
      </div>

      {/* EDUCATIONAL / BUYING GUIDES */}
      <section className="wrap mt-8">
        <div className="rounded-xl border border-line bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-ink">Learn &amp; Buy Smarter</h2>
              <p className="mt-1 text-xs text-muted">Guides and answers to help you choose the right laptop, storage and accessories.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/laptop-finder" className="btn btn-primary !h-10 text-xs font-bold">Laptop Finder</Link>
              <Link to="/blog" className="btn btn-primary !h-10 text-xs font-bold">Visit the Blog</Link>
              <Link to="/faq" className="btn btn-outline !h-10 text-xs font-bold">Buying FAQs</Link>
            </div>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE OREMITECH */}
      <section className="wrap mt-8">
        <div className="rounded-xl border border-line bg-white p-6 shadow-xs sm:p-8">
          <div className="mx-auto mb-8 max-w-xl text-center">
            <h2 className="font-display text-xl font-bold text-ink">Why Buy From OREMITECH?</h2>
            <p className="mt-1 text-xs text-muted">Kenyan technology marketplace committed to verified hardware specifications and transparent pricing.</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary">
                <BadgeCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">Verified Specifications</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Each listing shows the processor, memory, storage and other specifications provided for that product, so you can compare with confidence.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-ink">
                <Truck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">Delivery Options at Checkout</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Enter your county, town and address at checkout to see the delivery options and any applicable charges for your location before you pay.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-primary">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-ink">Clear Order Tracking</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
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

function HomeSkeleton() {
  return (
    <div className="wrap mt-8">
      <div className="rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4">
        <div className="h-6 w-40 rounded bg-slate-200" />
        <p className="mt-2 text-xs text-muted">Loading products…</p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="aspect-square w-full bg-slate-100" />
              <div className="space-y-2 p-3">
                <div className="h-3 w-3/4 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-200" />
                <div className="h-4 w-1/3 rounded bg-slate-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
