import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'

export interface HeroProduct {
  name: string
  price: number
  old_price?: number
  image?: string
}

export type HeroBackground = 'navy' | 'blue' | 'green' | 'flash' | 'upgrades'

export interface HeroSlideData {
  id: string
  tag?: string
  title: string
  text?: string
  button_text?: string
  link: string
  background?: HeroBackground
  accent?: string
  products?: HeroProduct[]
  image?: string
  mobile_image?: string
}

const BG: Record<HeroBackground, string> = {
  navy: 'from-[#101820] via-[#0b1a33] to-[#087BFF]',
  blue: 'from-[#0b1a33] via-[#0b2a5b] to-[#087BFF]',
  green: 'from-[#0b3d2e] via-[#0f5132] to-[#10b981]',
  flash: 'from-[#7f1d1d] via-[#b91c1c] to-[#f97316]',
  upgrades: 'from-[#2e1065] via-[#4c1d95] to-[#7c3aed]',
}

const ACCENT: Record<HeroBackground, string> = {
  navy: 'text-cyan',
  blue: 'text-cyan',
  green: 'text-emerald-200',
  flash: 'text-amber-200',
  upgrades: 'text-purple-200',
}

function formatKES(value: number): string {
  return `KSh ${value.toLocaleString('en-KE')}`
}

// Single official OREMITECH slide shown when no admin hero banners exist.
const OFFICIAL_SLIDE: HeroSlideData = {
  id: 'official',
  tag: 'GENUINE LAPTOPS & ACCESSORIES',
  title: 'High-Performance Laptops in Kenya',
  text: 'Core i5 & i7 EliteBooks, Latitudes & ThinkPads with full specifications on every product.',
  button_text: 'Shop Now',
  link: '/shop?category=laptops',
  background: 'navy',
  products: [
    { name: 'Business Laptops', price: 25800, old_price: 32000, image: '' },
  ],
}

interface BannerRow {
  id: string
  title: string | null
  subtitle: string | null
  button_label: string | null
  link: string | null
  desktop_url: string | null
  mobile_url: string | null
}

function bannerToSlide(b: BannerRow): HeroSlideData {
  return {
    id: b.id,
    title: b.title || 'Featured Promotion',
    text: b.subtitle || undefined,
    button_text: b.button_label || undefined,
    link: b.link || '/shop',
    image: b.desktop_url || undefined,
    mobile_image: b.mobile_url || undefined,
    background: 'navy',
  }
}

export default function HeroSlider({ slides: slidesProp }: { slides?: HeroSlideData[] }) {
  const [dbSlides, setDbSlides] = useState<HeroSlideData[] | null>(null)
  const [index, setIndex] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [touching, setTouching] = useState(false)
  const [tabHidden, setTabHidden] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)
  const touchStartX = useRef<number | null>(null)

  // Fetch admin hero banners (active + within window), ordered by sort_order.
  useEffect(() => {
    if (slidesProp) return
    const nowIso = new Date().toISOString()
    getSupabase()
      .from('banners')
      .select('id, title, subtitle, button_label, link, desktop_url, mobile_url, sort_order')
      .eq('placement', 'hero')
      .eq('is_active', true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order('sort_order')
      .then(({ data }) => {
        setDbSlides((data || []).map((b) => bannerToSlide(b as BannerRow)))
      })
  }, [slidesProp])

  const slides: HeroSlideData[] = slidesProp ?? (dbSlides && dbSlides.length > 0 ? dbSlides : [OFFICIAL_SLIDE])
  const count = slides.length

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduceMotion(mq.matches)
    const onChange = () => setReduceMotion(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const go = useCallback((target: number) => {
    if (count === 0) return
    setIndex(((target % count) + count) % count)
  }, [count])

  const next = useCallback(() => go(index + 1), [go, index])
  const prev = useCallback(() => go(index - 1), [go, index])

  // Keep index valid if the slide count changes (banners load async).
  useEffect(() => {
    setIndex((i) => (count === 0 ? 0 : i % count))
  }, [count])

  // Autoplay every 5s unless hovering/touching/tab-hidden/reduced-motion.
  useEffect(() => {
    if (count <= 1) return
    if (hovering || touching || tabHidden || reduceMotion) return
    const timer = setInterval(() => setIndex((p) => (p + 1) % count), 5000)
    return () => clearInterval(timer)
  }, [count, hovering, touching, tabHidden, reduceMotion])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next() }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev() }
  }

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
    setTouching(true)
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    setTouching(false)
    if (touchStartX.current == null) return
    const dx = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(dx) > 40) {
      if (dx < 0) next()
      else prev()
    }
    touchStartX.current = null
  }

  if (count === 0) return null

  return (
    <section
      className="wrap pt-4 md:pt-6"
      aria-roledescription="carousel"
      aria-label="Promotions"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onKeyDown={onKeyDown}
      tabIndex={0}
    >
      <div className="relative overflow-hidden rounded-2xl border border-line shadow-sm">
        <div className="relative h-[220px] sm:h-[300px] lg:h-[380px]">
          {slides.map((s, i) => {
            const bg = BG[s.background ?? 'navy']
            const accent = s.accent ?? ACCENT[s.background ?? 'navy']
            const products = s.products ?? []
            const isImageBanner = !!s.image && products.length === 0
            return (
              <div
                key={s.id}
                className={`absolute inset-0 transition-opacity duration-500 ${i === index ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}
                aria-hidden={i !== index}
              >
                {isImageBanner ? (
                  // Full-bleed admin image banner with overlay text.
                  <Link to={s.link} className="relative block h-full w-full">
                    <picture>
                      {s.mobile_image && <source media="(max-width: 640px)" srcSet={s.mobile_image} />}
                      <img src={s.image} alt={s.title} className="h-full w-full object-cover" />
                    </picture>
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35 p-4 text-center text-white">
                      {s.title && <p className="font-display text-xl font-extrabold sm:text-3xl lg:text-4xl line-clamp-2">{s.title}</p>}
                      {s.text && <p className="max-w-xl text-xs sm:text-sm text-slate-200 line-clamp-2">{s.text}</p>}
                      {s.button_text && (
                        <span className="mt-1 rounded-lg bg-white px-3 py-1.5 text-[11px] font-extrabold text-primary">{s.button_text}</span>
                      )}
                    </div>
                  </Link>
                ) : (
                  <Link to={s.link} className="group flex h-full w-full flex-col lg:flex-row">
                    {/* Left: text */}
                    <div className={`flex flex-1 flex-col justify-center gap-2 bg-gradient-to-br ${bg} p-5 sm:p-8 lg:p-12 text-white`}>
                      {s.tag && (
                        <span className={`inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur ${accent}`}>
                          {s.tag}
                        </span>
                      )}
                      <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl lg:text-4xl line-clamp-2">
                        {s.title}
                      </h2>
                      {s.text && <p className="max-w-xl text-xs sm:text-sm text-slate-200 line-clamp-2">{s.text}</p>}
                      {s.button_text && (
                        <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-extrabold text-primary shadow-md">
                          {s.button_text} <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    {/* Right: products or image */}
                    <div className="relative hidden lg:flex lg:w-[46%] items-center justify-center bg-black/20 p-6">
                      {s.image ? (
                        <img src={s.image} alt={s.title} className="h-full w-full object-contain" />
                      ) : products.length === 1 ? (
                        <div className="relative flex flex-col items-center">
                          <div className="absolute h-40 w-40 rounded-full bg-white/10 blur-2xl" />
                          <p className="relative mb-1 text-xs font-bold text-white">{products[0].name}</p>
                          <img src={products[0].image} alt={products[0].name} className="relative h-40 w-40 rounded-full bg-white/10 object-contain p-2" />
                          <div className="relative mt-2 flex flex-col items-center gap-0.5">
                            <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-ink">{formatKES(products[0].price)}</span>
                            {products[0].old_price && products[0].old_price > products[0].price && (
                              <span className="text-[10px] text-slate-300 line-through">{formatKES(products[0].old_price)}</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-end justify-center gap-4">
                          {products.slice(0, 3).map((p) => (
                            <div key={p.name} className="flex flex-col items-center">
                              <p className="mb-1 text-[11px] font-bold text-white text-center line-clamp-1">{p.name}</p>
                              <img src={p.image} alt={p.name} className="h-28 w-28 rounded-xl bg-white/10 object-contain p-1.5" />
                              <div className="mt-1.5 flex flex-col items-center gap-0.5">
                                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-ink">{formatKES(p.price)}</span>
                                {p.old_price && p.old_price > p.price && (
                                  <span className="text-[9px] text-slate-300 line-through">{formatKES(p.old_price)}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Link>
                )}
              </div>
            )
          })}
        </div>

        {/* Arrows on both ends (always visible tablet + desktop) */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-md transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:grid"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-md transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:grid"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Dots (active = blue pill) */}
        {count > 1 && (
          <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-2 rounded-full transition-all ${i === index ? 'w-6 bg-primary' : 'w-2 bg-white/50'}`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}