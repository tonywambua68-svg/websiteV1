import { useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { getBusinessSetting, setBusinessSetting } from '@/lib/businessSettings'
import { Save, CreditCard, Smartphone, Mail, RefreshCw, ShieldAlert, CheckCircle2, ShieldCheck } from 'lucide-react'

interface PaymentSettings {
  id: number
  paybill_enabled: boolean
  paybill_number: string | null
  paybill_business_name: string | null
  paybill_instructions: string | null
  stk_enabled: boolean
}

interface AnnouncementSettings {
  enabled: boolean
  title: string
  body: string
}

interface PaymentIssue {
  id: string
  order_id: string
  order_number: string | null
  provider: string | null
  status: string | null
  amount: number | null
  reference: string | null
  created_at: string
}

interface EmailFailure {
  id: string
  order_id: string
  email_type: string
  status: string
  order_number: string | null
  guest_phone: string | null
  created_at: string
}

export default function AdminPaymentSettings() {
  const [settings, setSettings] = useState<PaymentSettings | null>(null)
  const [issues, setIssues] = useState<PaymentIssue[]>([])
  const [emails, setEmails] = useState<EmailFailure[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [retrying, setRetrying] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState<AnnouncementSettings>({
    enabled: true,
    title: 'Secure Payment Options Coming Soon',
    body: "",
  })

  const load = async () => {
    const supabase = getSupabase()
    const [s, p, e] = await Promise.all([
      supabase.from('payment_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('payment_records').select('id, order_id, orders(order_number), provider, status, amount, reference, created_at')
        .in('status', ['failed', 'pending']).order('created_at', { ascending: false }).limit(10),
      supabase.from('order_email_dispatches').select('id, order_id, email_type, status, created_at, orders(order_number, guest_phone)')
        .eq('status', 'failed').order('created_at', { ascending: false }).limit(10),
    ])
    if (s.data) setSettings(s.data as PaymentSettings)
    setIssues(((p.data || []) as any[]).map((r) => ({
      id: r.id, order_id: r.order_id, order_number: r.orders?.order_number || null,
      provider: r.provider, status: r.status, amount: r.amount, reference: r.reference, created_at: r.created_at,
    })))
    setEmails(((e.data || []) as any[]).map((r) => ({
      id: r.id, order_id: r.order_id, email_type: r.email_type, status: r.status,
      order_number: r.orders?.order_number || null, guest_phone: r.orders?.guest_phone || null, created_at: r.created_at,
    })))

    // Load announcement config from central business settings.
    const [enabled, title, body] = await Promise.all([
      getBusinessSetting('payment_announcement_enabled'),
      getBusinessSetting('payment_announcement_title'),
      getBusinessSetting('payment_announcement_body'),
    ])
    setAnnouncement({
      enabled: enabled !== 'false',
      title: title || 'Secure Payment Options Coming Soon',
      body: body || "",
    })
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!settings) return
    setSaving(true); setError(null); setMessage(null)
    const supabase = getSupabase()
    const { error } = await supabase.from('payment_settings').update({
      paybill_enabled: settings.paybill_enabled,
      paybill_number: settings.paybill_number?.trim() || null,
      paybill_business_name: settings.paybill_business_name?.trim() || null,
      paybill_instructions: settings.paybill_instructions?.trim() || null,
      stk_enabled: settings.stk_enabled,
      updated_at: new Date().toISOString(),
    }).eq('id', 1)

    // Persist announcement config to central business settings.
    try {
      await setBusinessSetting('payment_announcement_enabled', announcement.enabled ? 'true' : 'false')
      await setBusinessSetting('payment_announcement_title', announcement.title)
      await setBusinessSetting('payment_announcement_body', announcement.body)
    } catch (annErr: any) {
      setError(annErr.message || 'Saved payment settings, but announcement config could not be written.')
      setSaving(false)
      load()
      return
    }

    if (error) setError(error.message)
    else setMessage('Payment settings saved.')
    setSaving(false)
    load()
  }

  const retryEmail = async (row: EmailFailure) => {
    if (!row.order_number || !row.guest_phone) { setError('Missing order/phone for this email.'); return }
    setRetrying(row.id); setError(null); setMessage(null)
    const supabase = getSupabase()
    const { data, error: fnErr } = await supabase.functions.invoke('send-order-confirmation', {
      body: { order_number: row.order_number, phone: row.guest_phone },
    })
    if (fnErr) setError(fnErr.message || 'Retry failed.')
    else if (data?.error) setError(data.error)
    else setMessage(`Email re-sent for ${row.order_number}.`)
    setRetrying(null)
    load()
  }

  return (
    <AdminLayout title="Payment Settings" subtitle="Configure M-Pesa Paybill and STK Push, and monitor payment/email failures">
      {message && <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep">{message}</div>}
      {error && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-bold text-error">{error}</div>}

      {!settings ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Paybill */}
          <section className="rounded-xl border border-line bg-card p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink"><CreditCard className="h-4 w-4 text-primary" /> Manual M-Pesa Paybill</h2>
            <label className="mt-4 flex items-center gap-2 text-xs font-bold text-ink">
              <input type="checkbox" checked={settings.paybill_enabled} onChange={(e) => setSettings({ ...settings, paybill_enabled: e.target.checked })} className="h-4 w-4 rounded border-line" />
              Enable Paybill at checkout
            </label>
            <div className="mt-4 space-y-3">
              <label className="block"><span className="text-[11px] font-bold uppercase text-muted">Paybill number</span>
                <input value={settings.paybill_number || ''} onChange={(e) => setSettings({ ...settings, paybill_number: e.target.value })} placeholder="e.g. 522533" className="input mt-1 w-full text-sm" /></label>
              <label className="block"><span className="text-[11px] font-bold uppercase text-muted">Business name</span>
                <input value={settings.paybill_business_name || ''} onChange={(e) => setSettings({ ...settings, paybill_business_name: e.target.value })} placeholder="OREMITECH SOLUTIONS" className="input mt-1 w-full text-sm" /></label>
              <label className="block"><span className="text-[11px] font-bold uppercase text-muted">Payment instructions</span>
                <textarea rows={3} value={settings.paybill_instructions || ''} onChange={(e) => setSettings({ ...settings, paybill_instructions: e.target.value })} placeholder="Go to M-Pesa → Pay Bill → enter Business Number and Account Number…" className="input mt-1 w-full text-sm" /></label>
            </div>
            <p className="mt-3 rounded-lg border border-amber/40 bg-amber/10 p-2.5 text-[11px] font-semibold text-amberdeep">
              A submitted transaction code is never treated as paid. An authorised admin must verify it against the official M-Pesa statement (Orders → Confirm M-Pesa Payment).
            </p>
          </section>

          {/* STK */}
          <section className="rounded-xl border border-line bg-card p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink"><Smartphone className="h-4 w-4 text-primary" /> Automatic STK Push</h2>
            <label className="mt-4 flex items-center gap-2 text-xs font-bold text-ink">
              <input type="checkbox" checked={settings.stk_enabled} onChange={(e) => setSettings({ ...settings, stk_enabled: e.target.checked })} className="h-4 w-4 rounded border-line" />
              Enable STK Push at checkout
            </label>
            <div className="mt-4 space-y-2 rounded-lg border border-line bg-page p-3 text-[11px] text-muted">
              <p><span className="font-bold text-ink">Environment:</span> set via the server secret <code>DARAJA_ENVIRONMENT</code> (sandbox | production).</p>
              <p><span className="font-bold text-ink">Production guard:</span> production STK stays disabled unless <code>DARAJA_ALLOW_PRODUCTION=true</code> and real Safaricom production credentials are set server-side.</p>
              <p><span className="font-bold text-ink">Callback:</span> configured server-side via <code>DARAJA_CALLBACK_URL</code> + <code>DARAJA_CALLBACK_TOKEN</code>. Secrets are never exposed here.</p>
              <p className="flex items-center gap-1 text-success"><CheckCircle2 className="h-3.5 w-3.5" /> Only a verified successful callback marks an order paid.</p>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-error/30 bg-error/10 p-2.5 text-[11px] font-semibold text-error">
              <ShieldAlert className="h-4 w-4" /> Never use sandbox shortcode 174379 for real payments.
            </div>
          </section>

          {/* Temporary payment announcement (central control — easy to switch off once payments are live) */}
          <section className="lg:col-span-2 rounded-xl border border-primary/20 bg-[#101d38]/5 p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="h-4 w-4 text-[#1674e8]" />
              <h2 className="font-display text-sm font-bold text-[#FFFFFF]">Temporary payment announcement</h2>
            </div>
            <p className="text-[12px] text-[#c7d2fe] mb-4">
              Shown site-wide while payment options are being finalised. Controlled from one place — flip the switch
              below to hide it as soon as checkout accepts real payments. No code changes or redeploy required.
            </p>
            <label className="mb-3 flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={announcement.enabled}
                onChange={(e) => setAnnouncement({ ...announcement, enabled: e.target.checked })}
                className="h-4 w-4 rounded border-[#398cff] text-[#1674e8] focus:ring-[#1674e8]"
              />
              <span className="font-semibold text-[#FFFFFF]">Show "Secure Payment Options Coming Soon" on the storefront</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-2 mb-3">
              <div>
                <label className="block text-[11px] font-bold text-[#93c5fd] uppercase tracking-wider mb-1">Announcement title</label>
                <input
                  value={announcement.title}
                  onChange={(e) => setAnnouncement({ ...announcement, title: e.target.value })}
                  placeholder="Secure Payment Options Coming Soon"
                  className="input mt-1 w-full text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#93c5fd] uppercase tracking-wider mb-1">Announcement message</label>
              <textarea
                rows={3}
                value={announcement.body}
                onChange={(e) => setAnnouncement({ ...announcement, body: e.target.value })}
                placeholder="We're putting the finishing touches on our payment options…"
                className="input mt-1 w-full text-sm"
              />
            </div>
            <p className="mt-2 text-[11px] text-[#93c5fd]">
              To make the toggle take effect on the live storefront, apply the accompanying Supabase migration that
              exposes <code className="text-[#1674e8]">payment_announcement_*</code> keys through the public settings
              function. Until then the announcement shows by default (enabled).
            </p>
          </section>

          <div className="lg:col-span-2">
            <button type="button" onClick={save} disabled={saving} className="btn btn-primary !h-10 text-xs font-bold disabled:opacity-50">
              <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save payment settings'}
            </button>
          </div>

          {/* Recent payment issues */}
          <section className="rounded-xl border border-line bg-card p-5 shadow-xs">
            <h2 className="font-display text-sm font-bold text-ink">Recent payment issues</h2>
            {issues.length === 0 ? <p className="mt-3 text-xs text-muted">No failed or pending payments.</p> : (
              <ul className="mt-3 divide-y divide-line text-xs">
                {issues.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="font-mono font-bold text-ink">{i.order_number || i.order_id.slice(0, 8)}</span>
                    <span className="text-muted">{i.provider} · {i.status}{i.reference ? ` · ${i.reference}` : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Email failures */}
          <section className="rounded-xl border border-line bg-card p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-ink"><Mail className="h-4 w-4 text-primary" /> Failed emails</h2>
            {emails.length === 0 ? <p className="mt-3 text-xs text-muted">No failed emails.</p> : (
              <ul className="mt-3 divide-y divide-line text-xs">
                {emails.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="font-mono font-bold text-ink">{e.order_number || e.order_id.slice(0, 8)}</span>
                      <span className="ml-2 text-muted">{e.email_type}</span>
                    </span>
                    <button type="button" onClick={() => retryEmail(e)} disabled={retrying === e.id} className="btn btn-outline !h-7 shrink-0 text-[10px] font-bold disabled:opacity-50">
                      <RefreshCw className="h-3 w-3" /> {retrying === e.id ? 'Retrying…' : 'Retry'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  )
}