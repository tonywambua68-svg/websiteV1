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
  variant?: 'default'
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
  variant: 'default',
  tag: 'OREMITECH · TECHNOLOGY MARKETPLACE',
  title: 'Technology. Quality. Smart Choices.',
  text: 'Discover laptops, workstations, accessories and technology designed to help you study, work and achieve more.',
  button_text: 'Explore Products',
  link: '/shop',
  background: 'navy',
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
    title: b.title || '',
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

  // Uploaded business banners rotate together with the official OREMITECH slide
  // (always last), so the hero always auto-scrolls and never looks empty.
  const slides: HeroSlideData[] = slidesProp
    ?? (dbSlides && dbSlides.length > 0 ? [...dbSlides, OFFICIAL_SLIDE] : [OFFICIAL_SLIDE])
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

  // Track which slides have been rendered (for lazy loading on desktop)
  const [renderedIndexes, setRenderedIndexes] = useState<Set<number>>(new Set([0]))
  
  // Add index to rendered set when it becomes visible
  useEffect(() => {
    setRenderedIndexes(prev => {
      const next = new Set(prev)
      next.add(index)
      // Also pre-render next slide for smooth transition
      next.add((index + 1) % count)
      return next
    })
  }, [index, count])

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
      <div className="relative overflow-hidden rounded-xl border border-line shadow-sm">
        {/* MOBILE (<sm): one full banner at a time, natural height, no arrows (Jumia-style) */}
        <div className="sm:hidden">
          {renderSlide(slides[index], true)}
          {count > 1 && (
            <div className="flex items-center justify-center gap-1.5 bg-black/10 py-2">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Go to slide ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${i === index ? 'w-5 bg-primary' : 'w-2 bg-slate-300'}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* TABLET / DESKTOP (>=sm): crossfade + arrows */}
        <div className="hidden sm:block">
          <div className="relative h-[300px] lg:h-[380px]">
            {slides.map((s, i) => 
              renderedIndexes.has(i) ? (
                <div
                  key={s.id}
                  className={`absolute inset-0 transition-opacity duration-500 ${i === index ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'}`}
                  aria-hidden={i !== index}
                >
                  {renderSlide(s, false)}
                </div>
              ) : null
            )}
          </div>

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-md transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next slide"
                className="absolute right-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-md transition-colors hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ChevronRight className="h-5 w-5" />
              </button>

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
            </>
          )}
        </div>
      </div>
    </section>
  )

  function renderSlide(s: HeroSlideData, mobile: boolean) {
    const products = s.products ?? []
    const isImageBanner = !!s.image && products.length === 0
    if (s.variant === 'default') return renderDefault(s, mobile)
    if (isImageBanner) return renderImage(s, mobile)
    return renderSplit(s, mobile)
  }

  function renderDefault(s: HeroSlideData, mobile: boolean) {
    return (
      <div className={`relative flex w-full overflow-hidden bg-gradient-to-br from-[#0a4aa8] via-[#0b63d6] to-[#22a7f0] text-white lg:flex-row ${mobile ? 'min-h-[230px]' : 'h-full'}`}>
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-cyan/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-10 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative flex flex-1 flex-col justify-center gap-2.5 p-5 sm:p-8 lg:p-12">
          {s.tag && (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-cyan backdrop-blur">
              {s.tag}
            </span>
          )}
          <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl lg:text-5xl line-clamp-2">{s.title}</h2>
          {s.text && <p className="max-w-xl text-xs text-slate-200 sm:text-sm lg:text-base line-clamp-3">{s.text}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <Link to={s.link} className="btn !h-11 bg-white px-5 text-sm font-extrabold text-primary shadow-lg hover:bg-slate-100">
              {s.button_text || 'Explore Products'}
            </Link>
            <Link to="/laptop-finder" className="btn !h-11 border border-white/40 bg-white/5 px-5 text-sm font-bold text-white backdrop-blur hover:bg-white/15">
              Find Your Laptop
            </Link>
          </div>
        </div>
        <div className="relative hidden items-center justify-center lg:flex lg:w-[44%]">
          <DefaultHeroArt />
        </div>
      </div>
    )
  }

  function renderImage(s: HeroSlideData, mobile: boolean) {
    // Mobile: ~780px wide, Desktop: full width. Use 780x439 (16:9) as reference.
    const imgWidth = mobile ? 780 : 1200
    const imgHeight = mobile ? 439 : 675
    return (
      <Link to={s.link} className={mobile ? 'relative block w-full' : 'relative block h-full w-full'}>
        {mobile ? (
          <img 
            src={s.mobile_image || s.image} 
            alt={s.title} 
            loading="eager" 
            decoding="async" 
            fetchPriority="high" 
            width={imgWidth}
            height={imgHeight}
            className="h-auto w-full" 
          />
        ) : (
          <picture>
            {s.mobile_image && <source media="(max-width: 640px)" srcSet={s.mobile_image} />}
            <img 
              src={s.image} 
              alt={s.title} 
              loading="eager" 
              decoding="async" 
              fetchPriority="high" 
              width={imgWidth}
              height={imgHeight}
              className="h-full w-full object-cover" 
            />
          </picture>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35 p-4 text-center text-white">
          {s.title && <p className="font-display text-xl font-extrabold sm:text-3xl lg:text-4xl line-clamp-2">{s.title}</p>}
          {s.text && <p className="max-w-xl text-xs sm:text-sm text-slate-200 line-clamp-2">{s.text}</p>}
          {s.button_text && (
            <span className="mt-1 rounded-lg bg-white px-3 py-1.5 text-[11px] font-extrabold text-primary">{s.button_text}</span>
          )}
        </div>
      </Link>
    )
  }

  function renderSplit(s: HeroSlideData, mobile: boolean) {
    const bg = BG[s.background ?? 'navy']
    const accent = s.accent ?? ACCENT[s.background ?? 'navy']
    const products = s.products ?? []
    return (
      <Link to={s.link} className={`group flex w-full flex-col lg:flex-row ${mobile ? 'min-h-[230px]' : 'h-full'}`}>
        <div className={`flex flex-1 flex-col justify-center gap-2 bg-gradient-to-br ${bg} p-5 sm:p-8 lg:p-12 text-white`}>
          {s.tag && (
            <span className={`inline-flex w-fit items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur ${accent}`}>
              {s.tag}
            </span>
          )}
          <h2 className="font-display text-xl font-extrabold leading-tight sm:text-2xl lg:text-4xl line-clamp-2">{s.title}</h2>
          {s.text && <p className="max-w-xl text-xs sm:text-sm text-slate-200 line-clamp-2">{s.text}</p>}
          {s.button_text && (
            <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-extrabold text-primary shadow-md">
              {s.button_text} <ChevronRight className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
        <div className="relative hidden lg:flex lg:w-[46%] items-center justify-center bg-black/20 p-6">
          {s.image ? (
            <img src={s.image} alt={s.title} loading="eager" decoding="async" fetchPriority="high" className="h-full w-full object-contain" />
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
    )
  }
}

// Inline electronics illustration for the default hero (laptop + phone + buds).
function DefaultHeroArt() {
  return (
    <svg viewBox="0 0 420 320" className="h-[80%] w-[80%] drop-shadow-2xl" role="img" aria-label="Laptop, smartphone and earbuds illustration">
      <defs>
        <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0ea5e9" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset="1" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      <ellipse cx="210" cy="286" rx="150" ry="18" fill="#0ea5e9" opacity="0.25" />
      <g>
        <rect x="70" y="96" width="230" height="150" rx="10" fill="url(#body)" />
        <rect x="80" y="106" width="210" height="130" rx="6" fill="url(#screen)" />
        <rect x="92" y="120" width="70" height="8" rx="4" fill="#fff" opacity="0.85" />
        <rect x="92" y="138" width="120" height="6" rx="3" fill="#fff" opacity="0.55" />
        <rect x="92" y="152" width="150" height="6" rx="3" fill="#fff" opacity="0.4" />
        <rect x="92" y="166" width="100" height="6" rx="3" fill="#fff" opacity="0.3" />
        <path d="M50 246 h270 l18 22 a6 6 0 0 1 -5 9 H37 a6 6 0 0 1 -5 -9 z" fill="#cbd5e1" />
        <rect x="150" y="250" width="70" height="6" rx="3" fill="#94a3b8" />
      </g>
      <g>
        <rect x="300" y="150" width="70" height="130" rx="14" fill="#0f172a" />
        <rect x="306" y="158" width="58" height="114" rx="8" fill="url(#screen)" />
        <rect x="322" y="164" width="26" height="6" rx="3" fill="#fff" opacity="0.8" />
      </g>
      <g>
        <rect x="250" y="70" width="54" height="40" rx="12" fill="#e2e8f0" />
        <circle cx="264" cy="90" r="6" fill="#94a3b8" />
        <circle cx="290" cy="90" r="6" fill="#94a3b8" />
      </g>
    </svg>
  )
}