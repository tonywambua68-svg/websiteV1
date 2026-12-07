import { FormEvent, useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useSettingsStore } from '@/store/settingsStore'
import {
  Save,
  Plus,
  Trash2,
  Edit,
  X,
  Zap,
  Truck,
  Building2,
  Package,
  Phone,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  CheckCircle,
} from 'lucide-react'

interface MenuLink {
  label: string
  icon: string
  link: string
  order: number
  show: boolean
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Zap,
  Truck,
  Building2,
  Package,
  Phone,
}

const DEFAULT_LINKS: MenuLink[] = [
  { label: 'Flash Sale', icon: 'Zap', link: '/shop?offers=1', order: 1, show: true },
  { label: 'Latest Arrivals', icon: 'Truck', link: '/shop?sort=newest', order: 2, show: true },
  { label: 'Business & Bulk', icon: 'Building2', link: '/business-sales', order: 3, show: true },
  { label: 'Placing Orders', icon: 'Package', link: '/bulk-orders', order: 4, show: true },
  { label: 'Contact Us', icon: 'Phone', link: '/contact', order: 5, show: true },
]

export default function AdminMenuLinks() {
  const { settings, setSettings } = useSettingsStore()
  const [links, setLinks] = useState<MenuLink[]>(DEFAULT_LINKS)
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [form, setForm] = useState<MenuLink>(DEFAULT_LINKS[0])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    const raw = settings.menu_links || ''
    try {
      const parsed = JSON.parse(raw) as MenuLink[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        setLinks([...parsed].sort((a, b) => a.order - b.order))
      }
    } catch {
      // keep defaults
    }
  }, [settings.menu_links])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const next = [...links]
      if (editingIdx !== null) {
        next[editingIdx] = { ...form }
      } else {
        next.push({ ...form, order: next.length + 1 })
      }
      next.sort((a, b) => a.order - b.order)
      setLinks(next)

      const supabase = getSupabase()
      if (!supabase) throw new Error('Database not configured')
      const { error } = await supabase
        .from('business_settings')
        .upsert({ key: 'menu_links', value: JSON.stringify(next), updated_at: new Date().toISOString() })
      if (error) throw error

      setSettings({ ...settings, menu_links: JSON.stringify(next) })
      setEditingIdx(null)
      setForm(DEFAULT_LINKS[0])
      setMessage('Menu links saved.')
    } catch (err: any) {
      setMessage(`Could not save: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  const toggleShow = (idx: number) => {
    const next = [...links]
    next[idx].show = !next[idx].show
    setLinks(next)
    void persist(next)
  }

  const moveUp = (idx: number) => {
    if (idx === 0) return
    const next = [...links]
    ;[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]
    next.forEach((l, i) => { l.order = i + 1 })
    setLinks(next)
    void persist(next)
  }

  const moveDown = (idx: number) => {
    if (idx === links.length - 1) return
    const next = [...links]
    ;[next[idx + 1], next[idx]] = [next[idx], next[idx + 1]]
    next.forEach((l, i) => { l.order = i + 1 })
    setLinks(next)
    void persist(next)
  }

  const remove = (idx: number) => {
    const next = links.filter((_, i) => i !== idx)
    next.forEach((l, i) => { l.order = i + 1 })
    setLinks(next)
    void persist(next)
  }

  const persist = async (items: MenuLink[]) => {
    const supabase = getSupabase()
    if (!supabase) return
    const { error } = await supabase
      .from('business_settings')
      .upsert({ key: 'menu_links', value: JSON.stringify(items), updated_at: new Date().toISOString() })
    if (error) {
      setMessage(`Could not save: ${error.message}`)
      return
    }
    setSettings({ ...settings, menu_links: JSON.stringify(items) })
  }

  const startEdit = (idx: number) => {
    setEditingIdx(idx)
    setForm({ ...links[idx] })
  }

  const cancelEdit = () => {
    setEditingIdx(null)
    setForm(DEFAULT_LINKS[0])
  }

  return (
    <AdminLayout title="Menu Links" subtitle="Manage the header promo and service links shown on the storefront.">
      {message && (
        <div className="rounded-lg border border-green/30 bg-green/10 p-3 flex items-start gap-2 text-xs font-bold text-green">
          <CheckCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <div className="rounded-xl border border-line bg-white p-4 sm:p-6 shadow-sm">
        {/* Add / Edit form */}
        <form onSubmit={save} className="space-y-3 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="col-span-full sm:col-span-2">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-muted mb-1">Label</label>
              <input
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="w-full rounded-lg border border-line bg-mist px-3 py-2 text-sm focus:border-primary focus:outline-none"
                placeholder="e.g. Flash Sale"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-muted mb-1">Icon</label>
              <select
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
                className="w-full rounded-lg border border-line bg-mist px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                <option value="Zap">⚡ Zap</option>
                <option value="Truck">🚚 Truck</option>
                <option value="Building2">🏢 Building</option>
                <option value="Package">📦 Package</option>
                <option value="Phone">📞 Phone</option>
              </select>
            </div>
            <div className="col-span-full">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-muted mb-1">Link</label>
              <input
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                className="w-full rounded-lg border border-line bg-mist px-3 py-2 text-sm focus:border-primary focus:outline-none"
                placeholder="/shop?offers=1"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editingIdx !== null ? (
              <>
                <button type="submit" disabled={busy} className="btn btn-primary !h-10 text-xs font-bold disabled:opacity-50">
                  {busy ? 'Saving…' : <><Save className="h-3 w-3 mr-1" />Update link</>}
                </button>
                <button type="button" onClick={cancelEdit} className="btn btn-outline !h-10 text-xs font-bold disabled:opacity-50">
                  <X className="h-3 w-3 mr-1" />Cancel
                </button>
              </>
            ) : (
              <button type="submit" disabled={busy} className="btn btn-primary !h-10 text-xs font-bold disabled:opacity-50">
                {busy ? 'Saving…' : <><Plus className="h-3 w-3 mr-1" />Add link</>}
              </button>
            )}
          </div>
        </form>

        {/* Links list */}
        <div className="rounded-lg border border-line bg-mist/50">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-white/50">
                <th className="px-4 py-3 text-[10px] font-extrabold uppercase text-muted">Order</th>
                <th className="px-4 py-3 text-[10px] font-extrabold uppercase text-muted">Label</th>
                <th className="px-4 py-3 text-[10px] font-extrabold uppercase text-muted">Icon</th>
                <th className="px-4 py-3 text-[10px] font-extrabold uppercase text-muted">Link</th>
                <th className="px-4 py-3 text-[10px] font-extrabold uppercase text-muted">Show</th>
                <th className="px-4 py-3 text-[10px] font-extrabold uppercase text-muted text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {links.map((link, idx) => {
                const Icon = ICON_MAP[link.icon] || Zap
                return (
                  <tr key={link.link} className="border-b border-white/50 hover:bg-white/30">
                    <td className="px-4 py-3 font-mono text-xs text-ink">
                      {link.order}
                    </td>
                    <td className="px-4 py-3 text-ink font-semibold truncate max-w-[120px]">
                      {link.label}
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1 text-cyan">
                        <Icon className="h-3.5 w-3.5" /> {link.icon}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px] text-muted truncate max-w-[140px]">
                      {link.link}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleShow(idx)}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold transition-colors ${
                          link.show
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {link.show ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {link.show ? 'Show' : 'Hide'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveUp(idx)}
                          disabled={idx === 0}
                          className="p-1.5 rounded hover:bg-white/50 text-muted"
                          title="Move up"
                        >
                          <ChevronUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveDown(idx)}
                          disabled={idx === links.length - 1}
                          className="p-1.5 rounded hover:bg-white/50 text-muted"
                          title="Move down"
                        >
                          <ChevronDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(idx)}
                          className="p-1.5 rounded hover:bg-blue-50 text-primary"
                          title="Edit"
                        >
                          <Edit className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(idx)}
                          className="p-1.5 rounded hover:bg-error/10 text-error"
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {links.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted">
                    No menu links yet. Add one above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-[10px] text-muted">
          Links with <span className="font-semibold">Show = off</span> are hidden on the storefront header. Reorder with the up/down arrows — the order number sets the left-to-right position. "Tech Deals" remains pinned at the far right of the bar.
        </p>
      </div>
    </AdminLayout>
  )
}
