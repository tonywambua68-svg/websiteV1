import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { Search, X, Save, MessageSquare, Mail, Phone, Clock, User, RefreshCw, ChevronRight } from 'lucide-react'
import { formatNairobi } from '@/lib/commerce'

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
  const [activeId, setActiveId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState('open')
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()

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

  const active = items.find((i) => i.id === activeId) || null

  const open = (i: Inquiry) => { setActiveId(i.id); setNotes(i.internal_notes ?? ''); setStatus(i.status) }

  const save = async () => {
    if (!active) return
    const supabase = getSupabase()
    if (!supabase) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('customer_inquiries')
        .update({ status, internal_notes: notes.trim() || null, updated_at: new Date().toISOString() })
        .eq('id', active.id)
      if (error) { setMessage(`Could not save: ${error.message}`); return }
      setMessage('Support request updated.')
      setActiveId(null)
      await load()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const addReply = async (replyText: string) => {
    if (!active || !replyText.trim()) return
    const supabase = getSupabase()
    if (!supabase) return
    setSaving(true)
    try {
      const existing = active.internal_notes ?? ''
      const timestamp = new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })
      const replyEntry = `\n\n[Admin Reply · ${timestamp}]\n${replyText.trim()}`
      const { error } = await supabase
        .from('customer_inquiries')
        .update({ internal_notes: existing + replyEntry, updated_at: new Date().toISOString() })
        .eq('id', active.id)
      if (error) { setMessage(`Could not save reply: ${error.message}`); return }
      setMessage('Reply saved to conversation.')
      await load()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const pending = items.filter((i) => ['new', 'open', 'in_progress'].includes(i.status)).length

  if (loading) {
    return (
      <AdminLayout title="Customer Support Centre" subtitle="Loading…">
        <div className="p-8 text-center text-muted">Loading support requests…</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout title="Customer Support Centre" subtitle={`${pending} pending · customer inquiries and support conversations`}>
      <nav className="mb-4 flex gap-1 overflow-x-auto pb-2 scrollbar-hide">
        <button type="button" onClick={() => navigate('/admin/orders')} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-muted hover:bg-mist transition-colors">
          <ChevronRight className="h-3 w-3" /> Back to Orders
        </button>
      </nav>

      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">✕</button>
        </div>
      )}

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, reference or message"
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
          <option value="all">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-1 rounded border border-line px-3 py-2 text-xs font-bold hover:text-teal disabled:opacity-50">
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Conversation list */}
      <div className="mb-6 rounded-xl border border-line bg-card overflow-hidden">
        <div className="border-b border-line bg-mist p-3">
          <h2 className="font-display text-sm font-bold text-ink">Support Conversations ({filtered.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Message</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-muted">No support conversations.</td></tr>
              ) : filtered.map((i) => (
                <tr key={i.id} className={`hover:bg-mist/40 cursor-pointer ${activeId === i.id ? 'bg-blue-50/40' : ''}`} onClick={() => open(i)}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink">{i.name}</p>
                    <p className="text-[10px] text-muted">{i.email || '—'} · {i.phone || '—'}</p>
                  </td>
                  <td className="px-4 py-3 truncate max-w-xs">{i.message}</td>
                  <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-mist text-slate-500`}>{i.status.replace(/_/g, ' ')}</span></td>
                  <td className="px-4 py-3 text-muted">{formatNairobi(i.created_at)}</td>
                  <td className="px-4 py-3 text-right"><MessageSquare className="h-3.5 w-3.5 text-muted" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conversation detail */}
      {active && (
        <div className="rounded-xl border border-line bg-card overflow-hidden flex flex-col h-[60vh]">
          <div className="border-b border-line bg-mist p-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Conversation {active.reference ? `· #{active.reference.slice(-8)}` : ''}</h2>
              <p className="text-xs text-muted">{active.name} · {active.email || 'No email'} · {active.phone || 'No phone'}</p>
            </div>
            <button type="button" onClick={() => setActiveId(null)} aria-label="Close conversation">
              <X className="h-5 w-5 text-muted" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Customer message */}
            <div className="flex gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue/10 text-[10px] font-bold text-blue-600 shrink-0">
                <User className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">Customer Message</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{active.message}</p>
                <p className="mt-1 text-[10px] text-muted">Submitted {formatNairobi(active.created_at)}</p>
              </div>
            </div>
            {/* Admin replies from internal_notes */}
            {(active.internal_notes && active.internal_notes.trim().length > 0) && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal/10 text-[10px] font-bold text-teal-600 shrink-0">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-ink">Admin Replies</p>
                  <div className="mt-1 whitespace-pre-wrap text-sm text-ink border-l-2 border-teal pl-3 py-2 bg-teal/5 rounded-r-lg">
                    {active.internal_notes.split('\n\n').map((block, idx) => (
                      <div key={idx} className="mb-2 last:mb-0">{block}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {!active.internal_notes && (
              <div className="text-center py-8 text-muted">
                <p>No admin replies yet.</p>
              </div>
            )}
          </div>
          <div className="border-t border-line bg-mist p-4">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-3">Send Reply</h3>
            <form onSubmit={(e) => {
              e.preventDefault()
              void addReply(notes)
            }} className="space-y-3">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Type your reply to the customer..."
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActiveId(null)} className="btn btn-outline !h-9 text-xs font-bold">Cancel</button>
                <button type="submit" disabled={saving || !notes.trim()} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50">
                  {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save Reply
                </button>
              </div>
            </form>
            <p className="mt-2 text-[10px] text-muted">Replies are saved to the conversation. Email delivery to the customer requires a backend email function (not yet configured for support replies).</p>
          </div>
        </div>
      )}

      {!active && (
        <div className="text-center py-12 text-muted">
          <MessageSquare className="h-10 w-10 opacity-20 mb-3" />
          <p>Select a conversation to view details and reply.</p>
        </div>
      )}
    </AdminLayout>
  )
}
