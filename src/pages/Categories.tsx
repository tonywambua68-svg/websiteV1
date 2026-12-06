import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, LayoutGrid, Search } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import { useCategoryNav } from '@/hooks/useCategoryNav'
import { getCategoryMeta, normalizeCategorySlug } from '@/lib/categories'

function tilePlaceholder(name: string, accentColor = '#087BFF'): string {
  const n = name.toLowerCase()
  let icon = '<rect x="150" y="115" width="100" height="68" rx="5"/><path d="M135 195 H265 L278 210 H122 Z"/>'
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) {
    icon = '<rect x="145" y="105" width="110" height="78" rx="6"/><line x1="200" y1="183" x2="200" y2="205"/><line x1="168" y1="205" x2="232" y2="205"/>'
  } else if (n.includes('storage') || n.includes('ssd') || n.includes('drive') || n.includes('accessor') || n.includes('network') || n.includes('printer') || n.includes('audio') || n.includes('power')) {
    icon = '<path d="M200 100 L255 130 V190 L200 220 L145 190 V130 Z"/><path d="M145 130 L200 160 L255 130"/><line x1="200" y1="160" x2="200" y2="220"/>'
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101820"/><stop offset="1" stop-color="${accentColor}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${icon}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export default function Categories() {
  const { departments, loading } = useCategoryNav()
  const [prodImages, setProdImages] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')

  useEffect(() => {
    let supabase: ReturnType<typeof getSupabase>
    try {
      supabase = getSupabase()
    } catch {
      return
    }
    if (!supabase) return
    supabase
      .from('catalogue_products')
      .select('category_slug, image_url')
      .not('image_url', 'is', null)
      .limit(500)
      .then(({ data }) => {
        const imgs: Record<string, string> = {}
        for (const row of data || []) {
          const r = row as { category_slug: string; image_url: string | null }
          const slug = normalizeCategorySlug(r.category_slug)
          if (slug && r.image_url && !imgs[slug]) imgs[slug] = r.image_url
        }
        setProdImages(imgs)
      })
  }, [])

  const query = search.trim().toLowerCase()
  const visibleDepts = departments.filter(
    (d) =>
      !query ||
      d.name.toLowerCase().includes(query) ||
      d.description.toLowerCase().includes(query) ||
      d.slug.toLowerCase().includes(query) ||
      d.brands.some((b) => b.toLowerCase().includes(query)),
  )

  return (
    <div className="min-h-screen bg-[#F1F1F2] pb-16">
      <section className="border-b border-line bg-ink text-white">
        <div className="wrap flex items-center gap-3 py-8 sm:py-10">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-white shadow-sm">
            <LayoutGrid className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Explore All Categories</h1>
            <p className="text-sm text-slate-300">
              Organized technology departments across laptops, desktops, monitors, storage &amp; accessories.
            </p>
          </div>
        </div>
      </section>

      <div className="wrap pt-6">
        {/* Category search */}
        <div className="relative mb-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories or brands (e.g. laptop, printer, monitor, SSD, router)"
            className="w-full rounded-xl border border-line bg-white py-3 pl-9 pr-3 text-sm text-ink shadow-xs outline-none focus:border-primary"
            aria-label="Search categories"
          />
        </div>

        {loading && departments.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-xl border border-line bg-white" />
            ))}
          </div>
        ) : visibleDepts.length === 0 ? (
          <div className="rounded-xl border border-line bg-white py-16 text-center shadow-xs">
            <p className="text-sm font-semibold text-muted">
              {query ? `No categories match “${search}”.` : 'No categories available yet.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleDepts.map((dept) => {
              const meta = getCategoryMeta(dept.slug)
              const fb = tilePlaceholder(dept.name, meta.accentColor)
              return (
                <article
                  key={dept.slug}
                  className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <Link
                    to={`/shop?category=${dept.slug}`}
                    className="flex items-center justify-between px-4 py-3 text-white"
                    style={{ background: meta.accentBg }}
                  >
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-base font-extrabold">{dept.name}</h2>
                      <p className="truncate text-[11px] text-white/85">{dept.description}</p>
                    </div>
                    <span className="ml-2 shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-extrabold">
                      {dept.count}
                    </span>
                  </Link>

                  <div className="flex flex-1 items-center gap-4 p-4">
                    <Link
                      to={`/shop?category=${dept.slug}`}
                      className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-slate-50 p-2"
                    >
                      <img
                        src={dept.image_url || prodImages[dept.slug] || fb}
                        alt={dept.name}
                        loading="lazy"
                        className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        onError={(e) => {
                          if (e.currentTarget.src !== fb) e.currentTarget.src = fb
                        }}
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-2">
                      {dept.brands.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {dept.brands.slice(0, 5).map((b) => (
                            <Link
                              key={b}
                              to={`/shop?category=${dept.slug}&brand=${encodeURIComponent(b.toLowerCase())}`}
                              className="rounded-md border border-line bg-page px-2 py-0.5 text-[11px] font-semibold text-ink hover:border-primary hover:text-primary"
                            >
                              {b}
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted">Browse all items in {dept.name}.</p>
                      )}

                      <Link
                        to={`/shop?category=${dept.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-extrabold text-primary hover:underline"
                      >
                        Browse {dept.name} <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
