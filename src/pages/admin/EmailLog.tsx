import { FormEvent, useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatNairobi } from '@/lib/commerce'
import {
  DEFAULT_EMAIL_TEMPLATES,
  MONTHLY_EMAIL_ALLOWANCE,
  SENDER_IDENTITIES,
  SUPPORT_INBOX_EMAIL,
  TEMPLATE_GROUPS,
  renderTemplateSkeletonPreview,
  type EmailTemplateRecord,
  type SenderIdentityKey,
} from '@/lib/emailTemplates'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react'

interface OutboxRow {
  id: string
  recipient: string
  subject: string
  template: string
  category?: string | null
  order_number?: string | null
  reference_code?: string | null
  trigger_event?: string | null
  sender_identity?: string | null
  sender_email?: string | null
  status: string
  attempts: number
  max_attempts?: number | null
  last_error: string | null
  provider_message_id?: string | null
  created_at: string
  sent_at: string | null
  delivered_at?: string | null
  bounced_at?: string | null
  meta?: Record<string, unknown> | null
}

type TabKey = 'delivery' | 'templates' | 'senders'
type FilterKey =
  | 'all'
  | 'customer'
  | 'admin'
  | 'order'
  | 'payment'
  | 'invoice'
  | 'shipping'
  | 'newsletter'
  | 'failed'

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'All emails' },
  { key: 'customer', label: 'Customer emails' },
  { key: 'admin', label: 'Admin notifications' },
  { key: 'order', label: 'Order emails' },
  { key: 'payment', label: 'Payment emails' },
  { key: 'invoice', label: 'Invoice emails' },
  { key: 'shipping', label: 'Shipping emails' },
  { key: 'newsletter', label: 'Newsletter emails' },
  { key: 'failed', label: 'Failed emails' },
]

const STATUS_STYLE: Record<string, string> = {
  queued: 'bg-amber/15 text-amberdeep',
  sending: 'bg-sky/15 text-sky',
  sent: 'bg-blue-100 text-blue-800',
  delivered: 'bg-success/15 text-success',
  bounced: 'bg-error/15 text-error',
  complained: 'bg-error/15 text-error',
  failed: 'bg-error/15 text-error',
  skipped: 'bg-mist text-muted',
}

const CONFIG_STATUS_BADGE: Record<string, { label: string; tone: string }> = {
  skeleton_ready: { label: 'Infrastructure Ready (Draft Shell)', tone: 'bg-blue-50 text-primary border-blue-200' },
  configured: { label: 'Configured', tone: 'bg-success/10 text-success border-success/30' },
  auth_smtp_required: { label: 'Requires Supabase Auth SMTP / Hook', tone: 'bg-amber/15 text-amberdeep border-amber/30' },
  disabled: { label: 'Disabled', tone: 'bg-mist text-muted border-line' },
}

const CUSTOMER_CATEGORIES = new Set(['order', 'payment', 'invoice', 'shipping', 'account', 'quotation', 'newsletter', 'customer'])

function inferCategory(r: OutboxRow): string {
  if (r.category) return r.category
  if (r.template.startsWith('admin_')) return 'admin'
  if (r.template === 'payment_confirmation' || r.template === 'mpesa_payment_instructions' || r.template === 'refund_completed') return 'payment'
  if (r.template === 'invoice') return 'invoice'
  if (['order_packed', 'order_dispatched', 'order_delivered'].includes(r.template)) return 'shipping'
  if (r.template.startsWith('newsletter_')) return 'newsletter'
  if (r.template.startsWith('business_quote')) return 'quotation'
  if (['customer_registration', 'password_reset'].includes(r.template)) return 'account'
  if (r.template === 'system_test') return 'system'
  return 'order'
}

function matchesFilter(r: OutboxRow, filter: FilterKey): boolean {
  const cat = inferCategory(r)
  switch (filter) {
    case 'all': return true
    case 'customer': return CUSTOMER_CATEGORIES.has(cat) && !r.template.startsWith('admin_')
    case 'admin': return cat === 'admin' || r.template.startsWith('admin_')
    case 'order': return cat === 'order'
    case 'payment': return cat === 'payment'
    case 'invoice': return cat === 'invoice'
    case 'shipping': return cat === 'shipping'
    case 'newsletter': return cat === 'newsletter'
    case 'failed': return ['failed', 'bounced', 'complained'].includes(r.status)
    default: return true
  }
}

export default function AdminEmailLog() {
  const [tab, setTab] = useState<TabKey>('delivery')
  const [rows, setRows] = useState<OutboxRow[]>([])
  const [templates, setTemplates] = useState<EmailTemplateRecord[]>(DEFAULT_EMAIL_TEMPLATES)
  const [templatesFromDb, setTemplatesFromDb] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [togglingKey, setTogglingKey] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [testTo, setTestTo] = useState('')
  const [testSender, setTestSender] = useState<SenderIdentityKey>('support')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [search, setSearch] = useState('')
  const [previewTemplate, setPreviewTemplate] = useState<EmailTemplateRecord | null>(null)

  const load = async () => {
    setLoading(true)
    const supabase = getSupabase()
    if (!supabase) { setMessage('Database not configured.'); setLoading(false); return }

    const [outboxRes, tplRes] = await Promise.all([
      supabase.from('email_outbox').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('email_templates').select('*'),
    ])

    if (outboxRes.error) setMessage(outboxRes.error.message)
    else setRows((outboxRes.data ?? []) as OutboxRow[])

    if (!tplRes.error && Array.isArray(tplRes.data) && tplRes.data.length > 0) {
      const dbMap = new Map((tplRes.data as any[]).map((row) => [row.key, row]))
      const merged = DEFAULT_EMAIL_TEMPLATES.map((def) => {
        const live = dbMap.get(def.key)
        if (!live) return def
        return {
          ...def,
          config_status: live.config_status || def.config_status,
          is_enabled: typeof live.is_enabled === 'boolean' ? live.is_enabled : def.is_enabled,
          sender_identity: live.sender_identity || def.sender_identity,
          sender_email: live.sender_email || def.sender_email,
        }
      })
      setTemplates(merged)
      setTemplatesFromDb(true)
    } else {
      setTemplates(DEFAULT_EMAIL_TEMPLATES)
      setTemplatesFromDb(false)
    }

    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  const processQueue = async (outboxId?: string) => {
    if (outboxId) setRetryingId(outboxId)
    else setBusy(true)
    setMessage(null)
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('process-email-outbox', {
      body: outboxId ? { outbox_id: outboxId, force_retry: true } : {},
    })
    if (error) setMessage(`Could not process queue: ${error.message}`)
    else if (data?.error) setMessage(`Queue error: ${data.error}`)
    else setMessage(`Processed ${data?.processed ?? 0} email(s): ${data?.sent ?? 0} sent, ${data?.failed ?? 0} failed${data?.skipped ? `, ${data.skipped} skipped` : ''}.`)
    setBusy(false)
    setRetryingId(null)
    void load()
  }

  const sendTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testTo.trim()) { setMessage('Enter a test recipient.'); return }
    setBusy(true); setMessage(null)
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('send-test-email', {
      body: { to: testTo.trim(), sender_identity: testSender },
    })
    if (error) setMessage(`Test failed: ${error.message}`)
    else if (data?.error) setMessage(`Test failed: ${data.error}`)
    else setMessage(`Test email sent to ${testTo.trim()} via ${data?.sender || testSender}.`)
    setBusy(false)
    setTestTo('')
    void load()
  }

  const toggleTemplate = async (tpl: EmailTemplateRecord) => {
    const supabase = getSupabase()
    if (!supabase) return
    if (!templatesFromDb) {
      setMessage('Apply the latest email infrastructure migration before persisting template toggles.')
      return
    }
    setTogglingKey(tpl.key)
    setMessage(null)
    const nextEnabled = !tpl.is_enabled
    const { error } = await supabase
      .from('email_templates')
      .update({ is_enabled: nextEnabled, updated_at: new Date().toISOString() })
      .eq('key', tpl.key)
    setTogglingKey(null)
    if (error) {
      setMessage(`Could not update template ${tpl.name}: ${error.message}`)
      return
    }
    setTemplates((prev) => prev.map((t) => (t.key === tpl.key ? { ...t, is_enabled: nextEnabled } : t)))
    setMessage(`${tpl.name} ${nextEnabled ? 'enabled' : 'disabled'}.`)
  }

  const metrics = useMemo(() => {
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const monthRows = rows.filter((r) => (r.sent_at || r.created_at) >= monthStart)
    const sentThisMonth = monthRows.filter((r) => ['sent', 'delivered', 'bounced', 'complained'].includes(r.status)).length
    const webhookDelivered = rows.filter((r) => r.status === 'delivered').length
    const acceptedSent = rows.filter((r) => r.status === 'sent').length
    const failed = rows.filter((r) => r.status === 'failed').length
    const pending = rows.filter((r) => r.status === 'queued' || r.status === 'sending').length
    const bounced = rows.filter((r) => r.status === 'bounced' || r.status === 'complained').length
    const usagePct = Math.min(100, Math.round((sentThisMonth / MONTHLY_EMAIL_ALLOWANCE) * 100))
    return {
      sentThisMonth,
      deliveredTotal: webhookDelivered + acceptedSent,
      webhookDelivered,
      acceptedSent,
      failed,
      pending,
      bounced,
      usagePct,
      remaining: Math.max(0, MONTHLY_EMAIL_ALLOWANCE - sentThisMonth),
    }
  }, [rows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (!matchesFilter(r, filter)) return false
      if (!q) return true
      return [
        r.recipient,
        r.subject,
        r.template,
        r.category,
        r.order_number,
        r.reference_code,
        r.trigger_event,
        r.last_error,
      ].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    })
  }, [rows, filter, search])

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://<your-project>.supabase.co'
  const webhookUrl = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/resend-webhook`

  return (
    <AdminLayout
      title="Email Delivery & Templates"
      subtitle="Resend outbox tracking, 3,000/month quota monitoring, template controls, and sender identities"
      actions={
        <button type="button" onClick={() => void load()} disabled={loading} className="btn btn-outline !h-9 px-3 text-xs font-bold">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      }
    >
      <div className="space-y-5">
        {message && (
          <div className="flex items-center justify-between rounded-lg border border-line bg-card px-4 py-3 text-xs font-semibold text-ink">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">✕</button>
          </div>
        )}

        {/* Navigation tabs */}
        <div className="flex flex-wrap gap-2 border-b border-line pb-3">
          {[
            { key: 'delivery' as TabKey, label: `Delivery History (${rows.length})` },
            { key: 'templates' as TabKey, label: `Email Templates (${templates.length})` },
            { key: 'senders' as TabKey, label: 'Sender Identities & Setup' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                tab === t.key ? 'bg-primary text-white shadow-xs' : 'border border-line bg-card text-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'delivery' && (
          <>
            {/* Monthly allowance bar */}
            <div className="rounded-xl border border-line bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Monthly Resend Usage Allowance</p>
                  <p className="mt-0.5 text-sm font-bold text-ink">
                    {metrics.sentThisMonth.toLocaleString()} / {MONTHLY_EMAIL_ALLOWANCE.toLocaleString()} emails sent this month ({metrics.usagePct}%)
                  </p>
                </div>
                <span className="rounded-full bg-mist px-3 py-1 text-xs font-bold text-ink">
                  {metrics.remaining.toLocaleString()} remaining
                </span>
              </div>
              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-mist">
                <div
                  className={`h-full rounded-full transition-all ${metrics.usagePct >= 90 ? 'bg-error' : metrics.usagePct >= 75 ? 'bg-amber' : 'bg-primary'}`}
                  style={{ width: `${metrics.usagePct}%` }}
                />
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-line bg-card p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><Mail className="h-3.5 w-3.5 text-primary" /> Sent this month</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-ink">{metrics.sentThisMonth}</p>
                <p className="text-[11px] text-muted">Accepted by Resend this month</p>
              </div>
              <div className="rounded-xl border border-line bg-card p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> Delivered</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-success">{metrics.deliveredTotal}</p>
                <p className="text-[11px] text-muted">{metrics.webhookDelivered} webhook confirmed · {metrics.acceptedSent} accepted</p>
              </div>
              <div className="rounded-xl border border-line bg-card p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><AlertTriangle className="h-3.5 w-3.5 text-error" /> Failed</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-error">{metrics.failed}</p>
                <p className="text-[11px] text-muted">Requires retry or inspection</p>
              </div>
              <div className="rounded-xl border border-line bg-card p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><Clock className="h-3.5 w-3.5 text-amber" /> Pending</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-ink">{metrics.pending}</p>
                <p className="text-[11px] text-muted">Queued or sending</p>
              </div>
              <div className="rounded-xl border border-line bg-card p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-muted"><AlertTriangle className="h-3.5 w-3.5 text-error" /> Bounced</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-ink">{metrics.bounced}</p>
                <p className="text-[11px] text-muted">Tracked via Resend webhook</p>
              </div>
            </div>

            {/* Test & Queue actions */}
            <div className="rounded-xl border border-line bg-card p-4">
              <div className="flex flex-wrap items-end gap-3">
                <form onSubmit={sendTest} className="flex flex-1 flex-wrap items-end gap-2">
                  <label className="min-w-[200px] flex-1">
                    <span className="text-[11px] font-bold uppercase text-muted">Test recipient email</span>
                    <input value={testTo} onChange={(e) => setTestTo(e.target.value)} type="email" placeholder="test@example.com" className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary" />
                  </label>
                  <label className="min-w-[220px]">
                    <span className="text-[11px] font-bold uppercase text-muted">Sender identity</span>
                    <select value={testSender} onChange={(e) => setTestSender(e.target.value as SenderIdentityKey)} className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary">
                      {SENDER_IDENTITIES.map((s) => <option key={s.key} value={s.key}>{s.label} ({s.email})</option>)}
                    </select>
                  </label>
                  <button type="submit" disabled={busy} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50"><Send className="h-3.5 w-3.5" /> Send test</button>
                </form>
                <button type="button" onClick={() => void processQueue()} disabled={busy} className="btn btn-outline !h-9 text-xs font-bold disabled:opacity-50">
                  <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /> Process queue
                </button>
              </div>
            </div>

            {/* Filters & History */}
            <div className="rounded-xl border border-line bg-card">
              <div className="space-y-3 border-b border-line p-3">
                <div className="flex flex-wrap gap-1.5">
                  {FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFilter(f.key)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                        filter === f.key ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted hover:text-ink'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search recipient, subject, order #, reference, trigger, or error…"
                    className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-primary"
                  />
                </div>
              </div>

              {loading ? (
                <p className="p-6 text-center text-sm text-muted">Loading…</p>
              ) : filtered.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted">No matching emails in the outbox.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-line bg-mist/60 text-[10px] font-extrabold uppercase text-muted">
                      <tr>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Recipient &amp; Subject</th>
                        <th className="px-3 py-2.5">Category</th>
                        <th className="px-3 py-2.5">Order / Ref</th>
                        <th className="px-3 py-2.5">Trigger / Event</th>
                        <th className="px-3 py-2.5">Date &amp; Time</th>
                        <th className="px-3 py-2.5">Attempts &amp; Error</th>
                        <th className="px-3 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filtered.map((r) => {
                        const cat = inferCategory(r)
                        const orderRef = r.order_number || r.reference_code || '—'
                        const canRetry = ['queued', 'failed', 'bounced'].includes(r.status)
                        return (
                          <tr key={r.id} className="hover:bg-mist/30">
                            <td className="px-3 py-2.5 align-top">
                              <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${STATUS_STYLE[r.status] || 'bg-mist text-muted'}`}>
                                {r.status}
                              </span>
                            </td>
                            <td className="max-w-xs px-3 py-2.5 align-top">
                              <p className="font-semibold text-ink">{r.subject}</p>
                              <p className="text-[11px] text-muted">{r.recipient}</p>
                              {r.sender_email && <p className="text-[10px] text-muted">From: {r.sender_email}</p>}
                            </td>
                            <td className="px-3 py-2.5 align-top">
                              <span className="rounded bg-mist px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink">{cat}</span>
                            </td>
                            <td className="px-3 py-2.5 align-top font-mono text-[11px] font-semibold text-ink">{orderRef}</td>
                            <td className="px-3 py-2.5 align-top">
                              <p className="font-mono text-[11px] text-ink">{r.trigger_event || r.template}</p>
                              <p className="text-[10px] text-muted">{r.template}</p>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 align-top text-[11px] text-muted">
                              <div>{formatNairobi(r.sent_at || r.created_at)}</div>
                              {r.delivered_at && <div className="text-[10px] text-success">Delivered {formatNairobi(r.delivered_at)}</div>}
                            </td>
                            <td className="max-w-xs px-3 py-2.5 align-top">
                              <p className="text-[11px] text-muted">Attempts: {r.attempts}</p>
                              {r.last_error && <p className="mt-0.5 text-[11px] text-error">{r.last_error}</p>}
                            </td>
                            <td className="px-3 py-2.5 text-right align-top">
                              {canRetry && (
                                <button
                                  type="button"
                                  disabled={retryingId === r.id}
                                  onClick={() => void processQueue(r.id)}
                                  className="btn btn-outline !h-7 px-2 text-[10px] font-bold disabled:opacity-50"
                                >
                                  <RefreshCw className={`h-3 w-3 ${retryingId === r.id ? 'animate-spin' : ''}`} />
                                  {retryingId === r.id ? 'Sending…' : 'Retry'}
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'templates' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-ink">
              <p className="font-bold">Template Infrastructure Ready — Final Copy Pending Design</p>
              <p className="mt-1 text-muted">
                Every event trigger is wired to its structural shell, sender identity, and dynamic payload fields. Final branding and email copy will be designed together before finalising templates in Resend.
                {!templatesFromDb && ' (Showing local registry defaults until the latest SQL migration is applied.)'}
              </p>
            </div>

            {TEMPLATE_GROUPS.map((group) => {
              const items = templates.filter((t) => t.group_key === group.key)
              return (
                <section key={group.key} className="rounded-xl border border-line bg-card overflow-hidden">
                  <div className="border-b border-line bg-mist px-4 py-3">
                    <h2 className="font-display text-sm font-bold text-ink">{group.label} ({items.length})</h2>
                    <p className="text-[11px] text-muted">{group.description}</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-line text-[10px] font-extrabold uppercase text-muted">
                        <tr>
                          <th className="px-4 py-2.5">Template &amp; Purpose</th>
                          <th className="px-3 py-2.5">Trigger</th>
                          <th className="px-3 py-2.5">Recipient</th>
                          <th className="px-3 py-2.5">Sender Identity</th>
                          <th className="px-3 py-2.5">Config Status</th>
                          <th className="px-3 py-2.5">Enabled</th>
                          <th className="px-4 py-2.5 text-right">Preview</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {items.map((tpl) => {
                          const badge = CONFIG_STATUS_BADGE[tpl.config_status] || CONFIG_STATUS_BADGE.skeleton_ready
                          return (
                            <tr key={tpl.key} className="hover:bg-mist/30">
                              <td className="max-w-xs px-4 py-3 align-top">
                                <p className="font-bold text-ink">{tpl.name}</p>
                                <p className="mt-0.5 text-[11px] text-muted">{tpl.purpose}</p>
                                <p className="mt-0.5 font-mono text-[10px] text-muted">{tpl.key}</p>
                              </td>
                              <td className="px-3 py-3 align-top font-mono text-[11px] text-ink">{tpl.trigger_event}</td>
                              <td className="px-3 py-3 align-top text-[11px] text-ink">{tpl.recipient_type}</td>
                              <td className="px-3 py-3 align-top text-[11px]">
                                <p className="font-semibold text-ink capitalize">OREMITECH {tpl.sender_identity}</p>
                                <p className="font-mono text-[10px] text-muted">{tpl.sender_email}</p>
                              </td>
                              <td className="px-3 py-3 align-top">
                                <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.tone}`}>
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-3 py-3 align-top">
                                <button
                                  type="button"
                                  disabled={togglingKey === tpl.key}
                                  onClick={() => void toggleTemplate(tpl)}
                                  className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase transition ${
                                    tpl.is_enabled ? 'bg-success/15 text-success' : 'bg-mist text-muted'
                                  }`}
                                >
                                  {togglingKey === tpl.key ? 'Saving…' : tpl.is_enabled ? 'Enabled' : 'Disabled'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right align-top">
                                <button
                                  type="button"
                                  onClick={() => setPreviewTemplate(tpl)}
                                  className="btn btn-outline !h-7 px-2.5 text-[11px] font-bold"
                                >
                                  <Eye className="h-3.5 w-3.5" /> Preview
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )
            })}
          </div>
        )}

        {tab === 'senders' && (
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-line bg-card p-5 space-y-3">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <Mail className="h-4 w-4 text-primary" /> Verified Sender Identities (mail.oremitech.co.ke)
              </h2>
              <p className="text-xs text-muted">
                These are Resend send-only identities on the verified domain <code>mail.oremitech.co.ke</code>. They are not paid mailboxes. Customer replies and admin notifications route to <strong>{SUPPORT_INBOX_EMAIL}</strong>.
              </p>
              <div className="space-y-2.5">
                {SENDER_IDENTITIES.map((s) => (
                  <div key={s.key} className="rounded-lg border border-line bg-page p-3">
                    <p className="text-xs font-bold text-ink">{s.formatted}</p>
                    <p className="mt-1 text-[11px] text-muted">{s.usage}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-line bg-card p-5 space-y-3">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <ShieldCheck className="h-4 w-4 text-success" /> Business Support Inbox &amp; Resend Hooks
              </h2>
              <div className="rounded-lg border border-line bg-page p-3 text-xs space-y-1">
                <p><strong>Reply-To &amp; Admin Notifications:</strong> <span className="font-mono">{SUPPORT_INBOX_EMAIL}</span></p>
                <p className="text-[11px] text-muted">All admin alerts (new orders, PayBill references, verified payments, quotation requests, contact enquiries, return requests, and delivery failures) are sent here.</p>
              </div>
              <div className="rounded-lg border border-line bg-page p-3 text-xs space-y-1.5">
                <p className="font-bold text-ink">Resend Webhook Endpoint (Delivery &amp; Bounces)</p>
                <p className="break-all rounded bg-white px-2 py-1 font-mono text-[11px] border border-line">{webhookUrl}</p>
                <p className="text-[11px] text-muted">Subscribe to <code>email.sent</code>, <code>email.delivered</code>, <code>email.bounced</code>, <code>email.complained</code>, and <code>email.delivery_delayed</code> in Resend to track live bounces and delivery status.</p>
              </div>
              <div className="rounded-lg border border-amber/30 bg-amber/10 p-3 text-xs space-y-1">
                <p className="font-bold text-amberdeep">Supabase Auth Emails (Registration Confirmation &amp; Password Reset)</p>
                <p className="text-[11px] text-amberdeep/90">
                  Configure Resend SMTP in Supabase Auth Settings (or connect the <code>auth-email-hook</code> Edge Function in Supabase Auth Hooks) so verification &amp; password reset emails deliver from <code>support@mail.oremitech.co.ke</code>.
                </p>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Template Structural Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setPreviewTemplate(null)}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-line bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-ink">{previewTemplate.name}</h3>
                <p className="text-xs text-muted">
                  From: <span className="font-mono">{previewTemplate.sender_email}</span> · Reply-To: <span className="font-mono">{SUPPORT_INBOX_EMAIL}</span> · Trigger: <span className="font-mono">{previewTemplate.trigger_event}</span>
                </p>
              </div>
              <button type="button" onClick={() => setPreviewTemplate(null)} aria-label="Close preview" className="rounded p-1 text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 overflow-hidden rounded-lg border border-line">
              <iframe
                title={`Preview ${previewTemplate.name}`}
                sandbox=""
                srcDoc={renderTemplateSkeletonPreview(previewTemplate)}
                className="h-[420px] w-full bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
