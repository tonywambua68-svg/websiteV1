import { FormEvent, useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES } from '@/lib/commerce'
import {
  Plus,
  Save,
  Trash2,
  Eye,
  Pencil,
  ArrowUp,
  ArrowDown,
  Search,
  X,
  LayoutGrid,
  Image as ImageIcon,
  Layers,
  Play,
} from 'lucide-react'

interface Collection {
  id: string
  name: string
  slug: string
  description: string | null
  image_url: string | null
  sort_order: number
  is_active: boolean
  seo_title: string | null
  seo_description: string | null
  seo_focus_keyword: string | null
  product_count?: number
}

interface ProductLite {
  id: string
  name: string
  slug: string
  selling_price: number
  image_url: string | null
  brand_name: string | null
  category_name: string | null
}

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

const EMPTY_FORM = {
  name: '',
  slug: '',
  description: '',
  image_url: '',
  sort_order: '0',
  is_active: true,
  seo_title: '',
  seo_description: '',
  seo_focus_keyword: '',
}

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export default function AdminCollections() {
  const [collections, setCollections] = useState<Collection[]>([])
  const [products, setProducts] = useState<ProductLite[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [search, setSearch] = useState('')
  const [assignedProducts, setAssignedProducts] = useState<string[]>([])
  const [preview, setPreview] = useState<Collection | null>(null)

  const load = async () => {
    setLoading(true)
    setMessage(null)
    const supabase = getSupabase()
    if (!supabase) {
      setMessage('Database not configured.')
      setLoading(false)
      return
    }
    const [colRes, prodRes] = await Promise.all([
      supabase.from('product_collections').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('products')
        .select('id, name, slug, selling_price, image_url, brand_name, category_name')
        .order('name')
        .limit(500),
    ])
    if (colRes.error) setMessage(`Could not load collections: ${colRes.error.message}`)
    else setCollections((colRes.data ?? []) as Collection[])

    if (prodRes.error) setMessage(`Could not load products: ${prodRes.error.message}`)
    else setProducts((prodRes.data ?? []) as ProductLite[])

    // Load product counts per collection
    try {
      const { data: linkData } = await supabase
        .from('product_collection_links')
        .select('collection_id')
      if (linkData) {
        const counts: Record<string, number> = {}
        for (const l of linkData) {
          counts[l.collection_id] = (counts[l.collection_id] || 0) + 1
        }
        setCollections((cols) =>
          cols.map((c) => ({ ...c, product_count: counts[c.id] || 0 }))
        )
      }
    } catch {
      /* ignore count errors */
    }

    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const productMap = useMemo(() => {
    const m = new Map<string, ProductLite>()
    for (const p of products) m.set(p.id, p)
    return m
  }, [products])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand_name?.toLowerCase().includes(q) ||
        p.category_name?.toLowerCase().includes(q)
    )
  }, [products, search])

  const resetForm = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setAssignedProducts([])
    setSearch('')
  }

  const edit = (c: Collection) => {
    setEditingId(c.id)
    setForm({
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      image_url: c.image_url ?? '',
      sort_order: String(c.sort_order ?? 0),
      is_active: c.is_active,
      seo_title: c.seo_title ?? '',
      seo_description: c.seo_description ?? '',
      seo_focus_keyword: c.seo_focus_keyword ?? '',
    })
    // Load currently assigned products
    const supabase = getSupabase()
    if (supabase) {
      supabase
        .from('product_collection_links')
        .select('product_id')
        .eq('collection_id', c.id)
        .then(({ data }) => {
          setAssignedProducts((data ?? []).map((r: any) => r.product_id))
        })
    }
    setSearch('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleProduct = (id: string) => {
    setAssignedProducts((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setMessage('A collection name is required.')
      return
    }
    const slug = form.slug.trim() || toSlug(form.name)
    setSaving(true)
    setMessage(null)
    const supabase = getSupabase()
    if (!supabase) {
      setMessage('Database not configured.')
      setSaving(false)
      return
    }

    const payload = {
      name: form.name.trim(),
      slug,
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
      seo_title: form.seo_title.trim() || null,
      seo_description: form.seo_description.trim() || null,
      seo_focus_keyword: form.seo_focus_keyword.trim() || null,
      updated_at: new Date().toISOString(),
    }

    if (editingId) {
      const { error } = await supabase
        .from('product_collections')
        .update(payload)
        .eq('id', editingId)
      if (error) {
        setSaving(false)
        return setMessage(`Could not update collection: ${error.message}`)
      }
    } else {
      const { data, error } = await supabase
        .from('product_collections')
        .insert(payload)
        .select('id')
        .single()
      if (error) {
        setSaving(false)
        return setMessage(`Could not create collection: ${error.message}`)
      }
      // Reassign editingId to the new collection so we can link products
      setEditingId(data.id)
    }

    // Replace product links
    const collectionId = editingId
    const { error: delErr } = await supabase
      .from('product_collection_links')
      .delete()
      .eq('collection_id', collectionId)
    if (delErr) {
      setSaving(false)
      return setMessage(`Could not update product assignments: ${delErr.message}`)
    }

    if (assignedProducts.length > 0) {
      const { error: linkErr } = await supabase.from('product_collection_links').insert(
        assignedProducts.map((pid) => ({
          product_id: pid,
          collection_id: collectionId,
        }))
      )
      if (linkErr) {
        setSaving(false)
        return setMessage(`Could not link products: ${linkErr.message}`)
      }
    }

    setMessage(editingId ? 'Collection updated.' : 'Collection created.')
    resetForm()
    await load()
    setSaving(false)
  }

  const remove = async (id: string) => {
    if (!window.confirm('Delete this collection? Products will not be deleted, only unlinked.')) return
    const supabase = getSupabase()
    if (!supabase) return
    const { error } = await supabase.from('product_collections').delete().eq('id', id)
    if (error) setMessage(`Could not delete: ${error.message}`)
    else {
      setMessage('Collection deleted.')
      if (editingId === id) resetForm()
      await load()
    }
  }

  const move = async (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= collections.length) return
    const a = collections[index]
    const b = collections[target]
    const supabase = getSupabase()
    if (!supabase) return
    const aPos = a.sort_order
    const bPos = b.sort_order === aPos ? aPos + dir : b.sort_order
    await Promise.all([
      supabase.from('product_collections').update({ sort_order: bPos }).eq('id', a.id),
      supabase.from('product_collections').update({ sort_order: aPos }).eq('id', b.id),
    ])
    await load()
  }

  const toggleActive = async (id: string, current: boolean) => {
    const supabase = getSupabase()
    if (!supabase) return
    const { error } = await supabase
      .from('product_collections')
      .update({ is_active: !current })
      .eq('id', id)
    if (error) setMessage(`Could not update: ${error.message}`)
    else await load()
  }

  return (
    <AdminLayout
      title="Collections"
      subtitle="Manage customer-use collections and product assignments"
      actions={
        <button type="button" onClick={load} className="btn btn-outline !h-9 text-xs font-bold px-3">
          Refresh
        </button>
      }
    >
      <div className="space-y-5">
        {message && (
          <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{message}</div>
        )}

        {/* EDITOR */}
        <form onSubmit={save} className="rounded-xl border border-line bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-ink">
              {editingId ? 'Edit Collection' : 'New Collection'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs font-bold text-muted hover:text-ink">
                Cancel edit
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Collection Name *</span>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="e.g. Student Laptops"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Slug</span>
              <input
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="student-laptops"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Description</span>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={2}
                maxLength={500}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="Short description shown to customers"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Image URL</span>
              <input
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="https://… (optional)"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Sort Order</span>
              <input
                type="number"
                min={0}
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">SEO Title</span>
              <input
                value={form.seo_title}
                onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                maxLength={160}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="Student Laptops - Affordable Computers for Study"
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">SEO Description</span>
              <textarea
                value={form.seo_description}
                onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
                rows={2}
                maxLength={300}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="Affordable laptops for school and university students in Kenya."
              />
            </label>

            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">SEO Focus Keyword</span>
              <input
                value={form.seo_focus_keyword}
                onChange={(e) => setForm({ ...form, seo_focus_keyword: e.target.value })}
                maxLength={80}
                className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary"
                placeholder="student laptops Kenya"
              />
            </label>
          </div>

          {/* Product selector */}
          <div className="mt-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted">
                Products ({assignedProducts.length} assigned)
              </span>
              {assignedProducts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAssignedProducts([])}
                  className="text-[11px] font-bold text-muted hover:text-ink"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-primary"
                placeholder="Search products by name"
              />
            </div>
            <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-line">
              {filteredProducts.length === 0 ? (
                <p className="p-3 text-xs text-muted">No products found.</p>
              ) : (
                filteredProducts.map((p) => {
                  const checked = assignedProducts.includes(p.id)
                  return (
                    <label
                      key={p.id}
                      className={`flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2 last:border-b-0 ${
                        checked ? 'bg-emerald/5' : 'hover:bg-mist'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProduct(p.id)}
                        className="h-4 w-4 accent-emerald"
                      />
                      <img src={p.image_url || PLACEHOLDER} alt="" className="h-9 w-9 rounded object-contain" />
                      <div className="min-w-0 flex-1">
                        <span className="truncate text-xs text-ink">{p.name}</span>
                        <span className="text-[10px] text-muted">{p.brand_name || 'Generic'} · {p.category_name || 'General'}</span>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-ink">{formatKES(p.selling_price)}</span>
                    </label>
                  )
                })
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-ink">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 accent-emerald"
              />
              Active on website
            </label>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={() => setPreview(buildPreviewCollection())}
                className="btn btn-outline !h-9 text-xs font-bold px-3"
              >
                <Eye className="h-3.5 w-3.5" /> Preview
              </button>
              <button type="submit" disabled={saving} className="btn btn-primary !h-9 text-xs font-bold px-4 disabled:opacity-50">
                <Save className="h-3.5 w-3.5" /> {editingId ? 'Save changes' : 'Create collection'}
              </button>
            </div>
          </div>
        </form>

        {/* LIST */}
        <div className="rounded-xl border border-line bg-card">
          <div className="border-b border-line px-4 py-3">
            <h2 className="font-display text-sm font-bold text-ink">Collections ({collections.length})</h2>
          </div>
          {loading ? (
            <p className="p-6 text-center text-sm text-muted">Loading…</p>
          ) : collections.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">
              No collections yet. Create one above to organise products by customer use.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {collections.map((c, i) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="text-muted hover:text-ink disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, 1)}
                      disabled={i === collections.length - 1}
                      className="text-muted hover:text-ink disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => edit(c)}
                        className="truncate text-sm font-bold text-ink hover:text-primary"
                      >
                        {c.name}
                      </button>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          c.is_active ? 'bg-emerald/10 text-emerald' : 'bg-mist text-muted'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Hidden'}
                      </span>
                      {c.product_count != null && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                          {c.product_count} product{c.product_count !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted">{c.description || 'No description'} · sort {c.sort_order}</p>
                    {c.slug && (
                      <p className="text-[10px] text-muted truncate max-w-xs">{`/shop?collection=${c.slug}`}</p>
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleActive(c.id, c.is_active)}
                      className={`btn btn-outline !h-8 px-2 text-[11px] font-bold ${c.is_active ? 'text-error' : 'text-success'}`}
                    >
                      {c.is_active ? <X className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => edit(c)}
                      className="btn btn-outline !h-8 px-2 text-[11px] font-bold"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(c.id)}
                      className="btn btn-outline !h-8 px-2 text-[11px] font-bold text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {preview && (
          <PreviewModal collection={preview} productMap={productMap} onClose={() => setPreview(null)} />
        )}
      </div>
    </AdminLayout>
  )
}

function buildPreviewCollection(): Collection {
  const form = EMPTY_FORM // placeholder, replaced by caller state
  return {
    id: 'preview',
    name: 'Preview Collection',
    slug: 'preview-collection',
    description: null,
    image_url: null,
    sort_order: 0,
    is_active: true,
    seo_title: null,
    seo_description: null,
    seo_focus_keyword: null,
  }
}

function PreviewModal({
  collection,
  productMap,
  onClose,
}: {
  collection: Collection
  productMap: Map<string, ProductLite>
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-page p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Preview</p>
          <button type="button" onClick={onClose} className="text-muted hover:text-ink" aria-label="Close preview">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-hidden rounded-xl border border-line">
          {collection.image_url && (
            <img src={collection.image_url} alt="" className="h-32 w-full object-cover" />
          )}
          <div className="p-4">
            <h3 className="font-display text-lg font-bold text-ink">{collection.name}</h3>
            {collection.description && (
              <p className="mt-1 text-xs text-muted">{collection.description}</p>
            )}
            <p className="mt-2 text-[10px] text-muted truncate max-w-xs">{`/shop?collection=${collection.slug}`}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
