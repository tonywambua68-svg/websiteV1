import { FormEvent, useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useProductStore } from '@/store/productStore'
import { useOrderStore } from '@/store/orderStore'
import { isKenyanPhone, normalizePhone } from '@/lib/commerce'
import { Settings, Save, CheckCircle2, ShieldAlert, Download, Database, Bell, BellOff } from 'lucide-react'
import { getPushSupport, pushPermission, subscribeUserToPush, unsubscribeThisDevice } from '@/lib/push'

export default function AdminSettings() {
  const { user } = useAuthStore()
  const isOwner = user?.role === 'owner'
  const { settings, load, setSettings } = useSettingsStore()
  const { allProducts } = useProductStore()
  const { orders } = useOrderStore()

  const [form, setForm] = useState({
    business_name: settings.business_name || 'OREMITECH',
    tagline: settings.tagline || 'Verified laptops and computer accessories in Kenya',
    currency: 'KES',
    timezone: 'Africa/Nairobi',
    whatsapp_e164: settings.whatsapp_e164 || '',
    store_email: settings.store_email || '',
    store_location: settings.store_location || '',
    ga_measurement_id: settings.ga_measurement_id || '',
    gsc_verification: settings.gsc_verification || '',
    social_x_url: settings.social_x_url || '',
    social_facebook_url: settings.social_facebook_url || '',
  })

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [orderAlertPhone, setOrderAlertPhone] = useState('')
  const [adminNotificationEmail, setAdminNotificationEmail] = useState('admin@oremitech.co.ke')
  const [blockedSellerNames, setBlockedSellerNames] = useState('')

  // Push notification preferences (owner-controlled, stored in business_settings).
  const PUSH_CATEGORIES: Array<{ key: string; label: string }> = [
    { key: 'order', label: 'New orders' },
    { key: 'payment', label: 'Verified payments & refunds' },
    { key: 'support', label: 'Complaints & inquiries' },
    { key: 'return', label: 'Return requests' },
    { key: 'product', label: 'Stock alerts' },
    { key: 'system', label: 'Critical system failures' },
  ]
  const [pushEnabled, setPushEnabled] = useState(true)
  const [pushDisabled, setPushDisabled] = useState<string[]>([])
  const [pushDeviceState, setPushDeviceState] = useState<string>('')

  useEffect(() => {
    load()
    const supabase = getSupabase()
    if (supabase && isOwner) {
      void supabase.from('business_settings').select('value').eq('key', 'order_alert_phone').maybeSingle()
        .then(({ data }) => setOrderAlertPhone(data?.value || ''))
      void supabase.from('business_settings').select('value').eq('key', 'admin_notification_email').maybeSingle()
        .then(({ data }) => setAdminNotificationEmail(data?.value || 'admin@oremitech.co.ke'))
      void supabase.from('business_settings').select('value').eq('key', 'blocked_seller_names').maybeSingle()
        .then(({ data }) => setBlockedSellerNames(data?.value || ''))
      void supabase.from('business_settings').select('value').eq('key', 'push_enabled').maybeSingle()
        .then(({ data }) => setPushEnabled(data?.value !== 'false'))
      void supabase.from('business_settings').select('value').eq('key', 'push_disabled_categories').maybeSingle()
        .then(({ data }) => setPushDisabled((data?.value || '').split(',').map((s: string) => s.trim()).filter(Boolean)))
    }
  }, [load, isOwner])

  useEffect(() => {
    setForm({
      business_name: settings.business_name || 'OREMITECH',
      tagline: settings.tagline || 'Verified laptops and computer accessories in Kenya',
      currency: 'KES',
      timezone: 'Africa/Nairobi',
      whatsapp_e164: settings.whatsapp_e164 || '',
      store_email: settings.store_email || '',
      store_location: settings.store_location || '',
      ga_measurement_id: settings.ga_measurement_id || '',
      gsc_verification: settings.gsc_verification || '',
      social_x_url: settings.social_x_url || '',
      social_facebook_url: settings.social_facebook_url || '',
    })
  }, [settings])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!isOwner) {
      setMessage('Permission Denied: Business settings can only be altered by the Owner account.')
      return
    }

    if (form.whatsapp_e164.trim() && !isKenyanPhone(form.whatsapp_e164)) {
      setMessage('Enter a valid Kenyan business WhatsApp number, such as +254712345678.')
      return
    }
    if (orderAlertPhone.trim() && !isKenyanPhone(orderAlertPhone)) {
      setMessage('Enter a valid Kenyan order-alert phone number, such as +254712345678.')
      return
    }

    setLoading(true)
    const supabase = getSupabase()
    if (!supabase) {
      setMessage('Could not save settings because the store database is not configured.')
      setLoading(false)
      return
    }
    try {
      const savedForm = {
        ...form,
        whatsapp_e164: form.whatsapp_e164.trim() ? `+${normalizePhone(form.whatsapp_e164)}` : '',
      }
      const updates = Object.entries(savedForm).map(([key, value]) =>
        supabase.from('business_settings').upsert({ key, value: String(value) }, { onConflict: 'key' })
      )
      const results = await Promise.all(updates)
      const failed = results.find((result) => result.error)
      if (failed?.error) throw failed.error
      const savedAlertPhone = orderAlertPhone.trim() ? `+${normalizePhone(orderAlertPhone)}` : ''
      const { error: alertPhoneError } = await supabase.from('business_settings').upsert({ key: 'order_alert_phone', value: savedAlertPhone }, { onConflict: 'key' })
      if (alertPhoneError) throw alertPhoneError
      const savedAdminEmail = adminNotificationEmail.trim() || 'admin@oremitech.co.ke'
      const { error: adminEmailError } = await supabase.from('business_settings').upsert({ key: 'admin_notification_email', value: savedAdminEmail }, { onConflict: 'key' })
      if (adminEmailError) throw adminEmailError
      const { error: blockedError } = await supabase.from('business_settings').upsert({ key: 'blocked_seller_names', value: blockedSellerNames.trim() }, { onConflict: 'key' })
      if (blockedError) throw blockedError
      const { error: pushEnErr } = await supabase.from('business_settings').upsert({ key: 'push_enabled', value: String(pushEnabled) }, { onConflict: 'key' })
      if (pushEnErr) throw pushEnErr
      const { error: pushDisErr } = await supabase.from('business_settings').upsert({ key: 'push_disabled_categories', value: pushDisabled.join(',') }, { onConflict: 'key' })
      if (pushDisErr) throw pushDisErr
      setForm(savedForm)
      setOrderAlertPhone(savedAlertPhone)
      setSettings({ ...settings, ...savedForm })
      setMessage('Business settings saved to PostgreSQL and applied to the storefront.')
      await load()
    } catch (err: any) {
      setMessage(`Settings were not saved: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  const enableThisDevice = async () => {
    if (!user?.id) return
    const support = getPushSupport()
    if (support === 'ios-install-required') {
      setPushDeviceState('On iPhone, install this app first: tap Share → “Add to Home Screen”, then open it from the home screen and enable notifications.')
      return
    }
    if (support === 'unsupported' || support === 'blocked') {
      setPushDeviceState('This browser cannot receive push notifications. Check site permissions or use a supported browser.')
      return
    }
    const perm = await pushPermission()
    if (perm !== 'granted') {
      setPushDeviceState('Notification permission was not granted. Enable it in your browser site settings and try again.')
      return
    }
    const ok = await subscribeUserToPush(user.id)
    setPushDeviceState(ok ? 'This device is now subscribed to push notifications.' : 'Could not subscribe this device. Please try again.')
  }

  const disableThisDevice = async () => {
    if (!user?.id) return
    await unsubscribeThisDevice(user.id)
    setPushDeviceState('This device has been unsubscribed.')
  }

  const exportCatalogueCSV = () => {
    const headers = ['ID', 'Slug', 'Name', 'Brand', 'Category', 'Selling Price (KES)', 'Condition', 'Owned Stock']
    const rows = allProducts.map((p) => [
      p.id,
      p.slug,
      p.name,
      p.brand_name || '',
      p.category_name,
      String(p.selling_price),
      p.laptop_condition,
      String(p.owned_available),
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].map((e) => e.map((val) => `"${val}"`).join(',')).join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `OREMITECH_Products_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (!isOwner) {
    return <AdminLayout title="Business Settings" subtitle="Owner access required"><div className="rounded-xl border border-amber/30 bg-amber/10 p-5 text-sm font-semibold text-amberdeep">Sign in with the active Owner account to change the public business number and storefront settings.</div></AdminLayout>
  }

  return (
    <AdminLayout
      title="Storefront & Business Settings"
      subtitle="Configure enterprise parameters, Kenya contact channels, and Google integrations (Owner Only)"
    >
      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">
            ✕
          </button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Settings Form */}
        <form onSubmit={handleSave} className="space-y-6">
          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              1. Brand Identity & Operating Parameters
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-muted">Official Business Name *</label>
                <input
                  type="text"
                  required
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  className="input mt-1.5 w-full text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-muted">Operating Currency</label>
                <input
                  type="text"
                  disabled
                  value="KES (Kenyan Shillings)"
                  className="input mt-1.5 w-full text-xs font-bold opacity-75"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-muted">Storefront Tagline</label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  className="input mt-1.5 w-full text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-muted">Business Timezone</label>
                <input
                  type="text"
                  disabled
                  value="Africa/Nairobi (EAT, UTC+3)"
                  className="input mt-1.5 w-full text-xs font-bold opacity-75"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-muted">Business Location (City / Area)</label>
                <input
                  type="text"
                  value={form.store_location}
                  onChange={(e) => setForm({ ...form, store_location: e.target.value })}
                  placeholder="e.g. Nairobi, Kenya — delivery across Kenya"
                  className="input mt-1.5 w-full text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">New Order SMS &amp; Admin Email Alerts</h2>
            <p className="mt-2 text-xs text-muted">Private destinations for operational alerts. Use +254… for SMS and an active inbox (e.g. admin@oremitech.co.ke) for admin email alerts — do not use send-only mail.oremitech.co.ke addresses.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-bold text-muted">
                Owner alert phone number
                <input type="tel" value={orderAlertPhone} onChange={(e) => setOrderAlertPhone(e.target.value)} placeholder="+2547…" className="input mt-1.5 w-full text-xs font-bold" />
              </label>
              <label className="block text-xs font-bold text-muted">
                Admin email notification inbox
                <input type="email" value={adminNotificationEmail} onChange={(e) => setAdminNotificationEmail(e.target.value)} placeholder="admin@oremitech.co.ke" className="input mt-1.5 w-full text-xs font-bold" />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">Product Import · Blocked Seller Names</h2>
            <p className="mt-2 text-xs text-muted">
              Seller, store or marketplace names stripped from imported product titles, descriptions and image alt text. One per line or comma-separated. Matching is case-insensitive and whole-word. The store's own name and domain are always stripped automatically.
            </p>
            <textarea
              rows={5}
              value={blockedSellerNames}
              onChange={(e) => setBlockedSellerNames(e.target.value)}
              placeholder={'Quality Electronics\nComputer Store Nairobi\nExample Seller'}
              className="input mt-4 w-full py-2 text-xs"
            />
          </div>

          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              2. Customer Support & WhatsApp Channel
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-muted">Official WhatsApp (E.164 format) *</label>
                <input
                  type="tel"
                  required
                  value={form.whatsapp_e164}
                  onChange={(e) => setForm({ ...form, whatsapp_e164: e.target.value })}
                  placeholder="+254…"
                  className="input mt-1.5 w-full text-xs font-bold text-teal"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-muted">Customer Support Email</label>
                <input
                  type="email"
                  value={form.store_email}
                  onChange={(e) => setForm({ ...form, store_email: e.target.value })}
                  placeholder="support@example.co.ke"
                  className="input mt-1.5 w-full text-xs"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              2b. Social Media Profiles
            </h2>
            <p className="mt-2 text-[11px] text-muted">
              Paste the official OREMITECH profile URLs. Leave a field blank to hide that icon site-wide. WhatsApp uses the number above.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-muted">X (Twitter) profile URL</label>
                <input
                  type="url"
                  value={form.social_x_url}
                  onChange={(e) => setForm({ ...form, social_x_url: e.target.value })}
                  placeholder="https://x.com/oremitech"
                  className="input mt-1.5 w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted">Facebook profile URL</label>
                <input
                  type="url"
                  value={form.social_facebook_url}
                  onChange={(e) => setForm({ ...form, social_facebook_url: e.target.value })}
                  placeholder="https://facebook.com/oremitech"
                  className="input mt-1.5 w-full text-xs"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted">
              3. Google Acquisition (GA4 & Search Console)
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-muted">Google Analytics 4 Measurement ID</label>
                <input
                  type="text"
                  value={form.ga_measurement_id}
                  onChange={(e) => setForm({ ...form, ga_measurement_id: e.target.value })}
                  placeholder="G-XXXXXXXXXX"
                  className="input mt-1.5 w-full text-xs font-mono"
                />
                <span className="mt-1 block text-[10px] text-muted">
                  Leave empty if not ready; no fake tracking IDs are inserted.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-muted">Google Search Console Verification Token</label>
                <input
                  type="text"
                  value={form.gsc_verification}
                  onChange={(e) => setForm({ ...form, gsc_verification: e.target.value })}
                  placeholder="google-site-verification token"
                  className="input mt-1.5 w-full text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="btn btn-emerald !h-11 px-8 text-xs font-bold shadow-md disabled:opacity-50"
            >
              <Save className="h-4 w-4" /> Save Business Configuration
            </button>
          </div>
        </form>

        {/* Database & Export Card */}
        <div className="space-y-6">
          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h3 className="font-display text-sm font-bold text-ink flex items-center gap-2">
              <Database className="h-4 w-4 text-teal" /> Data Portability & Exports
            </h3>
            <p className="mt-1 text-xs text-muted">
              Download clean CSV snapshots of the relational database for offline spreadsheets or Google Sheets integration.
            </p>

            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={exportCatalogueCSV}
                className="btn btn-emerald w-full !h-9 justify-start text-xs font-bold"
              >
                <Download className="h-3.5 w-3.5" /> Export Catalogue CSV
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-6 shadow-xs">
            <h3 className="font-display text-sm font-bold text-ink flex items-center gap-2">
              <Bell className="h-4 w-4 text-teal" /> Push Notifications
            </h3>
            <p className="mt-1 text-xs text-muted">
              Get real push alerts on your phone for new orders, verified payments, complaints, refund requests and critical failures. Payment alerts are sent only after server-side verification.
            </p>

            <label className="mt-4 flex items-center justify-between rounded-lg bg-mist px-3 py-2 text-xs font-bold text-ink">
              <span>Enable push notifications</span>
              <input type="checkbox" checked={pushEnabled} onChange={(e) => setPushEnabled(e.target.checked)} className="h-4 w-4" />
            </label>

            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] font-bold text-muted">Notify me about:</p>
              {PUSH_CATEGORIES.map((c) => (
                <label key={c.key} className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={!pushDisabled.includes(c.key)}
                    onChange={(e) => setPushDisabled((prev) => e.target.checked ? prev.filter((k) => k !== c.key) : [...prev, c.key])}
                    className="h-3.5 w-3.5"
                  />
                  {c.label}
                </label>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <button type="button" onClick={enableThisDevice} className="btn btn-emerald !h-9 flex-1 text-xs font-bold">
                <Bell className="h-3.5 w-3.5" /> Enable on this device
              </button>
              <button type="button" onClick={disableThisDevice} className="btn btn-outline !h-9 text-xs font-bold">
                <BellOff className="h-3.5 w-3.5" /> Disable
              </button>
            </div>
            {pushDeviceState && <p className="mt-2 rounded-lg bg-mist p-2 text-[11px] text-slate-600">{pushDeviceState}</p>}
            <p className="mt-2 text-[10px] text-slate-400">iPhone: requires installing this app to the Home Screen (Share → Add to Home Screen) and iOS 16.4+. Android Chrome/Edge supported directly.</p>
          </div>

          <div className="rounded-xl border border-amber/30 bg-amber/10 p-5 text-xs text-amberdeep">
            <h4 className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" /> Security Safeguards
            </h4>
            <p className="mt-1 text-[11px] leading-relaxed">
              Row Level Security enforces that public storefront visitors cannot read private purchase costs or customer order data. Only authenticated staff with active profiles have administrative access.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}

