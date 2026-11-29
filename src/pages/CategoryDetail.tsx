import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Check, Package, Plus, Star } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { formatKES } from '@/lib/commerce'
import type { Category, CatalogueProduct } from '@/lib/domain'
import BannerSlot from '@/components/BannerSlot'

const PLACEHOLDER = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22400%22%3E%3Crect width=%22400%22 height=%22400%22 fill=%22%23F1F5F9%22/%3E%3Ctext x=%22200%22 y=%22208%22 font-family=%22Arial%22 font-size=%2220%22 fill=%22%2394A3B8%22 text-anchor=%22middle%22%3ENo image%3C/text%3E%3C/svg%3E'

export default function CategoryDetail() {
  const { slug = '' } = useParams()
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

  const handleAdd = async (p: CatalogueProduct) => {
    const ok = await addItem(p, 1, true)
    if (ok) {
      setAddedId(p.id)
      setTimeout(() => setAddedId((cur) => (cur === p.id ? null : cur)), 1500)
    }
  }

  const title = category?.name || slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  return (
    <div className="min-h-screen bg-page pb-16">
      {/* Breadcrumb + category hero band (distinct from Shop) */}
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
                {loading ? 'Loading products…' : `${items.length} product${items.length === 1 ? '' : 's'} available`}
              </p>
            </div>
          </div>
          {category?.description && (
            <p className="mt-3 max-w-2xl text-sm text-slate-300">{category.description}</p>
          )}
        </div>
      </section>

      <div className="wrap pt-6">
        <BannerSlot placement="category" className="mb-4" />
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-xl border border-line bg-white" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-line bg-white py-16 text-center">
            <p className="text-sm text-muted">No products in this category yet.</p>
            <Link to="/shop" className="link-pill mt-4 inline-flex">Browse all products →</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((p) => {
              const soldOut = p.availability !== 'in_stock' && p.owned_available < 1 && p.supplier_available < 1
              const onSale = p.comparison_price && p.comparison_price > p.selling_price
              return (
                <article
                  key={p.id}
                  className="group flex flex-col gap-4 rounded-xl border border-line bg-white p-4 shadow-xs transition hover:shadow-md sm:flex-row sm:items-center"
                >
                  <div className="relative h-40 w-full shrink-0 sm:h-32 sm:w-32">
                    <Link to={`/product/${p.slug}`} className="relative block h-full w-full overflow-hidden rounded-xl border border-line bg-white">
                      <img src={p.image_url || PLACEHOLDER} alt={p.name} loading="lazy" className="h-full w-full object-contain p-2" />
                      {onSale && (
                        <span className="absolute left-2 top-2 rounded-md bg-error px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                          -{Math.round(((p.comparison_price! - p.selling_price) / p.comparison_price!) * 100)}%
                        </span>
                      )}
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
                    <Link to={`/product/${p.slug}`} className="line-clamp-2 font-display text-base font-extrabold text-ink hover:text-primary sm:text-lg">
                      {p.name}
                    </Link>
                    {p.brand_name && <p className="mt-0.5 text-xs font-semibold text-muted">{p.brand_name}</p>}
                    {p.review_count > 0 && p.rating > 0 && (
                      <div className="mt-1 flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-amber text-amber" />
                        <span className="text-xs font-bold text-ink">{p.rating.toFixed(1)}</span>
                        <span className="text-[11px] text-muted">({p.review_count})</span>
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.ram && <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.ram}</span>}
                      {p.storage_capacity && <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.storage_capacity}</span>}
                      {p.processor_model && <span className="rounded-md bg-muted/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.processor_model}</span>}
                    </div>
                    <p className="mt-2 text-[11px] font-semibold">
                      {soldOut
                        ? <span className="text-error">Sold out</span>
                        : <span className="text-success">In stock</span>}
                    </p>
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