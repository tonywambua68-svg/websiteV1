import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, LayoutGrid } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import type { Category } from '@/lib/domain'

const GROUP_LABELS: Record<string, string> = {
  core: 'Shop by Category',
  catalogue: 'Catalogue',
  deals: 'Deals',
}

function groupLabel(key: string): string {
  if (GROUP_LABELS[key]) return GROUP_LABELS[key]
  return key.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

// Deterministic navy/blue gradient tile (data URL) so a category with no photo
// still shows a clean branded card with its name.
function tileGradient(name: string): string {
  const label = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#101820"/><stop offset="1" stop-color="#087BFF"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="200" y="158" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export default function Categories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [prodImages, setProdImages] = useState<Record<string, string>>({})

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) { setLoading(false); return }
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('menu_group', { ascending: true })
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        setCategories((data || []) as Category[])
        setLoading(false)
      })
    // Real product photo per category as a representative image fallback.
    supabase
      .from('products')
      .select('category_slug, image_url')
      .eq('publication_status', 'published')
      .not('image_url', 'is', null)
      .limit(1000)
      .then(({ data }) => {
        const map: Record<string, string> = {}
        for (const row of data || []) {
          const slug = (row as { category_slug: string }).category_slug
          const img = (row as { image_url: string | null }).image_url
          if (slug && img && !map[slug]) map[slug] = img
        }
        setProdImages(map)
      })
  }, [])

  const groups = useMemo(() => {
    const map = new Map<string, Category[]>()
    categories.forEach((c) => {
      const key = c.menu_group || 'catalogue'
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(c)
    })
    return Array.from(map.entries())
  }, [categories])

  return (
    <div className="min-h-screen bg-page pb-16">
      {/* Header band */}
      <section className="border-b border-line bg-ink text-white">
        <div className="wrap flex items-center gap-3 py-8 sm:py-10">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10">
            <LayoutGrid className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Shop by Category</h1>
            <p className="text-sm text-slate-300">Browse our catalogue by category, then pick a category to see its products.</p>
          </div>
        </div>
      </section>

      <div className="wrap pt-6">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-xl border border-line bg-white" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted">No categories available yet.</p>
        ) : (
          groups.map(([key, cats]) => (
            <section key={key} className="mb-8">
              <div className="mb-3 flex items-center gap-2 border-b border-line pb-2">
                <h2 className="font-display text-lg font-bold text-ink">{groupLabel(key)}</h2>
                <span className="rounded-full bg-muted/10 px-2 py-0.5 text-[11px] font-bold text-muted">{cats.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {cats.map((c) => (
                  <Link
                    key={c.id}
                    to={`/category/${c.slug}`}
                    className="group relative flex h-32 flex-col justify-end overflow-hidden rounded-xl border border-line bg-white p-3 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <img
                      src={c.image_url || prodImages[c.slug] || tileGradient(c.name)}
                      alt=""
                      aria-hidden
                      className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        const fb = prodImages[c.slug] || tileGradient(c.name)
                        if (e.currentTarget.src !== fb) e.currentTarget.src = fb
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="relative flex items-end justify-between gap-2">
                      <span className="line-clamp-2 text-sm font-extrabold text-white drop-shadow">{c.name}</span>
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-ink opacity-0 transition-opacity group-hover:opacity-100">
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  )
}