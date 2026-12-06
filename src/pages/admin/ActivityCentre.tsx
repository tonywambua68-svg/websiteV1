import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { useAdminNotifications } from '@/hooks/useAdminNotifications'
import {
  Search,
  Package,
  CreditCard,
  MessageSquare,
  RotateCcw,
  Users,
  Box,
  AlertTriangle,
  ChevronRight,
  Bell,
  RefreshCw,
  Check,
} from 'lucide-react'

type ActivityFilter = 'all' | 'order' | 'payment' | 'support' | 'return' | 'customer' | 'product' | 'system'

const CATEGORY_CONFIG: Record<string, { icon: React.ComponentType<{ className?: string }>; bg: string; fg: string; label: string }> = {
  order: { icon: Package, bg: 'bg-emerald-50', fg: 'text-emerald-600', label: 'Order' },
  payment: { icon: CreditCard, bg: 'bg-blue-50', fg: 'text-blue-600', label: 'Payment' },
  support: { icon: MessageSquare, bg: 'bg-purple-50', fg: 'text-purple-600', label: 'Support' },
  return: { icon: RotateCcw, bg: 'bg-amber-50', fg: 'text-amber-600', label: 'Return' },
  customer: { icon: Users, bg: 'bg-indigo-50', fg: 'text-indigo-600', label: 'Customer' },
  product: { icon: Box, bg: 'bg-amber-50', fg: 'text-amber-600', label: 'Inventory' },
  system: { icon: AlertTriangle, bg: 'bg-red-50', fg: 'text-red-600', label: 'System' },
}

const PRIORITY_BADGE: Record<string, { cls: string; label: string }> = {
  low: { cls: 'bg-slate-100 text-slate-600', label: 'Low' },
  normal: { cls: 'bg-blue-50 text-blue-700', label: 'Normal' },
  high: { cls: 'bg-amber-50 text-amber-700', label: 'High' },
  critical: { cls: 'bg-red-50 text-red-700', label: 'Critical' },
}

const FILTER_OPTIONS: { value: ActivityFilter; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'all', label: 'All', icon: Bell },
  { value: 'order', label: 'Orders', icon: Package },
  { value: 'payment', label: 'Payments', icon: CreditCard },
  { value: 'product', label: 'Inventory', icon: Box },
  { value: 'support', label: 'Support', icon: MessageSquare },
  { value: 'return', label: 'Returns', icon: RotateCcw },
  { value: 'customer', label: 'Customers', icon: Users },
  { value: 'system', label: 'System', icon: AlertTriangle },
]

export default function AdminActivityCentre() {
  const { notifications, unreadCount, loading, error, markAsRead, markAllAsRead, refetch } = useAdminNotifications()
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25

  const filteredActivities = useMemo(() => {
    return notifications.filter((a) => {
      const catMatch = filter === 'all' || a.category === filter
      const q = search.trim().toLowerCase()
      const textMatch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        a.actor_name?.toLowerCase().includes(q) ||
        a.reference_code?.toLowerCase().includes(q)
      return catMatch && textMatch
    })
  }, [notifications, filter, search])

  const totalPages = Math.ceil(filteredActivities.length / pageSize) || 1
  const safePage = Math.min(page, totalPages)

  const paginatedActivities = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredActivities.slice(start, start + pageSize)
  }, [filteredActivities, safePage])

  const formatRelativeTime = (iso: string) => {
    const date = new Date(iso)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return formatNairobi(iso)
  }

  return (
    <AdminLayout
      title="Notifications & Activity"
      subtitle="Real-time feed of orders, payments, low stock alerts, and enquiries"
      actions={
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button type="button" onClick={() => void markAllAsRead()} className="btn btn-primary !h-9 px-3 text-xs font-bold">
              <Check className="h-3.5 w-3.5" /> Mark all read ({unreadCount})
            </button>
          )}
          <button type="button" onClick={() => void refetch()} disabled={loading} className="btn btn-outline !h-9 px-3 text-xs font-bold">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">
          Error: {error}
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            placeholder="Search notifications..."
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {FILTER_OPTIONS.map((f) => {
            const Icon = f.icon
            const count = notifications.filter((a) => f.value === 'all' || a.category === f.value).length
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => { setFilter(f.value); setPage(1) }}
                className={`shrink-0 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === f.value
                    ? 'border-primary bg-primary text-white'
                    : 'border-line bg-white text-muted hover:border-primary hover:text-primary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{f.label}</span>
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${filter === f.value ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Activity Feed */}
      <div className="rounded-xl border border-line bg-white overflow-hidden shadow-xs">
        {loading && notifications.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">Loading notifications…</div>
        ) : filteredActivities.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-ink">No notifications found</p>
            <p className="text-xs text-muted">Try adjusting your filters or search</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-line">
              {paginatedActivities.map((a) => {
                const catConfig = CATEGORY_CONFIG[a.category] || CATEGORY_CONFIG.system
                const Icon = catConfig.icon
                const badge = PRIORITY_BADGE[a.priority] || PRIORITY_BADGE.normal
                const timeAgo = formatRelativeTime(a.created_at)
                const isUnread = !a.read_at

                return (
                  <Link
                    key={a.id}
                    to={a.href || '#'}
                    onClick={(e) => {
                      if (!a.href) e.preventDefault()
                      if (isUnread) void markAsRead(a.id)
                    }}
                    className={`flex items-start gap-3.5 p-4 hover:bg-slate-50 transition-colors ${isUnread ? 'bg-blue-50/40' : ''}`}
                  >
                    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${catConfig.bg} ${catConfig.fg}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`text-sm ${isUnread ? 'font-extrabold text-ink' : 'font-semibold text-slate-600'}`}>
                            {a.title}
                          </p>
                          <p className="mt-0.5 text-xs text-muted line-clamp-2">{a.body}</p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="text-[10px] text-slate-400">{timeAgo}</span>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        <span className={`rounded px-1.5 py-0.5 font-bold ${catConfig.bg} ${catConfig.fg}`}>
                          {catConfig.label}
                        </span>
                        {a.actor_name && <span className="font-semibold text-ink">{a.actor_name}</span>}
                        {a.reference_code && <span className="font-mono text-slate-500">{a.reference_code}</span>}
                        {a.meta && typeof a.meta === 'object' && 'total' in a.meta && typeof a.meta.total === 'number' && (
                          <span className="font-bold text-emerald-600">{formatKES(a.meta.total)}</span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="shrink-0 h-5 w-5 text-slate-400 self-center" />
                  </Link>
                )
              })}
            </div>

            {totalPages > 1 && (
              <div className="border-t border-line px-4 py-3 flex items-center justify-between">
                <span className="text-xs text-muted">
                  Showing {(safePage - 1) * pageSize + 1} to {Math.min(safePage * pageSize, filteredActivities.length)} of {filteredActivities.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-primary disabled:opacity-50"
                  >
                    <ChevronRight className="h-3.5 w-3.5 rotate-180" />
                  </button>
                  <span className="px-2 text-xs font-bold text-ink">{safePage}</span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                    className="inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-primary disabled:opacity-50"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  )
}
