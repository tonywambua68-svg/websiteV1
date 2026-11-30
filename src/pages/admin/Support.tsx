import { useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { Search, X, Save, MessageSquare } from 'lucide-react'

interface Inquiry {
  id: string
  reference: string | null
  name: string
  email: string | null
  phone: string | null
  category: string | null
  message: string
  status: string
  internal_notes: string | null
  created_at: string
}

const STATUSES = ['new', 'open', 'in_progress', 'waiting', 'resolved', 'closed']

export default function AdminSupport() {
  const [items, setItems] = useState<Inquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [active, setActive] = useState<Inquiry | null>(null)
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState('open')

  const load = async () => {
    setLoading(true)
    setMessage(null)
    const supabase = getSupabase()
    if (!supabase) { setMessage('Database not configured.'); setLoading(false); return }
    const { data, error } = await supabase.from('customer_inquiries').select('*').order('created_at', { ascending: false })
    if (error) setMessage(error.message)
    else setItems((data ?? []) as Inquiry[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((i) => {
      if (filter !== 'all' && i.status !== filter) return false
      return !q || i.name.toLowerCase().includes(q) || (i.email ?? '').toLowerCase().includes(q) || (i.reference ?? '').toLowerCase().includes(q) || i.message.toLowerCase().includes(q)
    })
  }, [items, search, filter])

  const open = (i: Inquiry) => { setActive(i); setNotes(i.internal_notes ?? ''); setStatus(i.status) }

  const save = async () => {
    if (!active) return
    const supabase = getSupabase()
    if (!supabase) return
    const { error } = await supabase
      .from('customer_inquiries')
      .update({ status, internal_notes: notes.trim() || null, updated_at: new Date().toISOString() })
      .eq('id', active.id)
    if (error) setMessage(`Could not save: ${error.message}`)
    else { setMessage('Support request updated.'); setActive(null); load() }
  }

  const pending = items.filter((i) => ['new', 'open', 'in_progress'].includes(i.status)).length

  return (
    <AdminLayout title="Customer Support" subtitle={`${pending} pending · requests from the Contact form and Help Centre`}>
      <div className="space-y-4">
        {message && <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{message}</div>}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, reference or message" className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
            <option value="all">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </div>

        <div className="rounded-xl border border-line bg-card">
          {loading ? (
            <p className="p-6 text-center text-sm text-muted">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">No support requests.</p>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((i) => (
                <li key={i.id}>
                  <button type="button" onClick={() => open(i)} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-mist">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{i.name} {i.reference && <span className="font-mono text-[11px] text-muted">· {i.reference}</span>}</p>
                      <p className="truncate text-[11px] text-muted">{i.category || 'General'} · {i.message}</p>
                    </div>
                    <span className="rounded bg-mist px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted">{i.status.replace('_', ' ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setActive(null)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-page p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Support request {active.reference ? `· ${active.reference}` : ''}</p>
              <button type="button" onClick={() => setActive(null)} aria-label="Close"><X className="h-5 w-5 text-muted" /></button>
            </div>
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="text-sm font-bold text-ink">{active.name}</p>
              <p className="text-[11px] text-muted">{active.email || 'No email'} · {active.phone || 'No phone'} · {new Date(active.created_at).toLocaleString()}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{active.message}</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label>
                <span className="text-[11px] font-bold uppercase text-muted">Status</span>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                </select>
              </label>
              <label className="sm:col-span-2">
                <span className="text-[11px] font-bold uppercase text-muted">Internal notes</span>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm" placeholder="Only visible to admins" />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setActive(null)} className="btn btn-outline !h-9 text-xs font-bold">Cancel</button>
              <button type="button" onClick={save} className="btn btn-primary !h-9 text-xs font-bold"><Save className="h-3.5 w-3.5" /> Save</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}