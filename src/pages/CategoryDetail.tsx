import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronRight, Check, Package, Plus, X } from 'lucide-react'
import RatingStars from '@/components/RatingStars'
import { getSupabase } from '@/lib/supabase'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { formatKES } from '@/lib/commerce'
import type { Category, CatalogueProduct } from '@/lib/domain'
import BannerSlot from '@/components/BannerSlot'

const PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22400%22%3E%3Crect width=%22400%22 height=%22400%22 fill=%22%23F1F5F9%22/%3E%3Ctext x=%22200%22 y=%22208%22 font-family=%22Arial%22 font-size=%2220%22 fill=%22%2394A3B8%22 text-anchor=%22middle%22%3ENo image%3C/text%3E%3C/svg%3E'

type SortKey = 'newest' | 'price_asc' | 'price_desc'

function uniq(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => !!v))).sort((a, b) => a.localeCompare(b))
}

export default function CategoryDetail() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { products, fetchProducts, loading } = useProductStore()
  const addItem = useCartStore((s) => s.addItem)
  const [category, setCategory] = useState<Category | null>(null)
  const [addedId, setAddedId] = useState<string | null>(null)

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase || !slug) return
    supabase.from('categories').select('*').eq('slug', slug).eq('is_active', true).maybeSingle()
      .then(({ data }) => setCategory((data as Category) || null))
    window.scrollTo({ top: 0 })
  }, [slug])

  useEffect(() => {
    if (slug) fetchProducts({ category: slug })
  }, [slug, fetchProducts])

  const items = useMemo(
    () => products.filter((p) => p.publication_status === 'published' || p.availability !== 'unavailable'),
    [products],
  )

  // Filter options derived from the real catalogue (only meaningful values).
  const options = useMemo(() => ({
    brands: uniq(items.map((p) => p.brand_name)),
    rams: uniq(items.map((p) => p.ram)),
    storages: uniq(items.map((p) => p.storage_capacity)),
    cpus: uniq(items.map((p) => p.processor_model)),
    screens: uniq(items.map((p) => p.screen_size)),
    maxPrice: items.reduce((m, p) => Math.max(m, p.selling_price), 0),
  }), [items])

  const selected = useMemo(() => ({
    brand: params.get('brand') || '',
    ram: params.get('ram') || '',
    storage: params.get('storage') || '',
    cpu: params.get('cpu') || '',
    screen: params.get('screen') || '',
    pmin: params.get('pmin') || '',
    pmax: params.get('pmax') || '',
    stock: params.get('stock') || '',
    sort: (params.get('sort') as SortKey) || 'newest',
  }), [params])

  const setParam = (key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  }

  const clearAll = () => setParams(new URLSearchParams(), { replace: true })

  const filtered = useMemo(() => {
    const pmin = selected.pmin ? Number(selected.pmin) : 0
    const pmax = selected.pmax ? Number(selected.pmax) : Infinity
    const list = items.filter((p) => {
      if (selected.brand && p.brand_name !== selected.brand) return false
      if (selected.ram && p.ram !== selected.ram) return false
      if (selected.storage && p.storage_capacity !== selected.storage) return false
      if (selected.cpu && p.processor_model !== selected.cpu) return false
      if (selected.screen && p.screen_size !== selected.screen) return false
      if (p.selling_price < pmin || p.selling_price > pmax) return false
      if (selected.stock === 'in' && (p.availability !== 'in_stock' && p.owned_available < 1 && p.supplier_available < 1)) return false
      return true
    })
    if (selected.sort === 'price_asc') list.sort((a, b) => a.selling_price - b.selling_price)
    else if (selected.sort === 'price_desc') list.sort((a, b) => b.selling_price - a.selling_price)
    return list
  }, [items, selected])

  const activeChips = [
    selected.brand && { key: 'brand', label: selected.brand },
    selected.ram && { key: 'ram', label: selected.ram },
    selected.storage && { key: 'storage', label: selected.storage },
    selected.cpu && { key: 'cpu', label: selected.cpu },
    selected.screen && { key: 'screen', label: selected.screen },
    (selected.pmin || selected.pmax) && { key: 'price', label: `${selected.pmin ? formatKES(Number(selected.pmin)) : 'KSh 0'} – ${selected.pmax ? formatKES(Number(selected.pmax)) : 'any'}` },
    selected.stock && { key: 'stock', label: 'In stock' },
  ].filter(Boolean) as Array<{ key: string; label: string }>

  const handleAdd = async (p: CatalogueProduct) => {
    const ok = await addItem(p, 1, true)
    if (ok) {
      setAddedId(p.id)
      setTimeout(() => setAddedId((cur) => (cur === p.id ? null : cur)), 1500)
    }
  }

  const title = category?.name || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  const hasFilters = activeChips.length > 0

  return (
    <div className="min-h-screen bg-page pb-16">
      <section className="border-b border-line bg-ink text-white">
        <div className="wrap py-6 sm:py-8">
          <nav className="mb-3 flex items-center gap-1.5 text-xs text-slate-400">
            <Link to="/categories" className="hover:text-white">Categories</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-200">{title}</span>
          </nav>
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{title}</h1>
              <p className="text-sm text-slate-300">
                {loading ? 'Loading products…' : `${filtered.length} of ${items.length} product${items.length === 1 ? '' : 's'}`}
              </p>
            </div>
          </div>
          {category?.description && <p className="mt-3 max-w-2xl text-sm text-slate-300">{category.description}</p>}
        </div>
      </section>

      <div className="wrap pt-6">
        <BannerSlot placement="category" className="mb-4" />

        {/* Filter bar (URL-synced) */}
        <div className="mb-4 rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <FilterSelect label="Brand" value={selected.brand} options={options.brands} onChange={(v) => setParam('brand', v)} />
            <FilterSelect label="RAM" value={selected.ram} options={options.rams} onChange={(v) => setParam('ram', v)} />
            <FilterSelect label="Storage" value={selected.storage} options={options.storages} onChange={(v) => setParam('storage', v)} />
            <FilterSelect label="Processor" value={selected.cpu} options={options.cpus} onChange={(v) => setParam('cpu', v)} />
            <FilterSelect label="Screen" value={selected.screen} options={options.screens} onChange={(v) => setParam('screen', v)} />
            <div>
              <label className="block text-[10px] font-extrabold uppercase text-muted">Sort</label>
              <select value={selected.sort} onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)} className="input mt-1 w-full !h-9 text-xs">
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div>
              <label className="block text-[10px] font-extrabold uppercase text-muted">Min Price (KSh)</label>
              <input type="number" min={0} value={selected.pmin} onChange={(e) => setParam('pmin', e.target.value)} placeholder="0" className="input mt-1 w-full !h-9 text-xs" />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase text-muted">Max Price (KSh)</label>
              <input type="number" min={0} value={selected.pmax} onChange={(e) => setParam('pmax', e.target.value)} placeholder={String(options.maxPrice)} className="input mt-1 w-full !h-9 text-xs" />
            </div>
            <label className="col-span-2 flex items-end">
              <span className="mr-2 inline-flex items-center gap-2 text-xs font-bold text-ink">
                <input type="checkbox" checked={selected.stock === 'in'} onChange={(e) => setParam('stock', e.target.checked ? 'in' : '')} className="h-4 w-4 rounded border-line" />
                In-stock only
              </span>
            </label>
          </div>

          {hasFilters && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => { if (chip.key === 'price') { setParam('pmin', ''); setParam('pmax', '') } else setParam(chip.key, '') }}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary"
                >
                  {chip.label} <X className="h-3 w-3" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="ml-1 text-[11px] font-bold text-error hover:underline">Clear all</button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-xl border border-line bg-white" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-line bg-white py-16 text-center">
            <p className="text-sm text-muted">{items.length === 0 ? 'No products in this category yet.' : 'No products match these filters.'}</p>
            {hasFilters ? <button type="button" onClick={clearAll} className="link-pill mt-4 inline-flex">Clear filters</button> : <Link to="/shop" className="link-pill mt-4 inline-flex">Browse all products →</Link>}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((p) => {
              const soldOut = p.availability !== 'in_stock' && p.owned_available < 1 && p.supplier_available < 1
              const onSale = p.comparison_price && p.comparison_price > p.selling_price
              return (
                <article key={p.id} className="group flex flex-col gap-4 rounded-xl border border-line bg-white p-4 shadow-xs transition hover:shadow-md sm:flex-row sm:items-center">
                  <div className="relative h-40 w-full shrink-0 sm:h-32 sm:w-32">
                    <Link to={`/product/${p.slug}`} className="relative block h-full w-full overflow-hidden rounded-xl border border-line bg-white">
                      <img src={p.image_url || PLACEHOLDER} alt={p.name} loading="lazy" className="h-full w-full object-contain p-2" />
                      {onSale && <span className="absolute left-2 top-2 rounded-md bg-error px-1.5 py-0.5 text-[10px] font-extrabold text-white">-{Math.round(((p.comparison_price! - p.selling_price) / p.comparison_price!) * 100)}%</span>}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleAdd(p)}
                      disabled={soldOut}
                      aria-label={`Add ${p.name} to cart`}
                      title={soldOut ? 'Out of stock' : 'Add to cart'}
                      className={`absolute bottom-2 right-2 z-10 grid h-9 w-9 place-items-center rounded-full text-white shadow-md transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${addedId === p.id ? 'bg-success' : 'bg-ink hover:scale-105'}`}
                    >
                      {addedId === p.id ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <Link to={`/product/${p.slug}`} className="line-clamp-2 font-display text-base font-extrabold text-ink hover:text-primary sm:text-lg">{p.name}</Link>
                    {p.brand_name && <p className="mt-0.5 text-xs font-semibold text-muted">{p.brand_name}</p>}
                    <div className="mt-1"><RatingStars rating={p.rating} count={p.review_count} /></div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.ram && <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.ram}</span>}
                      {p.storage_capacity && <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.storage_capacity}</span>}
                      {p.processor_model && <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.processor_model}</span>}
                    </div>
                    <p className="mt-2 text-[11px] font-semibold">{soldOut ? <span className="text-error">Sold out</span> : <span className="text-success">In stock</span>}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-line pt-3 sm:w-48 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                    <div className="text-right">
                      <p className="font-display text-lg font-extrabold text-ink">{formatKES(p.selling_price)}</p>
                      {onSale && <p className="text-xs text-muted line-through">{formatKES(p.comparison_price)}</p>}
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

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-[10px] font-extrabold uppercase text-muted">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input mt-1 w-full !h-9 text-xs">
        <option value="">All</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
}