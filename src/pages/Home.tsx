import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProductStore } from '@/store/productStore'
import ProductCard from '@/components/ProductCard'
import type { CatalogueProduct } from '@/lib/domain'
import RecentlyViewed from '@/components/RecentlyViewed'
import WhereToFindUs from '@/components/WhereToFindUs'
import ShopByCategory from '@/components/ShopByCategory'
import HeroSlider from '@/components/HeroSlider'
import CategorySidebar from '@/components/CategorySidebar'
import CollectionSection, { CountdownPill } from '@/components/CollectionSection'
import { getSupabase } from '@/lib/supabase'
import { classifyProduct, COLLECTION_LABELS } from '@/lib/classification'
import BannerSlot from '@/components/BannerSlot'
import { Truck, ShieldCheck, BadgeCheck, ChevronRight, Zap, LayoutGrid } from 'lucide-react'
import { formatKES } from '@/lib/commerce'

// Official brand colours (single source of truth in index.css @theme).
const C = {
  white: '#FFFFFF',
  blue: '#EFF6FF',
  pale: '#EAF2FF',
  neutral: '#F8FAFC',
  tint: '#E9EEF6',
  navy: '#101828',
  electric: '#1677FF',
  amber: '#F59E0B',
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
  { slug: 'laptops', name: 'Laptops', desc: 'Business, student & gaming', to: '/shop?category=laptops' },
  { slug: 'desktops', name: 'Desktops & Workstations', desc: 'Towers & all-in-one PCs', to: '/shop?category=desktops' },
  { slug: 'monitors', name: 'Monitors & Displays', desc: 'Full HD, QHD & 4K', to: '/shop?category=monitors' },
  { slug: 'storage-devices', name: 'Storage & SSDs', desc: 'NVMe, SATA & external', to: '/shop?category=storage-devices' },
  { slug: 'computer-accessories', name: 'Accessories', desc: 'Chargers, bags & docks', to: '/shop?category=computer-accessories' },
  { slug: 'input-devices', name: 'Keyboards & Mice', desc: 'Wireless & mechanical', to: '/shop?category=input-devices' },
]

const USE_CARDS = [
  { slug: 'laptops', name: 'Business Laptops', desc: 'Durable, secure & reliable for the office', to: '/shop?category=laptops&search=business' },
  { slug: 'laptops', name: 'Student Laptops', desc: 'Affordable & portable for study', to: '/shop?category=laptops&search=student' },
  { slug: 'laptops', name: 'Gaming Laptops', desc: 'High performance with dedicated graphics', to: '/shop?search=gaming' },
  { slug: 'desktops', name: 'Workstations', desc: 'Power for creators & engineers', to: '/shop?category=desktops' },
]

export default function Home() {
  const { products, fetchProducts, loading } = useProductStore()
  const [flashSales, setFlashSales] = useState<any[]>([])
  const [homeSections, setHomeSections] = useState<any[]>([])
  const [bestSellerIds, setBestSellerIds] = useState<string[]>([])

  useEffect(() => {
    // Load more than one page so every collection can show a full 6-card row.
    fetchProducts({ pageSize: 60 })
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
    supabase.rpc('bestseller_product_ids', { p_limit: 12 })
      .then(({ data }) => setBestSellerIds((data || []).map((row: any) => row.product_id)))
  }, [])

  const published = products.filter((p) => p.publication_status === 'published' || p.availability !== 'unavailable')
  const genuineDeals = published.filter((p) => p.comparison_price && p.comparison_price > p.selling_price)
  const deals = genuineDeals.slice(0, 12)
  const featured = published.filter((p) => p.featured).slice(0, 12)
  const newArrivals = [...published]
    .filter((p) => p.published_at)
    .sort((a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime())
    .slice(0, 12)
  const bestsellers = published.filter((p) => bestSellerIds.includes(p.id)).slice(0, 12)
  const featuredLaptops = published.filter((p) => p.category_slug === 'laptops').slice(0, 12)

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
    ...mainGroups
      .filter((g) => g.slug !== 'laptops')
      .map((g) => ({ key: `main-${g.slug}`, title: g.label, to: `/shop?category=${g.slug}`, items: published.filter((p) => p.category_slug === g.slug) })),
    ...collectionGroups.map((g) => ({ key: `col-${g.slug}`, title: g.label, to: `/shop?collection=${g.slug}`, items: published.filter((p) => collectionsOf(p).includes(g.slug)) })),
  ].filter((s) => s.items.length >= 3)

  const byCategory = (slug: string) => published.filter((p) => p.category_slug === slug)
  const repImage = (slug: string) => byCategory(slug).find((p) => p.image_url)?.image_url || PLACEHOLDER

  return (
    <div className="min-h-screen bg-page pb-16">
      {/* 1. HERO + CATEGORY SIDEBAR (marketplace layout) */}
      <div className="wrap pt-4 md:pt-6">
        {/* Mobile: obvious All Categories entry (opens existing drawer) */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event('open-category-drawer'))}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 py-2.5 text-sm font-extrabold text-ink shadow-xs lg:hidden"
        >
          <LayoutGrid className="h-4 w-4 text-primary" /> All Categories
        </button>
        <div className="grid gap-4 lg:grid-cols-[260px_1fr] lg:items-start">
          <div className="hidden lg:block">
            <CategorySidebar />
          </div>
          <div className="min-w-0">
            <HeroSlider />
          </div>
        </div>
      </div>

      {/* 2. SHOP BY CATEGORY (circular shortcuts) */}
      <ShopByCategory />

      {/* Loading skeleton (no stale/fallback products flash) */}
      {loading && products.length === 0 && <HomeSkeleton />}

      {/* 3. TODAY'S TECH DEALS — deep navy promo collection */}
      {deals.length >= 3 && (
        <CollectionSection
          title="Today's Tech Deals"
          subtitle="Genuine reference-price reductions only."
          to="/shop?offers=1"
          ctaLabel="See all deals"
          products={deals}
          background={C.navy}
          accentColor={C.amber}
        />
      )}

      {/* 4. FEATURED PRODUCTS — white */}
      <CollectionSection
        title="Featured Products"
        subtitle="Handpicked laptops, SSDs and monitors."
        to="/shop?featured=1"
        products={featured.length > 0 ? featured : newArrivals}
        background={C.white}
        accentColor={C.electric}
      />

      {/* 5. NEW ARRIVALS — light blue */}
      {newArrivals.length > 0 && (
        <CollectionSection
          title="New Arrivals"
          subtitle="Recently added to our catalogue."
          to="/shop?sort=newest"
          products={newArrivals}
          background={C.blue}
          accentColor={C.electric}
        />
      )}

      {/* 6. FEATURED LAPTOPS — navy tint */}
      <CollectionSection
        title="Featured Laptops"
        subtitle="Business, student and everyday laptops."
        to="/shop?category=laptops"
        products={featuredLaptops}
        background={C.tint}
        accentColor={C.electric}
      />

      {/* 7. BUSINESS & BULK SALES — deep navy */}
      <section className="wrap mt-8">
        <div className="rounded-xl border border-white/10 p-6 shadow-xs sm:p-8" style={{ background: C.navy }}>
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-cyan">
                Business &amp; Bulk Sales
              </span>
              <h2 className="mt-3 font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">
                Technology Solutions for Businesses &amp; Institutions
              </h2>
              <p className="mt-2 max-w-xl text-sm text-slate-300">
                Equip your organisation with laptops, desktops, monitors and essential technology.
                Tell us what you need and request a quotation from OREMITECH.
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <Link to="/business-sales" className="btn btn-primary !h-11 text-sm font-bold">Request a Bulk Quote</Link>
                <Link to="/shop" className="btn btn-outline !h-11 border-white/30 bg-white/5 text-sm font-bold text-white hover:bg-white/10">
                  Explore Products
                </Link>
              </div>
            </div>
            <div className="hidden gap-3 sm:grid lg:grid-cols-2">
              {[
                { icon: '🏫', label: 'Schools & Universities' },
                { icon: '🏢', label: 'Companies & Offices' },
                { icon: '🏛️', label: 'NGOs & Institutions' },
                { icon: '🖥️', label: 'Computer Labs' },
              ].map((c) => (
                <div key={c.label} className="rounded-lg border border-white/10 bg-white/5 p-3 text-center">
                  <div className="text-2xl">{c.icon}</div>
                  <p className="mt-1 text-[11px] font-bold text-white">{c.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. FLASH SALES (DB-driven, only when active sales exist) */}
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
                <Link to="/shop?offers=1" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-3.5 text-xs font-extrabold" style={{ color: C.electric }}>
                  All offers <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
            <div className="product-row-track mt-4">
              {flashSales.map((f) => {
                const p = products.find((x) => x.id === f.product_id)
                if (!p) return null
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

      {/* 9. ADMIN-MANAGED SECTIONS (DB-driven, honour colours + schedule) */}
      {homeSections.map((section) => (
        <HomeSection key={section.id} section={section} products={published} />
      ))}

      {/* 10. CATEGORY COLLECTIONS */}
      {autoSections.map((section, i) => (
        <CollectionSection
          key={section.key}
          title={section.title}
          to={section.to}
          products={section.items.slice(0, 12)}
          background={i % 2 === 0 ? C.white : C.neutral}
          accentColor={C.electric}
        />
      ))}

      {bestsellers.length >= 3 && (
        <CollectionSection
          title="Bestsellers"
          subtitle="Based on actual completed orders."
          to="/shop?sort=bestselling"
          products={bestsellers}
          background={C.pale}
          accentColor={C.electric}
        />
      )}

      <div className="wrap mt-8"><BannerSlot placement="home" /></div>

      {/* 11. POPULAR CATEGORIES */}
      <section className="wrap mt-8">
        <div className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
          <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="min-w-0">
                <h2 className="inline-flex rounded-lg bg-primary px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg">Popular Categories</h2>
                <p className="mt-1.5 truncate text-[11px] text-muted sm:text-xs">Browse computers, parts, and electronics by category.</p>
              </div>
            </div>
            <Link to="/categories" className="link-pill">All categories →</Link>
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
        </div>
      </section>

      {/* 12. SHOP BY TOP BRANDS */}
      <section className="wrap mt-8">
        <div className="rounded-xl border border-ink/10 bg-tint p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="min-w-0">
                <h2 className="inline-flex rounded-lg bg-primary px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg">Shop by Brand</h2>
                <p className="mt-1.5 truncate text-[11px] text-muted sm:text-xs">Leading enterprise and consumer electronics manufacturers.</p>
              </div>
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

      {/* 13. BROWSE BY USE */}
      <section className="wrap mt-8">
        <div className="rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between gap-3 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="min-w-0">
                <h2 className="inline-flex rounded-lg bg-primary px-3 py-1.5 font-display text-base font-extrabold text-white shadow-xs sm:text-lg">Browse by Use</h2>
                <p className="mt-1.5 truncate text-[11px] text-muted sm:text-xs">Find the right device for how you work and study.</p>
              </div>
            </div>
            <Link to="/shop" className="link-pill">Shop all →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
        </div>
      </section>

      <RecentlyViewed />

      <div className="wrap mt-12">
        <WhereToFindUs />
      </div>

      {/* EDUCATIONAL / BUYING GUIDES */}
      <section className="wrap mt-12">
        <div className="rounded-xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-ink">Learn &amp; Buy Smarter</h2>
              <p className="mt-1 text-xs text-muted">
                Guides and answers to help you choose the right laptop, storage and accessories.
              </p>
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
      <section className="wrap mt-12">
        <div className="rounded-xl border border-line bg-white p-6 shadow-sm sm:p-8">
          <div className="mx-auto mb-8 max-w-xl text-center">
            <h2 className="font-display text-xl font-bold text-ink">Why Buy From OREMITECH?</h2>
            <p className="mt-1 text-xs text-muted">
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

function HomeSection({ section, products }: { section: any; products: CatalogueProduct[] }) {
  const selected: CatalogueProduct[] = (section.product_ids || [])
    .map((id: string) => products.find((p) => p.id === id))
    .filter(Boolean) as CatalogueProduct[]
  const items = (selected.length > 0 ? selected : products).slice(0, section.max_products || 12)
  if (items.length === 0 && !section.banner_image) return null

  return (
    <>
      {section.banner_image && section.layout === 'banner' && (
        <div className="wrap mt-8">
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
    </>
  )
}