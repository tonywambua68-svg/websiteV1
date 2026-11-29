import { FormEvent, useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import type { Category } from '@/lib/domain'
import { slugify } from '@/lib/commerce'
import { Plus, CheckCircle2, Layers, ToggleLeft, ToggleRight, Trash2, ImageIcon } from 'lucide-react'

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

export default function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([])

  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    menu_group: 'use',
    sort_order: '100',
    seo_title: '',
    seo_description: '',
    seo_focus_keyword: '',
    seo_social_title: '',
    seo_social_description: '',
  })

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const loadCategories = async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setCategories([])
      setMessage('Categories cannot be loaded because the store database is not configured.')
      return
    }
    const { data, error } = await supabase.from('categories').select('*').order('sort_order')
    if (error) {
      setCategories([])
      setMessage(`Could not load categories: ${error.message}`)
      return
    }
    setCategories((data ?? []) as Category[])
  }

  useEffect(() => {
    loadCategories()
  }, [])

  const handleNameChange = (nameVal: string) => {
    setForm((prev) => ({
      ...prev,
      name: nameVal,
      slug: slugify(nameVal),
    }))
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) return

    setLoading(true)
    const supabase = getSupabase()
      const newCat = {
        name: form.name.trim(),
        slug: form.slug.trim() || slugify(form.name),
        description: form.description.trim(),
        menu_group: form.menu_group,
        sort_order: Number(form.sort_order) || 100,
        is_active: true,
        seo_title: form.seo_title.trim() || null,
        seo_description: form.seo_description.trim() || null,
        seo_focus_keyword: form.seo_focus_keyword.trim() || null,
        seo_social_title: form.seo_social_title.trim() || null,
        seo_social_description: form.seo_social_description.trim() || null,
      }

    if (supabase) {
      const { error } = await supabase.from('categories').insert(newCat)
      if (error) {
        setMessage(`Error: ${error.message}`)
      } else {
        setMessage(`Category "${form.name}" created!`)
        setForm({ name: '', slug: '', description: '', menu_group: 'use', sort_order: '100', seo_title: '', seo_description: '', seo_focus_keyword: '', seo_social_title: '', seo_social_description: '' })
        loadCategories()
      }
    } else setMessage('The category was not saved because the store database is not configured.')
    setLoading(false)
  }

  const toggleActive = async (cat: Category) => {
    const supabase = getSupabase()
    const nextState = !cat.is_active

    if (supabase) {
      const { error } = await supabase.from('categories').update({ is_active: nextState }).eq('id', cat.id)
      if (error) setMessage(`Could not update ${cat.name}: ${error.message}`)
      else setMessage(`${cat.name} ${nextState ? 'activated' : 'deactivated'}.`)
      loadCategories()
    } else {
      setMessage('The category was not updated because the store database is not configured.')
    }
  }

  const handleImageUpload = async (cat: Category, file: File | undefined) => {
    if (!file) return
    const supabase = getSupabase()
    if (!supabase) { setMessage('Storage is not configured.'); return }
    setMessage(`Uploading image for ${cat.name}…`)
    try {
      const url = await uploadCategoryImage(file)
      const { error } = await supabase.from('categories').update({ image_url: url }).eq('id', cat.id)
      if (error) throw error
      setMessage(`Image updated for ${cat.name}.`)
      loadCategories()
    } catch (err) {
      setMessage(`Image upload failed: ${(err as Error).message}`)
    }
  }

  return (
    <AdminLayout
      title="Product Categories"
      subtitle="Manage laptop categories and navigation mega menu groups"
    >
      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep">
          {message}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Categories List */}
        <div className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
          <div className="border-b border-line bg-mist px-5 py-3">
            <h2 className="font-display text-sm font-bold text-ink">Active Categories</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-[11px] font-extrabold uppercase text-muted">
              <tr>
                <th className="px-5 py-3">Name & Slug</th>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Menu Group</th>
                <th className="px-4 py-3">Sort Order</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {categories.map((c) => (
                <tr key={c.id} className="hover:bg-mist/40">
                  <td className="px-5 py-3">
                    <p className="font-bold text-ink">{c.name}</p>
                    <p className="text-[11px] text-muted">{c.slug}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded border border-line bg-mist">
                        {c.image_url ? (
                          <img src={c.image_url} alt={c.name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-muted"><ImageIcon className="h-4 w-4" /></div>
                        )}
                      </div>
                      <label
                        className="cursor-pointer rounded border border-line bg-mist px-2 py-1 text-[10px] font-bold text-ink hover:border-teal hover:text-teal"
                        title="Upload category image"
                      >
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImageUpload(cat, f); e.target.value = '' }}
                        />
                      </label>
                    </div>
                  </td>
                  <td className="px-4 py-3 uppercase text-[11px] font-bold text-muted">
                    {c.menu_group}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-ink">{c.sort_order}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        c.is_active ? 'bg-mint text-tealdeep' : 'bg-mist text-muted'
                      }`}
                    >
                      {c.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleActive(c)}
                      className="text-muted hover:text-teal"
                    >
                      {c.is_active ? (
                        <ToggleRight className="h-6 w-6 text-teal" />
                      ) : (
                        <ToggleLeft className="h-6 w-6 text-muted" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Create Category Form */}
        <div className="h-fit rounded-xl border border-line bg-card p-6 shadow-xs">
          <h2 className="font-display text-sm font-bold text-ink flex items-center gap-2">
            <Layers className="h-4 w-4 text-teal" /> Add New Category
          </h2>

          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-bold text-muted">Category Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Ultrabooks"
                className="input mt-1.5 w-full text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">URL Slug *</label>
              <input
                type="text"
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="ultrabooks"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Menu Group *</label>
              <select
                value={form.menu_group}
                onChange={(e) => setForm({ ...form, menu_group: e.target.value })}
                className="input mt-1.5 w-full text-xs font-bold"
              >
                <option value="laptops">Laptops</option>
                <option value="use">Shop by Use (Business, Gaming, Student)</option>
                <option value="accessories">Computer Accessories</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Sort Order</label>
              <input
                type="number"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-muted">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Brief category summary"
                className="input mt-1.5 w-full text-xs"
              />
            </div>

            <div className="border-t border-line pt-4">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-muted mb-3">SEO Settings</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-muted">SEO Title</label>
                  <input
                    type="text"
                    value={form.seo_title}
                    onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                    placeholder="SEO title (max 60 chars)"
                    className="input mt-1.5 w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted">SEO Description</label>
                  <input
                    type="text"
                    value={form.seo_description}
                    onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
                    placeholder="Meta description (max 160 chars)"
                    className="input mt-1.5 w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted">Focus Keyword</label>
                  <input
                    type="text"
                    value={form.seo_focus_keyword}
                    onChange={(e) => setForm({ ...form, seo_focus_keyword: e.target.value })}
                    placeholder="laptops Kenya"
                    className="input mt-1.5 w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted">Social Title</label>
                  <input
                    type="text"
                    value={form.seo_social_title}
                    onChange={(e) => setForm({ ...form, seo_social_title: e.target.value })}
                    placeholder="Open Graph title"
                    className="input mt-1.5 w-full text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted">Social Description</label>
                  <input
                    type="text"
                    value={form.seo_social_description}
                    onChange={(e) => setForm({ ...form, seo_social_description: e.target.value })}
                    placeholder="Open Graph description"
                    className="input mt-1.5 w-full text-xs"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-emerald w-full !h-10 text-xs font-bold shadow-xs disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Create Category
            </button>
          </form>
        </div>
      </div>
    </AdminLayout>
  )
}

