import { useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { RefreshCw, Plus, Trash2 } from 'lucide-react'

interface Tpl { id: string; name: string; category_id: string | null; fields: Array<{ key: string; label: string }>; is_active: boolean }
interface Cat { id: string; name: string; slug: string }

export default function SpecTemplates() {
  const [tpls, setTpls] = useState<Tpl[]>([])
  const [cats, setCats] = useState<Cat[]>([])
  const [name, setName] = useState('')
  const [cat, setCat] = useState('')
  const [fieldsText, setFieldsText] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    setMsg('')
    const supabase = getSupabase(); if (!supabase) return
    const [t, c] = await Promise.all([
      supabase.from('spec_templates').select('id, name, category_id, fields, is_active').order('name'),
      supabase.from('categories').select('id, name, slug').order('name'),
    ])
    if (t.data) setTpls(t.data as unknown as Tpl[])
    if (c.data) setCats(c.data as unknown as Cat[])
  }
  useEffect(() => { load() }, [])

  const parseFields = () => fieldsText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [key, label] = l.split('|').map((s) => s.trim())
    return { key: key || '', label: label || key || '' }
  }).filter((f) => f.key)

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('')
    const supabase = getSupabase(); if (!supabase) return
    const { error } = await supabase.from('spec_templates').insert({ name: name.trim(), category_id: cat || null, fields: parseFields() })
    setBusy(false)
    if (error) return setMsg(error.message)
    setName(''); setCat(''); setFieldsText(''); setMsg('Template created.'); load()
  }

  const toggle = async (t: Tpl) => {
    const supabase = getSupabase(); if (!supabase) return
    await supabase.from('spec_templates').update({ is_active: !t.is_active }).eq('id', t.id)
    load()
  }
  const remove = async (id: string) => {
    const supabase = getSupabase(); if (!supabase) return
    await supabase.from('spec_templates').delete().eq('id', id)
    load()
  }

  return (
    <AdminLayout title="Specification Templates" subtitle="Category-aware product specification fields (values live on each product)">
      <div className="space-y-4">
        {msg && <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{msg}</div>}
        <div className="flex justify-end"><button type="button" onClick={load} className="btn btn-outline !h-9 px-3 text-xs font-bold"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button></div>

        <form onSubmit={save} className="rounded-xl border border-line bg-card p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><Plus className="h-4 w-4 text-primary" /> New template</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input className="input text-xs" placeholder="Template name" required value={name} onChange={(e) => setName(e.target.value)} />
            <select className="input text-xs" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories (generic)</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </div>
          <textarea className="input mt-2 w-full font-mono text-[11px]" rows={6} placeholder={"One field per line as key|Label, e.g.\nprocessor_model|CPU\nram|RAM"} value={fieldsText} onChange={(e) => setFieldsText(e.target.value)} />
          <button className="btn btn-primary mt-2 !h-10 text-xs font-bold" disabled={busy}>{busy ? 'Saving…' : 'Create template'}</button>
        </form>

        <div className="space-y-2">
          {tpls.map((t) => (
            <div key={t.id} className="rounded-xl border border-line bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-sm font-bold text-ink">{t.name}</p><p className="text-[11px] text-muted">{cats.find((c) => c.id === t.category_id)?.name || 'Generic'} · {t.fields.length} fields</p></div>
                <div className="flex gap-2 text-[11px] font-bold"><button type="button" onClick={() => toggle(t)} className="text-primary hover:underline">{t.is_active ? 'Disable' : 'Enable'}</button><button type="button" onClick={() => remove(t.id)} className="text-error hover:underline">Delete</button></div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">{t.fields.map((f) => <span key={f.key} className="rounded bg-mist px-2 py-0.5 text-[10px] text-muted">{f.label}</span>)}</div>
            </div>
          ))}
          {tpls.length === 0 && <p className="text-xs text-muted">No templates yet.</p>}
        </div>
      </div>
    </AdminLayout>
  )
}