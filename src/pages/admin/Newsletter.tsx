import { useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { Search, Download, Mail, UserCheck, UserX, Save } from 'lucide-react'

interface Sub {
  id: string
  email: string
  status: string
  consent: boolean
  created_at: string
  unsubscribed_at: string | null
}
interface Campaign {
  id: string
  subject: string
  body: string
  status: string
  created_at: string
  sent_at: string | null
}

export default function AdminNewsletter() {
  const [subs, setSubs] = useState<Sub[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'unsubscribed'>('all')
  const [form, setForm] = useState({ subject: '', body: '', status: 'draft' })
  const [busy, setBusy] = useState(false)
  const [testEmail, setTestEmail] = useState('')

  const load = async () => {
    setLoading(true)
    setMessage(null)
    const supabase = getSupabase()
    if (!supabase) { setMessage('Database not configured.'); setLoading(false); return }
    const [s, c] = await Promise.all([
      supabase.from('newsletter_subscriptions').select('*').order('created_at', { ascending: false }),
      supabase.from('newsletter_campaigns').select('*').order('created_at', { ascending: false }),
    ])
    if (s.error) setMessage(`Subscribers: ${s.error.message}`)
    else setSubs((s.data ?? []) as Sub[])
    if (c.error) setMessage(`Campaigns: ${c.error.message}`)
    else setCampaigns((c.data ?? []) as Campaign[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return subs.filter((s) => {
      if (filter === 'active' && s.status !== 'active') return false
      if (filter === 'unsubscribed' && s.status !== 'unsubscribed') return false
      return !q || s.email.toLowerCase().includes(q)
    })
  }, [subs, search, filter])

  const activeCount = subs.filter((s) => s.status === 'active').length

  const toggle = async (s: Sub) => {
    const supabase = getSupabase()
    if (!supabase) return
    const next = s.status === 'active' ? 'unsubscribed' : 'active'
    const { error } = await supabase
      .from('newsletter_subscriptions')
      .update({ status: next, unsubscribed_at: next === 'unsubscribed' ? new Date().toISOString() : null })
      .eq('id', s.id)
    if (error) setMessage(`Could not update: ${error.message}`)
    else { setMessage('Subscriber updated.'); load() }
  }

  const exportCsv = () => {
    const rows = [['email', 'status', 'consent', 'created_at'], ...filtered.map((s) => [s.email, s.status, String(s.consent), s.created_at])]
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `oremitech-subscribers-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.subject.trim() || !form.body.trim()) { setMessage('Subject and message are required.'); return }
    const supabase = getSupabase()
    if (!supabase) return
    const { error } = await supabase.from('newsletter_campaigns').insert({
      subject: form.subject.trim(),
      body: form.body.trim(),
      status: form.status,
    })
    if (error) setMessage(`Could not save campaign: ${error.message}`)
    else { setMessage('Campaign saved (no email is sent automatically).'); setForm({ subject: '', body: '', status: 'draft' }); load() }
  }

  const sendCampaign = async (c: Campaign, test: boolean) => {
    if (test && !testEmail.trim()) { setMessage('Enter a test email address first.'); return }
    setBusy(true); setMessage(null)
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('send-newsletter-campaign', {
      body: { campaign_id: c.id, ...(test ? { test_email: testEmail.trim() } : {}) },
    })
    if (error) setMessage(`Send failed: ${error.message}`)
    else if (data?.error) setMessage(`Send failed: ${data.error}`)
    else if (test) setMessage(`Test email sent to ${testEmail.trim()}.`)
    else setMessage(`Campaign sent: ${data?.sent ?? 0} delivered, ${data?.skipped ?? 0} skipped, ${data?.failed ?? 0} failed.`)
    setBusy(false)
    load()
  }

  return (
    <AdminLayout title="Newsletter" subtitle="Subscribers and campaigns — no email is sent without a configured provider">
      <div className="space-y-5">
        {message && <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{message}</div>}

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-card p-4">
            <p className="text-[11px] font-bold uppercase text-muted">Total</p>
            <p className="font-display text-2xl font-extrabold text-ink">{subs.length}</p>
          </div>
          <div className="rounded-xl border border-line bg-card p-4">
            <p className="text-[11px] font-bold uppercase text-muted">Active</p>
            <p className="font-display text-2xl font-extrabold text-success">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-line bg-card p-4">
            <p className="text-[11px] font-bold uppercase text-muted">Unsubscribed</p>
            <p className="font-display text-2xl font-extrabold text-ink">{subs.length - activeCount}</p>
          </div>
        </div>

        {/* Subscribers */}
        <div className="rounded-xl border border-line bg-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search email" className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary" />
            </div>
            <select value={filter} onChange={(e) => setFilter(e.target.value as any)} className="rounded-lg border border-line bg-white px-3 py-2 text-sm">
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="unsubscribed">Unsubscribed</option>
            </select>
            <button type="button" onClick={exportCsv} className="btn btn-outline !h-9 px-3 text-xs font-bold"><Download className="h-3.5 w-3.5" /> Export</button>
          </div>
          {loading ? (
            <p className="p-6 text-center text-sm text-muted">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">No subscribers.</p>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Mail className="h-4 w-4 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{s.email}</p>
                    <p className="text-[11px] text-muted">Subscribed {new Date(s.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${s.status === 'active' ? 'bg-success/10 text-success' : 'bg-mist text-muted'}`}>{s.status}</span>
                  <button type="button" onClick={() => toggle(s)} className="btn btn-outline !h-8 px-2 text-[11px] font-bold">
                    {s.status === 'active' ? <><UserX className="h-3.5 w-3.5" /> Unsubscribe</> : <><UserCheck className="h-3.5 w-3.5" /> Reactivate</>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Campaigns */}
        <div className="rounded-xl border border-line bg-card p-4">
          <h2 className="font-display text-sm font-bold text-ink">Campaigns</h2>
          <p className="text-[11px] text-muted">Prepare messages here. Sending requires a configured email provider (not configured by default).</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-[220px] flex-1">
              <span className="text-[11px] font-bold uppercase text-muted">Test email address</span>
              <input value={testEmail} onChange={(e) => setTestEmail(e.target.value)} type="email" placeholder="you@example.com" className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary" />
            </label>
          </div>
          <form onSubmit={createCampaign} className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase text-muted">Subject</span>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} maxLength={200} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary" placeholder="e.g. New laptops in stock" />
            </label>
            <label className="sm:col-span-2">
              <span className="text-[11px] font-bold uppercase text-muted">Message</span>
              <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={4} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary" placeholder="Write your promotional message…" />
            </label>
            <label>
              <span className="text-[11px] font-bold uppercase text-muted">Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm">
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
              </select>
            </label>
            <div className="flex items-end">
              <button type="submit" className="btn btn-primary !h-9 w-full text-xs font-bold"><Save className="h-3.5 w-3.5" /> Save campaign</button>
            </div>
          </form>

          {campaigns.length > 0 && (
            <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
              {campaigns.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{c.subject}</p>
                    <p className="text-[11px] text-muted">{new Date(c.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className="rounded bg-mist px-1.5 py-0.5 text-[10px] font-bold uppercase text-muted">{c.status}</span>
                  <button type="button" disabled={busy} onClick={() => sendCampaign(c, true)} className="btn btn-outline !h-8 px-2 text-[11px] font-bold disabled:opacity-50">Test</button>
                  <button type="button" disabled={busy} onClick={() => sendCampaign(c, false)} className="btn btn-primary !h-8 px-2 text-[11px] font-bold disabled:opacity-50">Send</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}