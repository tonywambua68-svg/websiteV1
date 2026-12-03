import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, LayoutGrid, Package, Search } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import type { Category } from '@/lib/domain'

// Navy/blue gradient placeholder with a neutral outline icon (no text) so a
// category without a photo still looks intentional; the name is shown once.
function tilePlaceholder(name: string): string {
  const n = name.toLowerCase()
  let icon = '<rect x="150" y="115" width="100" height="68" rx="5"/><path d="M135 195 H265 L278 210 H122 Z"/>'
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) {
    icon = '<rect x="145" y="105" width="110" height="78" rx="6"/><line x1="200" y1="183" x2="200" y2="205"/><line x1="168" y1="205" x2="232" y2="205"/>'
  } else if (n.includes('storage') || n.includes('ssd') || n.includes('drive') || n.includes('bag') || n.includes('accessor') || n.includes('network') || n.includes('charger') || n.includes('keyboard') || n.includes('mouse')) {
    icon = '<path d="M200 100 L255 130 V190 L200 220 L145 190 V130 Z"/><path d="M145 130 L200 160 L255 130"/><line x1="200" y1="160" x2="200" y2="220"/>'
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101820"/><stop offset="1" stop-color="#087BFF"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><g fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${icon}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [prodImages, setProdImages] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let supabase: ReturnType<typeof getSupabase>
    try {
      supabase = getSupabase()
    } catch {
      setLoading(false)
      return
    }
    if (!supabase) { setLoading(false); return }
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => { setCategories((data || []) as Category[]); setLoading(false) })

    supabase
      .from('catalogue_products')
      .select('category_slug, image_url')
      .not('image_url', 'is', null)
      .limit(1000)
      .then(({ data }) => {
        const imgs: Record<string, string> = {}
        const cnt: Record<string, number> = {}
        for (const row of data || []) {
          const slug = (row as { category_slug: string }).category_slug
          const img = (row as { image_url: string | null }).image_url
          cnt[slug] = (cnt[slug] || 0) + 1
          if (slug && img && !imgs[slug]) imgs[slug] = img
        }
        setProdImages(imgs)
        setCounts(cnt)
      })
  }, [])

  const roots = useMemo(() => categories.filter((c) => !c.parent_id), [categories])
  const childrenOf = (id: string) => categories.filter((c) => c.parent_id === id)

  const query = search.trim().toLowerCase()
  const matches = (c: Category) =>
    !query ||
    c.name.toLowerCase().includes(query) ||
    (c.description || '').toLowerCase().includes(query) ||
    c.slug.toLowerCase().includes(query)

  // A department is shown if it matches or any of its children match.
  const visibleRoots = roots.filter((root) => matches(root) || childrenOf(root.id).some(matches))

  return (
    <div className="min-h-screen bg-page pb-16">
      <section className="border-b border-line bg-ink text-white">
        <div className="wrap flex items-center gap-3 py-8 sm:py-10">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10">
            <LayoutGrid className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Explore All Categories</h1>
            <p className="text-sm text-slate-300">Discover computers, electronics, accessories and technology products at OREMITECH.</p>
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
            placeholder="Search categories (e.g. laptop, printer, keyboard, SSD, router, gaming)"
            className="w-full rounded-lg border border-line bg-white py-2.5 pl-9 pr-3 text-sm text-ink outline-none focus:border-primary"
            aria-label="Search categories"
          />
        </div>

        {loading ? (
          <div className="space-y-8">
            {Array.from({ length: 2 }).map((_, s) => (
              <div key={s}>
                <div className="mb-3 h-6 w-48 animate-pulse rounded bg-white" />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-xl border border-line bg-white" />)}
                </div>
              </div>
            ))}
          </div>
        ) : visibleRoots.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted">
            {query ? `No categories match “${search}”.` : 'No categories available yet.'}
          </p>
        ) : (
          <div className="space-y-10">
            {visibleRoots.map((root) => {
              const kids = childrenOf(root.id)
              const shownCards = [root, ...kids].filter((c) => matches(root) || matches(c))
              const totalCount = [root, ...kids].reduce((sum, c) => sum + (counts[c.slug] || 0), 0)
              return (
                <section key={root.id}>
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-line pb-2">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 text-primary" />
                      <h2 className="font-display text-lg font-extrabold text-ink">{root.name}</h2>
                      <span className="rounded-full bg-muted/10 px-2 py-0.5 text-[11px] font-bold text-muted">{totalCount}</span>
                    </div>
                    <Link to={`/category/${root.slug}`} className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
                      View all <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {shownCards.map((c) => {
                      const isRoot = c.id === root.id
                      const count = counts[c.slug] || 0
                      return (
                        <Link
                          key={c.id}
                          to={`/category/${c.slug}`}
                          className="group relative flex h-36 flex-col justify-end overflow-hidden rounded-xl border border-line bg-white p-3 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                        >
                          <img
                            src={c.image_url || prodImages[c.slug] || tilePlaceholder(c.name)}
                            alt=""
                            aria-hidden
                            loading="lazy"
                            className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-105"
                            onError={(e) => {
                              const fb = prodImages[c.slug] || tilePlaceholder(c.name)
                              if (e.currentTarget.src !== fb) e.currentTarget.src = fb
                            }}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                          {isRoot && (
                            <span className="absolute left-2 top-2 rounded-md bg-primary px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">Department</span>
                          )}
                          <div className="relative flex items-end justify-between gap-2">
                            <div className="min-w-0">
                              <span className="line-clamp-2 block text-sm font-extrabold text-white drop-shadow">{c.name}</span>
                              <span className="text-[10px] font-semibold text-white/80">{count} product{count === 1 ? '' : 's'}</span>
                            </div>
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-ink opacity-0 transition-opacity group-hover:opacity-100">
                              <ChevronRight className="h-4 w-4" />
                            </span>
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}