import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import type { Category } from '@/lib/domain'
import { slugify } from '@/lib/commerce'
import { Plus, Layers, ToggleLeft, ToggleRight, Trash2, ImageIcon, Pencil, X, ArrowUp, ArrowDown } from 'lucide-react'

async function uploadCategoryImage(file: File): Promise<string> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Storage is not configured.')
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `categories/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from('banners').upload(path, file, { upsert: false, cacheControl: '31536000' })
  if (error) throw error
  const { data } = supabase.storage.from('banners').getPublicUrl(path)
  return data.publicUrl
}

type FormState = {
  name: string
  slug: string
  parent_id: string
  description: string
  menu_group: string
  sort_order: string
  seo_title: string
  seo_description: string
  seo_focus_keyword: string
  seo_social_title: string
  seo_social_description: string
}

const EMPTY_FORM: FormState = {
  name: '', slug: '', parent_id: '', description: '', menu_group: 'use', sort_order: '100',
  seo_title: '', seo_description: '', seo_focus_keyword: '', seo_social_title: '', seo_social_description: '',
}

export default function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null)
  const [reassignTo, setReassignTo] = useState('')

  const loadCategories = async () => {
    const supabase = getSupabase()
    if (!supabase) { setCategories([]); setMessage('Store database is not configured.'); return }
    const [catRes, prodRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('catalogue_products').select('category_slug'),
    ])
    if (catRes.error) { setCategories([]); setMessage(`Could not load categories: ${catRes.error.message}`); return }
    const cats = (catRes.data ?? []) as Category[]
    setCategories(cats)
    const c: Record<string, number> = {}
    ;(prodRes.data ?? []).forEach((p: { category_slug: string }) => { c[p.category_slug] = (c[p.category_slug] || 0) + 1 })
    setCounts(c)
  }

  useEffect(() => { loadCategories() }, [])

  const sorted = useMemo(() => [...categories].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)), [categories])
  const roots = sorted.filter((c) => !c.parent_id)

  const resetForm = () => { setForm(EMPTY_FORM); setEditingId(null) }

  const handleNameChange = (nameVal: string) => setForm((p) => ({ ...p, name: nameVal, slug: slugify(nameVal) }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null); setMessage(null)
    const supabase = getSupabase()
    if (!supabase) { setError('Store database is not configured.'); return }
    const slug = form.slug.trim() || slugify(form.name)
    if (!form.name.trim() || !slug) { setError('Name and slug are required.'); return }

    // Duplicate slug guard (excluding the category being edited)
    const dup = categories.find((c) => c.slug === slug && c.id !== editingId)
    if (dup) { setError(`A category with slug "${slug}" already exists.`); return }

    // Prevent circular parent (a category cannot be its own parent)
    if (editingId && form.parent_id === editingId) { setError('A category cannot be its own parent.'); return }

    const payload = {
      name: form.name.trim(),
      slug,
      parent_id: form.parent_id || null,
      description: form.description.trim(),
      menu_group: form.menu_group,
      sort_order: Number(form.sort_order) || 100,
      seo_title: form.seo_title.trim() || null,
      seo_description: form.seo_description.trim() || null,
      seo_focus_keyword: form.seo_focus_keyword.trim() || null,
      seo_social_title: form.seo_social_title.trim() || null,
      seo_social_description: form.seo_social_description.trim() || null,
    }

    setLoading(true)
    if (editingId) {
      const { error } = await supabase.from('categories').update(payload).eq('id', editingId)
      if (error) setError(`Update failed: ${error.message}`)
      else { setMessage(`Category "${payload.name}" updated.`); resetForm(); loadCategories() }
    } else {
      const { error } = await supabase.from('categories').insert({ ...payload, is_active: true })
      if (error) setError(`Create failed: ${error.message}`)
      else { setMessage(`Category "${payload.name}" created.`); resetForm(); loadCategories() }
    }
    setLoading(false)
  }

  const toggleActive = async (cat: Category) => {
    const supabase = getSupabase()
    if (!supabase) return
    const next = !cat.is_active
    const { error } = await supabase.from('categories').update({ is_active: next }).eq('id', cat.id)
    if (error) setError(`Could not update ${cat.name}: ${error.message}`)
    else setMessage(`${cat.name} ${next ? 'activated' : 'deactivated'}.`)
    loadCategories()
  }

  const handleImageUpload = async (cat: Category, file: File | undefined) => {
    if (!file) return
    const supabase = getSupabase()
    if (!supabase) { setError('Storage is not configured.'); return }
    setMessage(`Uploading image for ${cat.name}…`)
    try {
      const url = await uploadCategoryImage(file)
      const { error } = await supabase.from('categories').update({ image_url: url }).eq('id', cat.id)
      if (error) throw error
      setMessage(`Image updated for ${cat.name}.`)
      loadCategories()
    } catch (err) { setError(`Image upload failed: ${(err as Error).message}`) }
  }

  const performDelete = async (cat: Category, reassignToId: string | null) => {
    const supabase = getSupabase()
    if (!supabase) return
    setError(null); setMessage(null)
    if (reassignToId) {
      // Move products in this category to the chosen destination.
      const { error: upErr } = await supabase.from('products').update({ category_id: reassignToId }).eq('category_id', cat.id)
      if (upErr) { setError(`Could not reassign products: ${upErr.message}`); return }
      // Move any subcategories under the destination too.
      const { error: childErr } = await supabase.from('categories').update({ parent_id: reassignToId }).eq('parent_id', cat.id)
      if (childErr) { setError(`Could not reassign subcategories: ${childErr.message}`); return }
    }
    const { error } = await supabase.from('categories').delete().eq('id', cat.id)
    if (error) { setError(`Delete failed: ${error.message}`); return }
    setMessage(reassignToId ? `Category "${cat.name}" deleted; its products and subcategories were moved.` : `Category "${cat.name}" deleted.`)
    if (editingId === cat.id) resetForm()
    setPendingDelete(null); setReassignTo('')
    loadCategories()
  }

  const handleDelete = (cat: Category) => {
    setError(null); setMessage(null)
    const productCount = counts[cat.slug] || 0
    const hasChildren = categories.some((c) => c.parent_id === cat.id)
    if (productCount > 0 || hasChildren) {
      // Open the reassign dialog instead of blocking.
      setReassignTo('')
      setPendingDelete(cat)
      return
    }
    if (!window.confirm(`Delete category "${cat.name}"? This cannot be undone.`)) return
    void performDelete(cat, null)
  }

  const move = async (cat: Category, dir: -1 | 1) => {
    const supabase = getSupabase()
    if (!supabase) return
    const siblings = sorted.filter((c) => c.parent_id === cat.parent_id)
    const idx = siblings.findIndex((c) => c.id === cat.id)
    const swap = siblings[idx + dir]
    if (!swap) return
    await supabase.from('categories').update({ sort_order: swap.sort_order }).eq('id', cat.id)
    await supabase.from('categories').update({ sort_order: cat.sort_order }).eq('id', swap.id)
    loadCategories()
  }

  const startEdit = (cat: Category) => {
    setEditingId(cat.id)
    setForm({
      name: cat.name, slug: cat.slug, parent_id: cat.parent_id || '', description: cat.description || '',
      menu_group: cat.menu_group || 'use', sort_order: String(cat.sort_order),
      seo_title: cat.seo_title || '', seo_description: cat.seo_description || '', seo_focus_keyword: cat.seo_focus_keyword || '',
      seo_social_title: cat.seo_social_title || '', seo_social_description: cat.seo_social_description || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const parentOptions = roots.filter((c) => c.id !== editingId)

  return (
    <AdminLayout title="Product Categories" subtitle="Create, edit, reorder and manage departments, subcategories and SEO">
      {message && <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep">{message}</div>}
      {error && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-bold text-error">{error}</div>}

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
          <div className="border-b border-line bg-mist px-5 py-3">
            <h2 className="font-display text-sm font-bold text-ink">Categories ({categories.length})</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-[11px] font-extrabold uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Name &amp; Slug</th>
                <th className="px-3 py-3">Parent</th>
                <th className="px-3 py-3">Products</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sorted.map((c) => {
                const parent = categories.find((p) => p.id === c.parent_id)
                const siblings = sorted.filter((x) => x.parent_id === c.parent_id)
                const idx = siblings.findIndex((x) => x.id === c.id)
                return (
                  <tr key={c.id} className={`hover:bg-mist/40 ${c.parent_id ? 'bg-mist/20' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded border border-line bg-mist">
                          {c.image_url ? <img src={c.image_url} alt={c.name} className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-muted"><ImageIcon className="h-4 w-4" /></div>}
                        </div>
                        <div>
                          <p className="font-bold text-ink">{c.parent_id ? '↳ ' : ''}{c.name}</p>
                          <p className="text-[11px] text-muted">{c.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-[11px] text-muted">{parent?.name || '—'}</td>
                    <td className="px-3 py-3 font-mono font-bold text-ink">{counts[c.slug] || 0}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${c.is_active ? 'bg-mint text-tealdeep' : 'bg-mist text-muted'}`}>{c.is_active ? 'Active' : 'Disabled'}</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" onClick={() => move(c, -1)} disabled={idx === 0} title="Move up" className="rounded p-1 text-muted hover:text-teal disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => move(c, 1)} disabled={idx === siblings.length - 1} title="Move down" className="rounded p-1 text-muted hover:text-teal disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => startEdit(c)} title="Edit" className="rounded p-1 text-muted hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
                        <Link to={`/admin/products/new?category=${c.slug}`} title="Add product to this category" className="rounded p-1 text-muted hover:text-teal"><Plus className="h-3.5 w-3.5" /></Link>
                        <button type="button" onClick={() => toggleActive(c)} title="Toggle active">{c.is_active ? <ToggleRight className="h-5 w-5 text-teal" /> : <ToggleLeft className="h-5 w-5 text-muted" />}</button>
                        <label className="cursor-pointer rounded border border-line bg-mist px-2 py-1 text-[10px] font-bold text-ink hover:border-teal hover:text-teal" title="Upload image">
                          Upload
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImageUpload(c, f); e.target.value = '' }} />
                        </label>
                        <button type="button" onClick={() => handleDelete(c)} title="Delete" className="rounded p-1 text-error hover:bg-error/10"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="h-fit rounded-xl border border-line bg-card p-6 shadow-xs">
          <h2 className="font-display text-sm font-bold text-ink flex items-center gap-2">
            <Layers className="h-4 w-4 text-teal" /> {editingId ? 'Edit Category' : 'Add New Category'}
            {editingId && <button type="button" onClick={resetForm} className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-muted hover:text-error"><X className="h-3.5 w-3.5" />Cancel</button>}
          </h2>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-bold text-muted">Category Name *</label>
              <input type="text" required value={form.name} onChange={(e) => handleNameChange(e.target.value)} placeholder="e.g. Gaming Laptops" className="input mt-1.5 w-full text-xs font-bold" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">URL Slug *</label>
              <input type="text" required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="gaming-laptops" className="input mt-1.5 w-full text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">Parent Category (optional)</label>
              <select value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })} className="input mt-1.5 w-full text-xs font-bold">
                <option value="">— None (top-level department) —</option>
                {parentOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">Menu Group *</label>
              <select value={form.menu_group} onChange={(e) => setForm({ ...form, menu_group: e.target.value })} className="input mt-1.5 w-full text-xs font-bold">
                <option value="laptops">Laptops</option>
                <option value="use">Shop by Use (Business, Gaming, Student)</option>
                <option value="accessories">Computer Accessories</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">Sort Order</label>
              <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="input mt-1.5 w-full text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted">Description</label>
              <input type="text" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief category summary" className="input mt-1.5 w-full text-xs" />
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-muted mb-3">SEO Settings</h3>
              <div className="grid gap-4">
                <div><label className="block text-xs font-bold text-muted">SEO Title</label><input type="text" value={form.seo_title} onChange={(e) => setForm({ ...form, seo_title: e.target.value })} placeholder="SEO title (max 60 chars)" className="input mt-1.5 w-full text-xs" /></div>
                <div><label className="block text-xs font-bold text-muted">SEO Description</label><input type="text" value={form.seo_description} onChange={(e) => setForm({ ...form, seo_description: e.target.value })} placeholder="Meta description (max 160 chars)" className="input mt-1.5 w-full text-xs" /></div>
                <div><label className="block text-xs font-bold text-muted">Focus Keyword</label><input type="text" value={form.seo_focus_keyword} onChange={(e) => setForm({ ...form, seo_focus_keyword: e.target.value })} placeholder="laptops Kenya" className="input mt-1.5 w-full text-xs" /></div>
                <div><label className="block text-xs font-bold text-muted">Social Title</label><input type="text" value={form.seo_social_title} onChange={(e) => setForm({ ...form, seo_social_title: e.target.value })} placeholder="Open Graph title" className="input mt-1.5 w-full text-xs" /></div>
                <div><label className="block text-xs font-bold text-muted">Social Description</label><input type="text" value={form.seo_social_description} onChange={(e) => setForm({ ...form, seo_social_description: e.target.value })} placeholder="Open Graph description" className="input mt-1.5 w-full text-xs" /></div>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn btn-emerald w-full !h-10 text-xs font-bold shadow-xs disabled:opacity-50">
              {editingId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />} {editingId ? 'Save Changes' : 'Create Category'}
            </button>
          </form>
        </div>
      </div>
      {/* Reassign & delete dialog */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl border border-line bg-card p-5 shadow-xl">
            <h3 className="font-display text-base font-extrabold text-ink">Delete “{pendingDelete.name}”?</h3>
            <p className="mt-1 text-xs text-muted">
              This category has {counts[pendingDelete.slug] || 0} product(s) and/or subcategories.
              Choose a destination to move them to, then the empty category will be deleted.
            </p>
            <label className="mt-4 block">
              <span className="text-[11px] font-bold uppercase text-muted">Move products &amp; subcategories to</span>
              <select value={reassignTo} onChange={(e) => setReassignTo(e.target.value)} className="input mt-1.5 w-full text-xs font-bold">
                <option value="">Select a destination…</option>
                {categories
                  .filter((x) => x.id !== pendingDelete.id && x.parent_id !== pendingDelete.id)
                  .map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => { setPendingDelete(null); setReassignTo('') }} className="btn btn-outline !h-9 text-xs font-bold">Cancel</button>
              <button type="button" disabled={!reassignTo} onClick={() => void performDelete(pendingDelete, reassignTo)} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50">
                Reassign &amp; Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}