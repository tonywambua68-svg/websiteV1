import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import {
  Search,
  Filter,
  Package,
  CreditCard,
  MessageSquare,
  RotateCcw,
  Users,
  Box,
  AlertTriangle,
  ChevronRight,
  Bell,
  Clock,
  CheckCircle2,
  Truck,
  ShieldCheck,
  XCircle,
} from 'lucide-react'

type ActivityFilter = 'all' | 'orders' | 'payments' | 'support' | 'returns' | 'customers' | 'system'

interface ActivityItem {
  id: string
  category: string
  priority: string
  title: string
  body: string
  href: string | null
  reference_type: string | null
  reference_id: string | null
  reference_code: string | null
  actor_name: string | null
  actor_email: string | null
  actor_phone: string | null
  meta: Record<string, unknown>
  read_at: string | null
  archived_at: string | null
  created_at: string
}

const CATEGORY_CONFIG: Record<string, { icon: React.ComponentType<{ className?: string }>; color: string; label: string }> = {
  order: { icon: Package, color: 'bg-blue-500', label: 'Order' },
  payment: { icon: CreditCard, color: 'bg-emerald-500', label: 'Payment' },
  support: { icon: MessageSquare, color: 'bg-purple-500', label: 'Support' },
  return: { icon: RotateCcw, color: 'bg-amber-500', label: 'Return' },
  customer: { icon: Users, color: 'bg-indigo-500', label: 'Customer' },
  product: { icon: Box, color: 'bg-teal-500', label: 'Product' },
  system: { icon: AlertTriangle, color: 'bg-red-500', label: 'System' },
}

const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-slate-500',
  normal: 'bg-blue-500',
  high: 'bg-amber-500',
  critical: 'bg-red-500',
}

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  critical: 'Critical',
}

const FILTER_OPTIONS: { value: ActivityFilter; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'all', label: 'All', icon: Bell },
  { value: 'orders', label: 'Orders', icon: Package },
  { value: 'payments', label: 'Payments', icon: CreditCard },
  { value: 'support', label: 'Support', icon: MessageSquare },
  { value: 'returns', label: 'Returns', icon: RotateCcw },
  { value: 'customers', label: 'Customers', icon: Users },
  { value: 'system', label: 'System', icon: AlertTriangle },
]

export default function AdminActivityCentre() {
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25

  const loadActivities = async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setError('Database not configured')
      setLoading(false)
      return
    }
    try {
      const { data, error: err } = await supabase
        .from('admin_notifications')
        .select('*')
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .limit(500)
      if (err) throw err
      setActivities((data ?? []) as ActivityItem[])
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadActivities()
  }, [])

  const filteredActivities = useMemo(() => {
    return activities.filter((a) => {
      const catMatch = filter === 'all' || a.category === filter
      const q = search.trim().toLowerCase()
      const textMatch = !q || a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q) || a.actor_name?.toLowerCase().includes(q) || a.reference_code?.toLowerCase().includes(q)
      return catMatch && textMatch
    })
  }, [activities, filter, search])

  const totalPages = Math.ceil(filteredActivities.length / pageSize) || 1
  if (page > totalPages) setPage(totalPages)

  const paginatedActivities = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredActivities.slice(start, start + pageSize)
  }, [filteredActivities, page])

  const getCategoryLabel = (cat: string) => CATEGORY_CONFIG[cat]?.label || cat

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
      title="Activity Centre"
      subtitle="Centralised feed of all important business events"
      actions={
        <div className="flex items-center gap-2">
          <button type="button" onClick={loadActivities} disabled={loading} className="btn btn-outline !h-9 px-3 text-xs font-bold">
            <Clock className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm font-bold text-red-400">
          Error: {error}
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activity..."
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {FILTER_OPTIONS.map((f) => {
            const Icon = f.icon
            const count = activities.filter((a) => f.value === 'all' || a.category === f.value).length
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => { setFilter(f.value); setPage(1); }}
                className={`shrink-0 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                  filter === f.value
                    ? 'border-primary bg-blue-50 text-primary'
                    : 'border-line text-muted hover:border-primary hover:text-primary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{f.label}</span>
                <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-600">{count}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Activity Feed */}
      <div className="rounded-xl border border-line bg-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted">Loading activity feed…</div>
        ) : filteredActivities.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-line" />
            <p className="mt-3 text-sm font-bold text-ink">No activity found</p>
            <p className="text-xs text-muted">Try adjusting your filters or search</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-line">
              {paginatedActivities.map((a) => {
                const catConfig = CATEGORY_CONFIG[a.category] || { icon: Bell, color: 'bg-slate-500', label: a.category }
                const Icon = catConfig.icon
                const priorityColor = PRIORITY_COLORS[a.priority]
                const timeAgo = formatRelativeTime(a.created_at)
                const isUnread = !a.read_at

                return (
                  <Link
                    key={a.id}
                    to={a.href || '#'}
                    onClick={(e) => {
                      if (!a.href) e.preventDefault()
                    }}
                    className={`flex items-start gap-4 p-4 hover:bg-mist/50 transition-colors ${isUnread ? 'bg-blue-500/5' : ''}`}
                  >
                    <div className={`flex shrink-0 items-center justify-center rounded-lg ${catConfig.color} p-2`}>
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`font-bold text-sm ${isUnread ? 'text-ink' : 'text-muted'}`}>{a.title}</p>
                          <p className="mt-0.5 text-[12px] text-muted line-clamp-2">{a.body}</p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${priorityColor}/10 text-white`}>
                            {PRIORITY_LABELS[a.priority]}
                          </span>
                          <span className="text-[10px] text-slate-500">{timeAgo}</span>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        <span className={`flex items-center gap-1 rounded px-1.5 py-0.5 ${catConfig.color}/10 text-white`}>
                          {catConfig.label}
                        </span>
                        {a.actor_name && <span className="font-medium">{a.actor_name}</span>}
                        {a.reference_code && <span className="font-mono text-slate-400">{a.reference_code}</span>}
                        {a.meta && typeof a.meta === 'object' && 'total' in a.meta && typeof a.meta.total === 'number' && (
                          <span className="font-semibold text-emerald-600">{formatKES(a.meta.total)}</span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="shrink-0 h-5 w-5 text-slate-400" />
                  </Link>
                )
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="border-t border-line px-4 py-3 flex items-center justify-between">
                <span className="text-xs text-muted">
                  Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, filteredActivities.length)} of {filteredActivities.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-teal disabled:opacity-50"
                  >
                    <ChevronRight className="h-3.5 w-3.5 rotate-180" />
                  </button>
                  <span className="px-2 text-xs font-bold text-ink">{page}</span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-teal disabled:opacity-50"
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