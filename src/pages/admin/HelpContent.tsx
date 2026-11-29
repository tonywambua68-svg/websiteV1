import { useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { RefreshCw, Plus, Trash2 } from 'lucide-react'

interface Article { id: string; slug: string; category: string; title: string; summary: string; body: string; status: string }
interface Faq { id: string; category: string; question: string; answer: string; is_active: boolean }
const CATS = ['ordering', 'payments', 'delivery', 'returns', 'guides', 'account', 'policy', 'general']
const FAQ_CATS = ['ordering', 'products', 'payments', 'delivery', 'returns', 'warranty', 'account', 'business', 'general']

export default function AdminHelp() {
  const [articles, setArticles] = useState<Article[]>([])
  const [faqs, setFaqs] = useState<Faq[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState({ slug: '', category: 'ordering', title: '', summary: '', body: '', status: 'draft' })
  const [faqForm, setFaqForm] = useState({ category: 'general', question: '', answer: '' })
  const [msg, setMsg] = useState('')

  const load = async () => {
    setMsg('')
    const supabase = getSupabase(); if (!supabase) return
    const [a, f] = await Promise.all([
      supabase.from('help_articles').select('id, slug, category, title, summary, body, status').order('category').order('sort_order'),
      supabase.from('faqs').select('id, category, question, answer, is_active').order('category').order('sort_order'),
    ])
    if (a.data) setArticles(a.data as unknown as Article[])
    if (f.data) setFaqs(f.data as unknown as Faq[])
  }
  useEffect(() => { load() }, [])

  const reset = () => { setEditing(null); setForm({ slug: '', category: 'ordering', title: '', summary: '', body: '', status: 'draft' }) }
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); const supabase = getSupabase(); if (!supabase) return
    const payload = { ...form, slug: form.slug.trim(), updated_at: new Date().toISOString(), published_at: form.status === 'published' ? new Date().toISOString() : null }
    const { error } = editing
      ? await supabase.from('help_articles').update(payload).eq('id', editing)
      : await supabase.from('help_articles').insert(payload)
    setMsg(error ? error.message : 'Article saved.')
    if (!error) { reset(); load() }
  }
  const toggle = async (a: Article) => {
    const supabase = getSupabase(); if (!supabase) return
    await supabase.from('help_articles').update({ status: a.status === 'published' ? 'draft' : 'published', published_at: a.status === 'published' ? null : new Date().toISOString() }).eq('id', a.id)
    load()
  }
  const remove = async (id: string) => { const supabase = getSupabase(); if (!supabase) return; await supabase.from('help_articles').delete().eq('id', id); load() }

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault(); const supabase = getSupabase(); if (!supabase) return
    const { error } = await supabase.from('faqs').insert(faqForm)
    setMsg(error ? error.message : 'FAQ added.')
    if (!error) { setFaqForm({ category: 'general', question: '', answer: '' }); load() }
  }

  return (
    <AdminLayout title="Help Centre & FAQs" subtitle="Manage help articles, policies and FAQs">
      <div className="space-y-4">
        {msg && <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{msg}</div>}
        <div className="flex justify-end"><button type="button" onClick={load} className="btn btn-outline !h-9 px-3 text-xs font-bold"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button></div>

        <div className="grid gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
          <div className="space-y-2">
            {articles.map((a) => (
              <div key={a.id} className="rounded-xl border border-line bg-card p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-sm font-bold text-ink">{a.title}</p><p className="text-[11px] text-muted">/{a.slug} · {a.category} · {a.status}</p></div>
                  <div className="flex gap-2 text-[11px] font-bold">
                    <button type="button" onClick={() => { setEditing(a.id); setForm({ slug: a.slug, category: a.category, title: a.title, summary: a.summary, body: a.body, status: a.status }) }} className="text-primary hover:underline">Edit</button>
                    <button type="button" onClick={() => toggle(a)} className="text-primary hover:underline">{a.status === 'published' ? 'Unpublish' : 'Publish'}</button>
                    <button type="button" onClick={() => remove(a.id)} className="text-error hover:underline">Delete</button>
                  </div>
                </div>
              </div>
            ))}
            {articles.length === 0 && <p className="text-xs text-muted">No articles.</p>}
          </div>

          <form onSubmit={save} className="h-fit rounded-xl border border-line bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink">{editing ? 'Edit article' : <><Plus className="h-4 w-4 text-primary" /> New article</>}</h2>
            <input className="input mt-3 text-xs" placeholder="Slug (e.g. how-to-order)" required value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            <input className="input mt-2 text-xs" placeholder="Title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <select className="input mt-2 text-xs" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <input className="input mt-2 text-xs" placeholder="Summary" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
            <textarea className="input mt-2 w-full text-xs" rows={10} placeholder="Body (use ## for headings)" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            <select className="input mt-2 text-xs" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="draft">Draft</option><option value="published">Published</option></select>
            <div className="mt-2 flex gap-2"><button className="btn btn-primary !h-10 flex-1 text-xs font-bold">Save</button>{editing && <button type="button" onClick={reset} className="btn btn-outline !h-10 text-xs font-bold">Cancel</button>}</div>
          </form>
        </div>

        <div className="rounded-xl border border-line bg-card p-4">
          <h2 className="text-sm font-bold text-ink">FAQs ({faqs.length})</h2>
          <form onSubmit={addFaq} className="mt-3 grid gap-2 sm:grid-cols-[140px_1fr_auto]">
            <select className="input text-xs" value={faqForm.category} onChange={(e) => setFaqForm({ ...faqForm, category: e.target.value })}>{FAQ_CATS.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <input className="input text-xs" placeholder="Question" required value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} />
            <button className="btn btn-primary !h-10 text-xs font-bold">Add</button>
            <textarea className="input sm:col-span-3 w-full text-xs" rows={2} placeholder="Answer" required value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} />
          </form>
          <div className="mt-3 space-y-1">{faqs.map((f) => <div key={f.id} className="flex items-center justify-between rounded-lg border border-line px-2 py-1.5 text-[11px]"><span className="text-ink">{f.question}</span><button type="button" onClick={async () => { const s = getSupabase(); if (s) await s.from('faqs').delete().eq('id', f.id); load() }} className="text-error hover:underline">Delete</button></div>)}</div>
        </div>
      </div>
    </AdminLayout>
  )
}