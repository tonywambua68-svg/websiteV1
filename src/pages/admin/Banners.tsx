import { FormEvent, useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { Trash2, Plus, Monitor, Smartphone, ImageIcon } from 'lucide-react'

interface BannerRow {
  id: string
  placement: string
  title: string
  subtitle: string
  button_label: string
  link: string
  desktop_url: string
  mobile_url: string | null
  sort_order: number
  is_active: boolean
  starts_at: string | null
  ends_at: string | null
}

const PLACEMENTS = [
  ['hero', 'Homepage hero'],
  ['home', 'Homepage banner'],
  ['category', 'Category page'],
  ['deals', 'Deals page'],
  ['blog', 'Blog / guides'],
]

const EMPTY = {
  placement: 'home', title: '', subtitle: '', button_label: '', link: '',
  sort_order: '0', is_active: true, starts_at: '', ends_at: '',
}

export default function AdminBanners() {
  const [rows, setRows] = useState<BannerRow[]>([])
  const [form, setForm] = useState(EMPTY)
  const [desktop, setDesktop] = useState<File | null>(null)
  const [mobile, setMobile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  // Local previews (object URLs) so the admin can see artwork before publishing.
  const desktopPreview = useMemo(() => (desktop ? URL.createObjectURL(desktop) : ''), [desktop])
  const mobilePreview = useMemo(() => (mobile ? URL.createObjectURL(mobile) : ''), [mobile])
  useEffect(() => () => { if (desktopPreview) URL.revokeObjectURL(desktopPreview) }, [desktopPreview])
  useEffect(() => () => { if (mobilePreview) URL.revokeObjectURL(mobilePreview) }, [mobilePreview])

  const load = async () => {
    const supabase = getSupabase()
    if (!supabase) return
    const { data } = await supabase.from('banners').select('*').order('placement').order('sort_order')
    setRows((data || []) as BannerRow[])
  }
  useEffect(() => { void load() }, [])

  const upload = async (file: File): Promise<string> => {
    const supabase = getSupabase()
    if (!supabase) throw new Error('Storage not configured')
    const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`
    const { error } = await supabase.storage.from('banners').upload(path, file, { upsert: false })
    if (error) throw error
    return supabase.storage.from('banners').getPublicUrl(path).data.publicUrl
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      if (!desktop) throw new Error('Upload a desktop banner image first.')
      const desktopUrl = await upload(desktop)
      const mobileUrl = mobile ? await upload(mobile) : null
      const supabase = getSupabase()
      if (!supabase) throw new Error('Database not configured')
      const { error } = await supabase.from('banners').insert({
        placement: form.placement,
        title: form.title.trim(),
        subtitle: form.subtitle.trim(),
        button_label: form.button_label.trim(),
        link: form.link.trim(),
        desktop_url: desktopUrl,
        mobile_url: mobileUrl,
        sort_order: Number(form.sort_order) || 0,
        is_active: form.is_active,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
      })
      if (error) throw error
      setForm(EMPTY); setDesktop(null); setMobile(null)
      setMessage('Banner published.')
      await load()
    } catch (err: any) {
      setMessage(`Could not save banner: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    if (!window.confirm('Delete this banner?')) return
    const supabase = getSupabase()
    if (!supabase) return
    await supabase.from('banners').delete().eq('id', id)
    await load()
  }

  const toggle = async (row: BannerRow) => {
    const supabase = getSupabase()
    if (!supabase) return
    await supabase.from('banners').update({ is_active: !row.is_active }).eq('id', row.id)
    await load()
  }

  return (
    <AdminLayout title="Banner Manager" subtitle="Upload Canva banners and choose their placement">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">Banner Manager</h1>
          <p className="mt-1 text-sm text-muted">Upload Canva designs and choose where they appear. No code changes needed.</p>
        </div>

        {message && <p className="rounded-lg border border-line bg-card p-3 text-xs font-bold text-ink">{message}</p>}

        {/* Canva dimension guidance */}
        <div className="rounded-xl border border-line bg-card p-4 text-xs text-muted">
          <p className="mb-2 flex items-center gap-1.5 font-extrabold text-ink"><ImageIcon className="h-4 w-4 text-primary" /> Recommended Canva sizes</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p><span className="font-bold text-ink">Desktop:</span> 1920 × 600 px (wide, ~3.2:1). Keep key text in the centre; important content away from edges.</p>
            </div>
            <div className="flex items-start gap-2">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <p><span className="font-bold text-ink">Mobile:</span> 1080 × 1350 px (portrait, 4:5) or 750 × 1000. Big readable text, minimal detail.</p>
            </div>
          </div>
          <p className="mt-2">Images keep their proportions (never stretched). If you omit a mobile image, the desktop image is shown responsively on phones.</p>
        </div>

        <form onSubmit={save} className="rounded-xl border border-line bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="text-[11px] font-bold uppercase text-muted">Placement</span>
              <select value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value })} className="input mt-1 w-full text-xs">
                {PLACEMENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Sort order</span>
              <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} className="input mt-1 w-full text-xs" />
            </label>
            <label className="sm:col-span-2"><span className="text-[11px] font-bold uppercase text-muted">Heading</span>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input mt-1 w-full text-xs" placeholder="Mega Tech Deals" />
            </label>
            <label className="sm:col-span-2"><span className="text-[11px] font-bold uppercase text-muted">Supporting text</span>
              <input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} className="input mt-1 w-full text-xs" />
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Button label</span>
              <input value={form.button_label} onChange={(e) => setForm({ ...form, button_label: e.target.value })} className="input mt-1 w-full text-xs" placeholder="Shop now" />
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Destination URL</span>
              <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className="input mt-1 w-full text-xs" placeholder="/shop?offers=1" />
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Starts (optional)</span>
              <input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} className="input mt-1 w-full text-xs" />
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Ends (optional)</span>
              <input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} className="input mt-1 w-full text-xs" />
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Desktop image *</span>
              <input type="file" accept="image/*" onChange={(e) => setDesktop(e.target.files?.[0] || null)} className="input mt-1 w-full text-xs" />
            </label>
            <label><span className="text-[11px] font-bold uppercase text-muted">Mobile image</span>
              <input type="file" accept="image/*" onChange={(e) => setMobile(e.target.files?.[0] || null)} className="input mt-1 w-full text-xs" />
            </label>
          </div>

          {/* Live preview (desktop + mobile) */}
          {(desktopPreview || mobilePreview) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {desktopPreview && (
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><Monitor className="h-3.5 w-3.5" /> Desktop preview</p>
                  <div className="overflow-hidden rounded-lg border border-line bg-slate-50">
                    <img src={desktopPreview} alt="Desktop preview" className="max-h-48 w-full object-contain" />
                  </div>
                  {(form.title || form.button_label) && (
                    <div className="mt-1 rounded-lg bg-ink/90 p-2 text-center text-white">
                      {form.title && <p className="text-xs font-extrabold">{form.title}</p>}
                      {form.button_label && <span className="mt-1 inline-block rounded bg-white px-2 py-0.5 text-[10px] font-bold text-primary">{form.button_label}</span>}
                    </div>
                  )}
                </div>
              )}
              {mobilePreview && (
                <div>
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><Smartphone className="h-3.5 w-3.5" /> Mobile preview</p>
                  <div className="overflow-hidden rounded-lg border border-line bg-slate-50">
                    <img src={mobilePreview} alt="Mobile preview" className="mx-auto max-h-48 w-auto object-contain" />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-bold text-ink"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Active</label>
            <button disabled={busy} className="btn btn-primary !h-10 text-xs font-bold disabled:opacity-50"><Plus className="h-4 w-4" />{busy ? 'Saving…' : 'Publish banner'}</button>
          </div>
        </form>

        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row.id} className="flex flex-col gap-3 rounded-xl border border-line bg-card p-3 sm:flex-row sm:items-center">
              <img src={row.desktop_url} alt={row.title || 'Banner'} className="h-16 w-40 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{row.title || '(no heading)'}</p>
                <p className="text-[11px] text-muted">{row.placement} · order {row.sort_order} · {row.is_active ? 'active' : 'hidden'}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => toggle(row)} className="link-pill">{row.is_active ? 'Hide' : 'Show'}</button>
                <button type="button" onClick={() => remove(row.id)} className="text-[11px] font-bold text-error hover:underline"><Trash2 className="inline h-3.5 w-3.5" /> Delete</button>
              </div>
            </div>
          ))}
          {rows.length === 0 && <p className="rounded-xl border border-line bg-card p-6 text-center text-sm text-muted">No banners yet.</p>}
        </div>
      </div>
    </AdminLayout>
  )
}