import { useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { RefreshCw, Send, Mail, AlertTriangle, CheckCircle2, Clock } from 'lucide-react'

interface OutboxRow {
  id: string
  recipient: string
  subject: string
  template: string
  status: string
  attempts: number
  last_error: string | null
  created_at: string
  sent_at: string | null
}

const statusStyle: Record<string, string> = {
  queued: 'bg-amber/15 text-amberdeep',
  sending: 'bg-sky/15 text-sky',
  sent: 'bg-success/15 text-success',
  failed: 'bg-error/15 text-error',
}

export default function AdminEmailLog() {
  const [rows, setRows] = useState<OutboxRow[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [testTo, setTestTo] = useState('')
  const [filter, setFilter] = useState<'all' | 'failed' | 'sent' | 'queued'>('all')

  const load = async () => {
    setLoading(true)
    const supabase = getSupabase()
    if (!supabase) { setMessage('Database not configured.'); setLoading(false); return }
    const { data, error } = await supabase.from('email_outbox').select('*').order('created_at', { ascending: false }).limit(200)
    if (error) setMessage(error.message)
    else setRows((data ?? []) as OutboxRow[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const processQueue = async () => {
    setBusy(true); setMessage(null)
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('process-email-outbox', { body: {} })
    if (error) setMessage(`Could not process queue: ${error.message}`)
    else setMessage(`Processed ${data?.processed ?? 0} email(s): ${data?.sent ?? 0} sent, ${data?.failed ?? 0} failed.`)
    setBusy(false)
    load()
  }

  const sendTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testTo.trim()) { setMessage('Enter a test recipient.'); return }
    setBusy(true); setMessage(null)
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('send-test-email', { body: { to: testTo.trim() } })
    if (error) setMessage(`Test failed: ${error.message}`)
    else if (data?.error) setMessage(`Test failed: ${data.error}`)
    else setMessage(`Test email sent to ${testTo.trim()}.`)
    setBusy(false)
    setTestTo('')
  }

  const filtered = rows.filter((r) => filter === 'all' || r.status === filter)
  const counts = {
    total: rows.length,
    sent: rows.filter((r) => r.status === 'sent').length,
    failed: rows.filter((r) => r.status === 'failed').length,
    queued: rows.filter((r) => r.status === 'queued' || r.status === 'sending').length,
  }

  return (
    <AdminLayout title="Email Delivery" subtitle="Transactional email outbox — view, retry and test">
      <div className="space-y-5">
        {message && <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{message}</div>}

        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Total', value: counts.total, Icon: Mail },
            { label: 'Sent', value: counts.sent, Icon: CheckCircle2 },
            { label: 'Failed', value: counts.failed, Icon: AlertTriangle },
            { label: 'Pending', value: counts.queued, Icon: Clock },
          ].map((c) => (
            <div key={c.label} className="rounded-xl border border-line bg-card p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><c.Icon className="h-3.5 w-3.5" />{c.label}</p>
              <p className="font-display text-2xl font-extrabold text-ink">{c.value}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-line bg-card p-4">
          <div className="flex flex-wrap items-end gap-3">
            <form onSubmit={sendTest} className="flex flex-1 flex-wrap items-end gap-2">
              <label className="min-w-[220px] flex-1">
                <span className="text-[11px] font-bold uppercase text-muted">Send a test email to</span>
                <input value={testTo} onChange={(e) => setTestTo(e.target.value)} type="email" placeholder="you@example.com" className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary" />
              </label>
              <button type="submit" disabled={busy} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50"><Send className="h-3.5 w-3.5" /> Send test</button>
            </form>
            <button type="button" onClick={processQueue} disabled={busy} className="btn btn-outline !h-9 text-xs font-bold disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> Process queue</button>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <select value={filter} onChange={(e) => setFilter(e.target.value as any)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
              <option value="all">All</option>
              <option value="failed">Failed</option>
              <option value="sent">Sent</option>
              <option value="queued">Pending</option>
            </select>
            <button type="button" onClick={load} className="btn btn-outline !h-9 px-3 text-xs font-bold"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
          </div>
          {loading ? (
            <p className="p-6 text-center text-sm text-muted">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">No emails in the outbox yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${statusStyle[r.status] || 'bg-mist text-muted'}`}>{r.status}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{r.subject}</p>
                    <p className="text-[11px] text-muted">{r.recipient} · {r.template} · {new Date(r.created_at).toLocaleString()}</p>
                    {r.last_error && <p className="text-[11px] text-error">Error: {r.last_error}</p>}
                  </div>
                  <span className="text-[11px] text-muted">attempts {r.attempts}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}