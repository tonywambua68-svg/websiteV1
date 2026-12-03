import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronRight, Check, Package, Plus, X, SlidersHorizontal } from 'lucide-react'
import RatingStars from '@/components/RatingStars'
import { getSupabase } from '@/lib/supabase'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { formatKES } from '@/lib/commerce'
import { classifyProduct } from '@/lib/classification'
import { useCategoryNav } from '@/hooks/useCategoryNav'
import type { Category, CatalogueProduct } from '@/lib/domain'
import BannerSlot from '@/components/BannerSlot'

const PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22400%22%3E%3Crect width=%22400%22 height=%22400%22 fill=%22%23F1F5F9%22/%3E%3Ctext x=%22200%22 y=%22208%22 font-family=%22Arial%22 font-size=%2220%22 fill=%22%2394A3B8%22 text-anchor=%22middle%22%3ENo image%3C/text%3E%3C/svg%3E'

type SortKey = 'newest' | 'price_asc' | 'price_desc'

function uniq(values: (string | null | undefined)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => !!v))).sort((a, b) => a.localeCompare(b))
}

function parseList(value: string | null): string[] {
  return value ? value.split(',').map((v) => v.trim()).filter(Boolean) : []
}

// Collapse whitespace and trim so messy source values (e.g. leading tabs) show cleanly.
function norm(value: string | null | undefined): string {
  return (value || '').trim().replace(/\s+/g, ' ')
}

export default function CategoryDetail() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { products, fetchProducts, loading } = useProductStore()
  const addItem = useCartStore((s) => s.addItem)
  const { departments } = useCategoryNav()
  const [category, setCategory] = useState<Category | null>(null)
  const [addedId, setAddedId] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    let supabase: ReturnType<typeof getSupabase>
    try {
      supabase = getSupabase()
    } catch {
      return
    }
    if (!supabase || !slug) return
    supabase.from('categories').select('*').eq('slug', slug).eq('is_active', true).maybeSingle()
      .then(({ data }) => setCategory((data as Category) || null))
    window.scrollTo({ top: 0 })
  }, [slug])

  useEffect(() => {
    if (slug) fetchProducts({ category: slug })
  }, [slug, fetchProducts])

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerOpen])

  const items = useMemo(
    () => products.filter((p) => p.publication_status === 'published' && p.availability !== 'unavailable'),
    [products],
  )

  const options = useMemo(() => ({
    brands: uniq(items.map((p) => p.brand_name)),
    rams: uniq(items.map((p) => p.ram)),
    storages: uniq(items.map((p) => p.storage_capacity)),
    cpus: uniq(items.map((p) => p.processor_model)),
    screens: uniq(items.map((p) => p.screen_size)),
    graphics: uniq(items.map((p) => norm(p.graphics))),
    conditions: uniq(items.map((p) => p.laptop_condition)),
    maxPrice: items.reduce((m, p) => Math.max(m, p.selling_price), 0),
  }), [items])

  const collections = useMemo(
    () => uniq(items.flatMap((p) => p.collections ?? classifyProduct({
      name: p.name, model: p.model, description: p.description, categorySlug: p.category_slug,
      processor: p.processor_model, ram: p.ram, graphics: p.graphics,
    }).collections)),
    [items],
  )

  const selected = useMemo(() => ({
    brands: parseList(params.get('brand')),
    rams: parseList(params.get('ram')),
    storages: parseList(params.get('storage')),
    cpus: parseList(params.get('cpu')),
    screens: parseList(params.get('screen')),
    graphics: parseList(params.get('graphics')),
    conditions: parseList(params.get('condition')),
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

  const toggleMulti = (key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      const list = parseList(next.get(key))
      const idx = list.indexOf(value)
      if (idx >= 0) list.splice(idx, 1)
      else list.push(value)
      if (list.length) next.set(key, list.join(','))
      else next.delete(key)
      return next
    }, { replace: true })
  }

  const clearAll = () => setParams(new URLSearchParams(), { replace: true })

  const filtered = useMemo(() => {
    const pmin = selected.pmin ? Number(selected.pmin) : 0
    const pmax = selected.pmax ? Number(selected.pmax) : Infinity
    const list = items.filter((p) => {
      if (selected.brands.length && !selected.brands.includes(p.brand_name || '')) return false
      if (selected.rams.length && !selected.rams.includes(p.ram || '')) return false
      if (selected.storages.length && !selected.storages.includes(p.storage_capacity || '')) return false
      if (selected.cpus.length && !selected.cpus.includes(p.processor_model || '')) return false
      if (selected.screens.length && !selected.screens.includes(p.screen_size || '')) return false
      if (selected.graphics.length && !selected.graphics.includes(norm(p.graphics))) return false
      if (selected.conditions.length && !selected.conditions.includes(p.laptop_condition || '')) return false
      if (p.selling_price < pmin || p.selling_price > pmax) return false
      if (selected.stock === 'in' && (p.availability !== 'in_stock' && p.owned_available < 1 && p.supplier_available < 1)) return false
      return true
    })
    if (selected.sort === 'price_asc') list.sort((a, b) => a.selling_price - b.selling_price)
    else if (selected.sort === 'price_desc') list.sort((a, b) => b.selling_price - a.selling_price)
    return list
  }, [items, selected])

  const activeChips = [
    ...selected.brands.map((v) => ({ key: 'brand', value: v, label: v })),
    ...selected.rams.map((v) => ({ key: 'ram', value: v, label: v })),
    ...selected.storages.map((v) => ({ key: 'storage', value: v, label: v })),
    ...selected.cpus.map((v) => ({ key: 'cpu', value: v, label: v })),
    ...selected.screens.map((v) => ({ key: 'screen', value: v, label: v })),
    ...selected.graphics.map((v) => ({ key: 'graphics', value: v, label: v })),
    ...selected.conditions.map((v) => ({ key: 'condition', value: v, label: v })),
    ...((selected.pmin || selected.pmax) ? [{ key: 'price', value: '', label: `${selected.pmin ? formatKES(Number(selected.pmin)) : 'KSh 0'} – ${selected.pmax ? formatKES(Number(selected.pmax)) : 'any'}` }] : []),
    ...(selected.stock ? [{ key: 'stock', value: '', label: 'In stock' }] : []),
  ]
  const activeCount = activeChips.length

  const removeChip = (chip: { key: string; value: string }) => {
    if (chip.key === 'price') { setParam('pmin', ''); setParam('pmax', '') }
    else if (chip.key === 'stock') setParam('stock', '')
    else if (chip.value) toggleMulti(chip.key, chip.value)
  }

  const handleAdd = async (p: CatalogueProduct) => {
    const ok = await addItem(p, 1, true)
    if (ok) {
      setAddedId(p.id)
      setTimeout(() => setAddedId((cur) => (cur === p.id ? null : cur)), 1500)
    }
  }

  const title = category?.name || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  const hasFilters = activeCount > 0
  const dept = departments.find((d) => d.slug === slug)
  const subcategories = dept?.children ?? []

  const facetSections: Array<{ key: string; label: string; values: string[] }> = [
    { key: 'brand', label: 'Brand', values: options.brands },
    { key: 'ram', label: 'RAM', values: options.rams },
    { key: 'storage', label: 'Storage', values: options.storages },
    { key: 'cpu', label: 'Processor', values: options.cpus },
    { key: 'screen', label: 'Screen size', values: options.screens },
    { key: 'graphics', label: 'Graphics', values: options.graphics },
    { key: 'condition', label: 'Condition', values: options.conditions },
  ]

  const listFor = (key: string): string[] =>
    key === 'brand' ? selected.brands : key === 'ram' ? selected.rams : key === 'storage' ? selected.storages :
    key === 'cpu' ? selected.cpus : key === 'screen' ? selected.screens : key === 'graphics' ? selected.graphics :
    key === 'condition' ? selected.conditions : []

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
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10"><Package className="h-6 w-6" /></div>
            <div>
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{title}</h1>
              <p className="text-sm text-slate-300">{loading ? 'Loading products…' : `${filtered.length} of ${items.length} product${items.length === 1 ? '' : 's'}`}</p>
            </div>
          </div>
          {category?.description && <p className="mt-3 max-w-2xl text-sm text-slate-300">{category.description}</p>}

          {/* Subcategory shortcuts (real children only) */}
          {subcategories.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {subcategories.map((child) => (
                <Link key={child.slug} to={`/category/${child.slug}`} className="rounded-full border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/15">
                  {child.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="wrap pt-6">
        <BannerSlot placement="category" className="mb-4" />

        {/* Popular brands (real catalogue data) */}
        {options.brands.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-muted">Top brands</span>
            {options.brands.slice(0, 8).map((b) => (
              <button key={b} type="button" onClick={() => setParam('brand', selected.brands[0] === b && selected.brands.length === 1 ? '' : b)}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition ${selected.brands.includes(b) ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink hover:border-primary hover:text-primary'}`}>
                {b}
              </button>
            ))}
          </div>
        )}

        {/* Toolbar: mobile Filter button + desktop quick bar */}
        <div className="mb-4">
          <div className="mb-3 flex items-center justify-between gap-2 lg:hidden">
            <button type="button" onClick={() => setDrawerOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-bold text-ink shadow-xs">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              Filters
              {activeCount > 0 && <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-extrabold text-white">{activeCount}</span>}
            </button>
            <span className="text-xs font-semibold text-muted">{filtered.length} result{filtered.length === 1 ? '' : 's'}</span>
          </div>

          <div className="hidden rounded-xl border border-line bg-white p-3 shadow-xs sm:p-4 lg:block">
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
              <FilterSelect label="Brand" values={selected.brands} options={options.brands} onChange={(v) => setParam('brand', v)} />
              <FilterSelect label="RAM" values={selected.rams} options={options.rams} onChange={(v) => setParam('ram', v)} />
              <FilterSelect label="Storage" values={selected.storages} options={options.storages} onChange={(v) => setParam('storage', v)} />
              <FilterSelect label="Processor" values={selected.cpus} options={options.cpus} onChange={(v) => setParam('cpu', v)} />
              <FilterSelect label="Screen" values={selected.screens} options={options.screens} onChange={(v) => setParam('screen', v)} />
              <FilterSelect label="Graphics" values={selected.graphics} options={options.graphics} onChange={(v) => setParam('graphics', v)} />
              <FilterSelect label="Condition" values={selected.conditions} options={options.conditions} onChange={(v) => setParam('condition', v)} />
              <div>
                <label className="block text-[10px] font-extrabold uppercase text-muted">Sort</label>
                <select value={selected.sort} onChange={(e) => setParam('sort', e.target.value === 'newest' ? '' : e.target.value)} className="input mt-1 w-full !h-9 text-xs">
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              <div><label className="block text-[10px] font-extrabold uppercase text-muted">Min (KSh)</label><input type="number" min={0} value={selected.pmin} onChange={(e) => setParam('pmin', e.target.value)} placeholder="0" className="input mt-1 w-full !h-9 text-xs" /></div>
              <div><label className="block text-[10px] font-extrabold uppercase text-muted">Max (KSh)</label><input type="number" min={0} value={selected.pmax} onChange={(e) => setParam('pmax', e.target.value)} placeholder={String(options.maxPrice)} className="input mt-1 w-full !h-9 text-xs" /></div>
              <label className="col-span-2 flex items-end"><span className="mr-2 inline-flex items-center gap-2 text-xs font-bold text-ink"><input type="checkbox" checked={selected.stock === 'in'} onChange={(e) => setParam('stock', e.target.checked ? 'in' : '')} className="h-4 w-4 rounded border-line" />In-stock only</span></label>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => setDrawerOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-ink hover:border-primary hover:text-primary"><SlidersHorizontal className="h-3.5 w-3.5" />More filters</button>
              {hasFilters && <button type="button" onClick={clearAll} className="text-xs font-bold text-error hover:underline">Clear all</button>}
              <span className="ml-auto text-xs font-semibold text-muted">{filtered.length} result{filtered.length === 1 ? '' : 's'}</span>
            </div>
          </div>

          {hasFilters && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {activeChips.map((chip, i) => (
                <button key={`${chip.key}-${chip.value}-${i}`} type="button" onClick={() => removeChip(chip)} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                  {chip.label} <X className="h-3 w-3" />
                </button>
              ))}
              <button type="button" onClick={clearAll} className="ml-1 text-[11px] font-bold text-error hover:underline">Clear all</button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-xl border border-line bg-white" />)}</div>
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
                    <button type="button" onClick={() => handleAdd(p)} disabled={soldOut} aria-label={`Add ${p.name} to cart`} title={soldOut ? 'Out of stock' : 'Add to cart'} className={`absolute bottom-2 right-2 z-10 grid h-9 w-9 place-items-center rounded-full text-white shadow-md transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${addedId === p.id ? 'bg-success' : 'bg-ink hover:scale-105'}`}>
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
                    <div className="text-right"><p className="font-display text-lg font-extrabold text-ink">{formatKES(p.selling_price)}</p>{onSale && <p className="text-xs text-muted line-through">{formatKES(p.comparison_price)}</p>}</div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {/* Relevant collections (real data) */}
        {collections.length > 0 && (
          <div className="mt-10">
            <h2 className="font-display text-lg font-extrabold text-ink">Shop by Collection</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {collections.map((c) => (
                <Link key={c} to={`/shop?collection=${encodeURIComponent(c)}`} className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-ink hover:border-primary hover:text-primary">
                  {c}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile filter drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button type="button" aria-label="Close filters" onClick={() => setDrawerOpen(false)} className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col rounded-t-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="font-display text-base font-extrabold text-ink">Filters</h2>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full bg-mist text-ink"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
              {facetSections.filter((s) => s.values.length > 0).map((section) => (
                <details key={section.key} open className="rounded-lg border border-line p-3">
                  <summary className="cursor-pointer list-none text-xs font-extrabold uppercase tracking-wide text-ink">{section.label}</summary>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {section.values.map((v) => {
                      const checked = listFor(section.key).includes(v)
                      return (
                        <label key={v} className="flex items-center gap-2 text-xs font-semibold text-ink">
                          <input type="checkbox" checked={checked} onChange={() => toggleMulti(section.key, v)} className="h-4 w-4 rounded border-line" />
                          <span className="truncate">{v}</span>
                        </label>
                      )
                    })}
                  </div>
                </details>
              ))}
              <details open className="rounded-lg border border-line p-3">
                <summary className="cursor-pointer list-none text-xs font-extrabold uppercase tracking-wide text-ink">Price range (KSh)</summary>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input type="number" min={0} value={selected.pmin} onChange={(e) => setParam('pmin', e.target.value)} placeholder="Min" className="input w-full !h-9 text-xs" />
                  <input type="number" min={0} value={selected.pmax} onChange={(e) => setParam('pmax', e.target.value)} placeholder={String(options.maxPrice)} className="input w-full !h-9 text-xs" />
                </div>
              </details>
              <details open className="rounded-lg border border-line p-3">
                <summary className="cursor-pointer list-none text-xs font-extrabold uppercase tracking-wide text-ink">Availability</summary>
                <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-ink"><input type="checkbox" checked={selected.stock === 'in'} onChange={(e) => setParam('stock', e.target.checked ? 'in' : '')} className="h-4 w-4 rounded border-line" />In-stock only</label>
              </details>
            </div>
            <div className="border-t border-line p-3">
              <div className="mb-2 text-center text-xs font-bold text-muted">{filtered.length} matching product{filtered.length === 1 ? '' : 's'}</div>
              <div className="flex gap-2">
                <button type="button" onClick={clearAll} className="btn btn-outline !h-11 flex-1 text-sm font-bold">Clear all</button>
                <button type="button" onClick={() => setDrawerOpen(false)} className="btn btn-primary !h-11 flex-[2] text-sm font-bold">Apply filters</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FilterSelect({ label, values, options, onChange }: { label: string; values: string[]; options: string[]; onChange: (v: string) => void }) {
  const value = values[0] || ''
  return (
    <div>
      <label className="block text-[10px] font-extrabold uppercase text-muted">{label}{values.length > 1 ? ` (${values.length})` : ''}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input mt-1 w-full !h-9 text-xs">
        <option value="">All</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  )
}