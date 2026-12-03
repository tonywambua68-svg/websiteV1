import { useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { Save, Bell, Mail, Volume2, VolumeX, Sun, Moon, Clock, AlertTriangle } from 'lucide-react'

interface Preferences {
  user_id: string
  email_new_order: boolean
  email_payment_alerts: boolean
  email_complaints: boolean
  email_returns_refunds: boolean
  email_inquiries: boolean
  email_product_alerts: boolean
  email_system_alerts: boolean
  inapp_new_order: boolean
  inapp_payment_alerts: boolean
  inapp_complaints: boolean
  inapp_returns_refunds: boolean
  inapp_inquiries: boolean
  inapp_product_alerts: boolean
  inapp_system_alerts: boolean
  sound_enabled: boolean
  daily_summary_enabled: boolean
  daily_summary_time: string
}

const PREFERENCE_GROUPS = [
  {
    title: 'Email Notifications',
    description: 'Receive emails for important business events',
    icon: Mail,
    items: [
      { key: 'email_new_order', label: 'New Orders', description: 'When a customer places a new order', priority: 'High' },
      { key: 'email_payment_alerts', label: 'Payment Alerts', description: 'Payment verified, failed, or pending verification', priority: 'Critical' },
      { key: 'email_complaints', label: 'Customer Complaints', description: 'New support tickets and complaints', priority: 'High' },
      { key: 'email_returns_refunds', label: 'Returns & Refunds', description: 'New return requests and refund authorisations', priority: 'High' },
      { key: 'email_inquiries', label: 'Customer Inquiries', description: 'Business/bulk enquiries and contact form submissions', priority: 'Normal' },
      { key: 'email_product_alerts', label: 'Product Alerts', description: 'Low stock, out of stock, and product reports', priority: 'Normal' },
      { key: 'email_system_alerts', label: 'System Alerts', description: 'Email delivery failures and critical errors', priority: 'Critical' },
    ],
  },
  {
    title: 'In-App Notifications',
    description: 'Real-time notifications in the admin dashboard (critical events always enabled)',
    icon: Bell,
    items: [
      { key: 'inapp_new_order', label: 'New Orders', description: 'When a customer places a new order', priority: 'High' },
      { key: 'inapp_payment_alerts', label: 'Payment Alerts', description: 'Payment verified, failed, or pending verification', priority: 'Critical' },
      { key: 'inapp_complaints', label: 'Customer Complaints', description: 'New support tickets and complaints', priority: 'High' },
      { key: 'inapp_returns_refunds', label: 'Returns & Refunds', description: 'New return requests and refund authorisations', priority: 'High' },
      { key: 'inapp_inquiries', label: 'Customer Inquiries', description: 'Business/bulk enquiries and contact form submissions', priority: 'Normal' },
      { key: 'inapp_product_alerts', label: 'Product Alerts', description: 'Low stock, out of stock, and product reports', priority: 'Normal' },
      { key: 'inapp_system_alerts', label: 'System Alerts', description: 'Email delivery failures and critical errors', priority: 'Critical' },
    ],
  },
  {
    title: 'Sound & Summary',
    description: 'Audio notifications and daily digest',
    icon: Volume2,
    items: [
      { key: 'sound_enabled', label: 'Notification Sound', description: 'Play a subtle sound for new notifications', priority: 'Optional', isBoolean: true },
      { key: 'daily_summary_enabled', label: 'Daily Summary Email', description: 'Receive a daily digest of routine activities at a set time', priority: 'Optional', isBoolean: true },
      { key: 'daily_summary_time', label: 'Summary Delivery Time', description: 'Time of day to receive the daily summary (EAT)', priority: 'Optional', isTime: true },
    ],
  },
]

const PRIORITY_COLORS: Record<string, string> = {
  Critical: 'bg-red-500',
  High: 'bg-amber-500',
  Normal: 'bg-blue-500',
  Optional: 'bg-slate-500',
}

export default function AdminNotificationPreferences() {
  const { user } = useAuthStore()
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const loadPrefs = async () => {
    const supabase = getSupabase()
    if (!supabase) return
    try {
      const { data, error } = await supabase
        .from('admin_notification_preferences')
        .select('*')
        .eq('user_id', user?.id)
        .maybeSingle()
      if (error) throw error
      if (data) {
        setPrefs(data as Preferences)
      } else {
        // Create default preferences
        const defaults: Preferences = {
          user_id: user!.id,
          email_new_order: true,
          email_payment_alerts: true,
          email_complaints: true,
          email_returns_refunds: true,
          email_inquiries: true,
          email_product_alerts: false,
          email_system_alerts: true,
          inapp_new_order: true,
          inapp_payment_alerts: true,
          inapp_complaints: true,
          inapp_returns_refunds: true,
          inapp_inquiries: true,
          inapp_product_alerts: true,
          inapp_system_alerts: true,
          sound_enabled: false,
          daily_summary_enabled: false,
          daily_summary_time: '08:00+03',
        }
        setPrefs(defaults)
        await supabase.from('admin_notification_preferences').insert(defaults)
      }
    } catch (err: any) {
      setMessage(`Error loading preferences: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) void loadPrefs()
  }, [user])

  const handleChange = (key: keyof Preferences, value: boolean | string) => {
    if (!prefs) return
    setPrefs({ ...prefs, [key]: value })
  }

  const handleSave = async () => {
    if (!prefs || !user) return
    setSaving(true)
    setMessage(null)
    const supabase = getSupabase()
    if (!supabase) {
      setMessage('Database not configured')
      setSaving(false)
      return
    }
    try {
      const { error } = await supabase
        .from('admin_notification_preferences')
        .upsert({ ...prefs, updated_at: new Date().toISOString() })
      if (error) throw error
      setMessage('Preferences saved successfully')
    } catch (err: any) {
      setMessage(`Error saving: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <AdminLayout title="Notification Preferences" subtitle="Configure how you receive admin alerts">
        <div className="flex items-center justify-center h-64 text-slate-400">Loading…</div>
      </AdminLayout>
    )
  }

  if (!prefs) {
    return (
      <AdminLayout title="Notification Preferences" subtitle="Configure how you receive admin alerts">
        <div className="text-center text-slate-400">Unable to load preferences</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout
      title="Notification Preferences"
      subtitle="Configure how you receive admin alerts for important business events"
      actions={
        <button type="button" onClick={handleSave} disabled={saving} className="btn btn-emerald !h-9 px-4 text-xs font-bold">
          <Save className="h-3.5 w-3.5 mr-1.5" /> Save Preferences
        </button>
      }
    >
      {message && (
        <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm font-bold text-emerald-400">
          {message}
        </div>
      )}

      <div className="space-y-6">
        {PREFERENCE_GROUPS.map((group) => (
          <section key={group.title} className="rounded-xl border border-line bg-card p-5">
            <div className="mb-5 flex items-center gap-3">
              <group.icon className="h-5 w-5 text-primary" />
              <div>
                <h2 className="font-display text-base font-bold text-ink">{group.title}</h2>
                <p className="text-xs text-muted">{group.description}</p>
              </div>
            </div>

            <div className="space-y-3">
              {group.items.map((item) => {
                const isBoolean = 'isBoolean' in item && item.isBoolean
                const isTime = 'isTime' in item && item.isTime
                const value = prefs[item.key as keyof Preferences] as boolean | string
                const priorityColor = PRIORITY_COLORS[item.priority] || 'bg-slate-500'

                return (
                  <div key={item.key} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 rounded-lg border border-line bg-white/50">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="shrink-0 w-2 h-2 rounded-full mt-1.5" style={{ backgroundColor: priorityColor.replace('bg-', '').replace('500', '') }} />
                      <div className="min-w-0">
                        <p className="font-bold text-ink truncate">{item.label}</p>
                        <p className="text-xs text-muted truncate">{item.description}</p>
                      </div>
                      <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${priorityColor}/10 text-white`}>
                        {item.priority}
                      </span>
                    </div>

                    {isBoolean && (
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={value as boolean}
                          onChange={(e) => handleChange(item.key as keyof Preferences, e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    )}

                    {isTime && (
                      <input
                        type="time"
                        value={(value as string).slice(0, 5)}
                        onChange={(e) => handleChange(item.key as keyof Preferences, e.target.value + ':00+03')}
                        className="input !h-9 w-32 text-sm"
                      />
                    )}

                    {!isBoolean && !isTime && (
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={value as boolean}
                          onChange={(e) => handleChange(item.key as keyof Preferences, e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))}

        {/* Security Notice */}
        <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-sm font-bold text-amber-600">Important Security Notes</h3>
              <ul className="mt-2 space-y-1 text-xs text-amber-700">
                <li>• Critical in-app notifications (payment failures, system errors) cannot be disabled</li>
                <li>• Admin email recipients are configured server-side only — never from customer input</li>
                <li>• Daily summary only includes routine activities; urgent alerts are sent immediately</li>
                <li>• Email preferences require the Resend integration to be configured on the server</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </AdminLayout>
  )
}