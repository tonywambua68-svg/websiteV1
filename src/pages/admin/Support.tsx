import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatNairobi } from '@/lib/commerce'
import { Search, X, Save, MessageSquare, Mail, Phone, Clock, User, RefreshCw, ChevronRight, AlertCircle, CheckCircle, Loader2 } from 'lucide-react'

interface SupportReply {
  id: string
  conversation_id: string
  customer_inquiry_id: string
  sender_id: string
  sender_name: string
  sender_email: string
  body: string
  email_outbox_id: string | null
  status: string
  provider_message_id: string | null
  attempt_history: any[]
  last_error: string | null
  sent_at: string | null
  delivered_at: string | null
  bounced_at: string | null
  created_at: string
  updated_at: string
}

interface SupportConversation {
  id: string
  customer_inquiry_id: string
  staff_owner_id: string | null
  status: string
  last_reply_at: string | null
  created_at: string
  updated_at: string
  inquiry: {
    id: string
    name: string
    phone: string | null
    email: string | null
    product_id: string | null
    message: string
    status: string
    reference: string | null
    category: string | null
    internal_notes: string | null
    created_at: string
    updated_at: string
  }
  replies: SupportReply[]
}

const INQUIRY_STATUSES = ['open', 'answered', 'closed']
const CONVERSATION_STATUSES = ['open', 'waiting', 'resolved', 'closed']

const EMAIL_STATUS_LABELS: Record<string, string> = {
  queued: 'Queued',
  sending: 'Sending',
  sent: 'Sent',
  delivered: 'Delivered',
  bounced: 'Bounced',
  complained: 'Complained',
  failed: 'Failed',
  uncertain: 'Uncertain',
}

const EMAIL_STATUS_TONE: Record<string, string> = {
  queued: 'bg-blue-50 text-blue-700 border border-blue-200',
  sending: 'bg-blue-50 text-blue-700 border border-blue-200 animate-pulse',
  sent: 'bg-purple-50 text-purple-700 border border-purple-200',
  delivered: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  bounced: 'bg-red-50 text-red-700 border border-red-200',
  complained: 'bg-orange-50 text-orange-700 border border-orange-200',
  failed: 'bg-red-50 text-red-700 border border-red-200',
  uncertain: 'bg-amber-50 text-amber-700 border border-amber-200',
}

const RETRYABLE_STATUSES = new Set(['failed', 'uncertain'])

export default function AdminSupport() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const supabase = getSupabase()

  const [conversations, setConversations] = useState<SupportConversation[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [activeId, setActiveId] = useState<string | null>(null)
  const [internalNotes, setInternalNotes] = useState('')
  const [inquiryStatus, setInquiryStatus] = useState('open')
  const [replyText, setReplyText] = useState('')
  const [saving, setSaving] = useState(false)
  const [retryingId, setRetryingId] = useState<string | null>(null)

  const isStaff = user && ['owner', 'manager', 'sales_assistant'].includes(user.role)

  if (!supabase) {
    setMessage('Database not configured.')
    setLoading(false)
  }

  const load = async () => {
    if (!supabase) return
    setLoading(true)
    setMessage(null)
    try {
      const { data, error } = await supabase
        .from('customer_support_conversations')
        .select(`
          *,
          inquiry:customer_inquiries (
            id, name, phone, email, product_id, message, status, reference, category, internal_notes, created_at, updated_at
          ),
          replies:customer_support_replies (
            id, conversation_id, customer_inquiry_id, sender_id, sender_name, sender_email,
            body, email_outbox_id, status, provider_message_id, attempt_history, last_error,
            sent_at, delivered_at, bounced_at, created_at, updated_at
          )
        `)
        .order('updated_at', { ascending: false })

      if (error) { setMessage(error.message); setLoading(false); return }

      setConversations((data ?? []) as SupportConversation[])
    } catch (err: any) {
      setMessage(`Could not load conversations: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return conversations.filter((c) => {
      if (filter !== 'all' && c.inquiry.status !== filter) return false
      return !q ||
        c.inquiry.name.toLowerCase().includes(q) ||
        (c.inquiry.email ?? '').toLowerCase().includes(q) ||
        (c.inquiry.reference ?? '').toLowerCase().includes(q) ||
        c.inquiry.message.toLowerCase().includes(q)
    })
  }, [conversations, search, filter])

  const active = conversations.find((c) => c.id === activeId) || null

  const open = (c: SupportConversation) => {
    setActiveId(c.id)
    setInternalNotes(c.inquiry.internal_notes ?? '')
    setInquiryStatus(c.inquiry.status)
  }

  const saveInternalNotes = async () => {
    if (!active || !supabase) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('customer_inquiries')
        .update({ internal_notes: internalNotes.trim() || null, updated_at: new Date().toISOString() })
        .eq('id', active.inquiry.id)
      if (error) { setMessage(error.message); setMessageType('error'); return }
      setMessage('Internal notes saved.')
      setMessageType('success')
      await load()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
      setMessageType('error')
    } finally {
      setSaving(false)
    }
  }

  const updateInquiryStatus = async () => {
    if (!active || !supabase) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('customer_inquiries')
        .update({ status: inquiryStatus, updated_at: new Date().toISOString() })
        .eq('id', active.inquiry.id)
      if (error) { setMessage(error.message); setMessageType('error'); return }
      // Also update conversation status for resolved/closed
      if (inquiryStatus === 'closed') {
        await supabase
          .from('customer_support_conversations')
          .update({ status: 'closed', updated_at: new Date().toISOString() })
          .eq('id', active.id)
      }
      setMessage('Inquiry status updated.')
      setMessageType('success')
      await load()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
      setMessageType('error')
    } finally {
      setSaving(false)
    }
  }

  const sendReply = async () => {
    if (!active || !replyText.trim() || !supabase || !user) return
    if (!isStaff) { setMessage('Staff role required.'); setMessageType('error'); return }

    setSaving(true)
    try {
      const { data, error } = await supabase.rpc('send_support_reply', {
        p_conversation_id: active.id,
        p_body: replyText.trim(),
        p_sender_id: user.id,
      })
      if (error) { setMessage(`Could not send reply: ${error.message}`); setMessageType('error'); return }

      if (!data?.queued && data?.reason === 'no_customer_email') {
        setMessage('Cannot send reply: customer has no email address on file.')
        setMessageType('error')
        return
      }

      setMessage('Reply queued for delivery.')
      setMessageType('success')
      setReplyText('')
      await load()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
      setMessageType('error')
    } finally {
      setSaving(false)
    }
  }

  const retryReply = async (replyId: string) => {
    if (!supabase || !user) return
    if (!['owner', 'manager'].includes(user.role)) { setMessage('Owner or manager required for retry.'); setMessageType('error'); return }

    setRetryingId(replyId)
    try {
      const { data, error } = await supabase.rpc('retry_support_reply_email', {
        p_reply_id: replyId,
        p_staff_id: user.id,
      })
      if (error) { setMessage(`Retry failed: ${error.message}`); setMessageType('error'); return }

      if (!data?.retried) {
        setMessage(`Cannot retry: ${data.reason || 'unknown reason'} (${data.current_status || 'unknown'})`)
        setMessageType('error')
        return
      }

      setMessage('Reply re-queued for delivery.')
      setMessageType('success')
      await load()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
      setMessageType('error')
    } finally {
      setRetryingId(null)
    }
  }

  const pendingCount = conversations.reduce((sum, c) => {
    const pendingReplies = c.replies.filter((r) => ['queued', 'sending', 'failed', 'uncertain'].includes(r.status)).length
    return sum + pendingReplies
  }, 0)

  if (loading) {
    return (
      <AdminLayout title="Customer Support Centre" subtitle="Loading…">
        <div className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" /><p className="text-muted text-sm">Loading support conversations…</p></div>
      </AdminLayout>
    )
  }

  if (!isStaff) {
    return (
      <AdminLayout title="Customer Support Centre" subtitle="Access restricted.">
        <div className="p-8 text-center text-muted">
          <AlertCircle className="h-8 w-8 mx-auto mb-2" />
          <p className="text-sm font-medium">Support Centre is restricted to staff.</p>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout title="Customer Support Centre" subtitle={`${pendingCount} pending · customer conversations`}>
      <nav className="mb-4 flex gap-1 overflow-x-auto pb-2 scrollbar-hide">
        <button type="button" onClick={() => navigate('/admin/orders')} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-muted hover:bg-mist transition-colors">
          <ChevronRight className="h-3 w-3" /> Back to Orders
        </button>
      </nav>

      {message && (
        <div className="mb-4 rounded-lg border p-3 text-xs font-bold flex items-center justify-between
          {messageType === 'success' ? 'border-teal/30 bg-mint/50 text-tealdeep' : 'border-red/30 bg-red/50 text-red-deep'}"
        >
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
          <option value="all">All inquiry statuses</option>
          {INQUIRY_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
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
                <th className="px-4 py-2.5">Pending Replies</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No support conversations.</td></tr>
              ) : filtered.map((c) => (
                <tr key={c.id} className={`hover:bg-mist/40 cursor-pointer ${activeId === c.id ? 'bg-blue-50/40' : ''}`} onClick={() => open(c)}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink">{c.inquiry.name}</p>
                    <p className="text-[10px] text-muted">{c.inquiry.email || 'No email'} · {c.inquiry.phone || 'No phone'}</p>
                  </td>
                  <td className="px-4 py-3 truncate max-w-xs">{c.inquiry.message}</td>
                  <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-mist text-slate-500`}>{c.inquiry.status.replace(/_/g, ' ')}</span></td>
                  <td className="px-4 py-3">
                    {c.replies.filter((r) => ['queued', 'sending', 'failed', 'uncertain'].includes(r.status)).length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        {c.replies.filter((r) => ['queued', 'sending', 'failed', 'uncertain'].includes(r.status)).length} pending
                      </span>
                    ) : (
                      <span className="text-[10px] text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{formatNairobi(c.inquiry.created_at)}</td>
                  <td className="px-4 py-3 text-right"><MessageSquare className="h-3.5 w-3.5 text-muted" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Conversation detail */}
      {active && (
        <div className="rounded-xl border border-line bg-card overflow-hidden flex flex-col h-[70vh]">
          <div className="border-b border-line bg-mist p-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">Conversation #{active.inquiry.reference ? active.inquiry.reference.slice(-8) : active.id.slice(-8)}</h2>
              <p className="text-xs text-muted">{active.inquiry.name} · {active.inquiry.email || 'No email'} · {active.inquiry.phone || 'No phone'}</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={inquiryStatus} onChange={(e) => setInquiryStatus(e.target.value)} className="rounded border border-line bg-white px-2 py-1 text-[10px]">
                {INQUIRY_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
              <button type="button" onClick={updateInquiryStatus} disabled={saving} className="rounded bg-tealdeep px-2 py-1 text-[10px] font-bold text-white hover:bg-teal/90 disabled:opacity-50">
                Save
              </button>
              <button type="button" onClick={() => setActiveId(null)} className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-line transition-colors" aria-label="Close conversation">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Customer message */}
            <div className="flex gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue/10 text-[10px] font-bold text-blue-600 shrink-0">
                <User className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">Customer Message</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{active.inquiry.message}</p>
                <p className="mt-1 text-[10px] text-muted">Submitted {formatNairobi(active.inquiry.created_at)}</p>
              </div>
            </div>

            {/* Replies in chronological order */}
            {active.replies.length > 0 ? (
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-3">Replies</h3>
                <div className="space-y-3">
                  {[...active.replies].sort((a, b) => new Date(a.created_at || '').getTime() - new Date(b.created_at || '').getTime()).map((r) => (
                    <div key={r.id} className="flex gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal/10 text-[10px] font-bold text-teal-600 shrink-0">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between mb-1">
                          <p className="text-sm font-bold text-ink">{r.sender_name}</p>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${EMAIL_STATUS_TONE[r.status] || EMAIL_STATUS_TONE.queued}`}>
                            {EMAIL_STATUS_LABELS[r.status] || r.status}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{r.body}</p>
                        <p className="mt-1 text-[10px] text-muted">
                          Sent by {r.sender_name} {formatNairobi(r.created_at)}
                          {r.status === 'uncertain' && (
                            <span className="ml-2 text-amber-700 font-bold" title="Requires manual reconciliation">⚠ Uncertain</span>
                          )}
                          {r.last_error && <span className="ml-2 text-red-600 text-[10px]">{r.last_error}</span>}
                        </p>
                        {RETRYABLE_STATUSES.has(r.status) && user && ['owner', 'manager'].includes(user.role) && (
                          <button
                            type="button"
                            onClick={() => retryReply(r.id)}
                            disabled={retryingId === r.id}
                            className="mt-2 inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                          >
                            {retryingId === r.id ? <Loader2 className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />} Retry
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted">
                <p>No replies yet.</p>
              </div>
            )}

            {/* Internal notes */}
            <div className="border border-line rounded-lg bg-mist/50 p-3">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-3">Internal Notes (not emailed)</h3>
              <textarea
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                rows={3}
                className="w-full rounded border border-line bg-white px-2 py-1 text-sm outline-none focus:border-primary"
                placeholder="Internal notes visible to staff only..."
              />
              <div className="mt-2 flex justify-end">
                <button type="button" onClick={saveInternalNotes} disabled={saving} className="rounded bg-tealdeep px-3 py-1 text-[10px] font-bold text-white hover:bg-teal/90 disabled:opacity-50">
                  {saving ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />} Save Notes
                </button>
              </div>
            </div>
          </div>

          {/* Reply composer */}
          <div className="border-t border-line bg-mist p-4">
            <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted mb-3">Send Reply to Customer</h3>
            <form onSubmit={(e) => { e.preventDefault(); void sendReply() }} className="space-y-3">
              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                rows={4}
                className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary"
                placeholder="Type your reply to the customer..."
              />
              <p className="mt-1 text-[10px] text-muted">The reply will be emailed to {active.inquiry.email || 'no email on file'}.</p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActiveId(null)} className="btn btn-outline !h-9 text-xs font-bold">Cancel</button>
                <button type="submit" disabled={saving || !replyText.trim() || !active.inquiry.email || !isStaff} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50">
                  {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <SendIcon className="h-3.5 w-3.5" />} Send Reply
                </button>
              </div>
            </form>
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

function SendIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}