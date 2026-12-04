import { useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import {
  Users, ShoppingCart, DollarSign, Clock, AlertTriangle, BarChart3, Activity, Mail, RotateCcw, TrendingUp
} from 'lucide-react'

interface CustomerMetrics {
  total_customers: number
  total_orders: number
  total_revenue: number
  avg_order_value: number
  customers_with_orders: number
  conversion_rate: number
  abandoned_carts: number
  abandoned_value: number
  pending_cancellations: number
  total_activities: number
}

interface ActivityBreakdown {
  event_type: string
  count: number
}

interface TopCustomer {
  full_name: string
  email: string | null
  phone: string | null
  order_count: number
  total_spent: number
}

interface RecentActivity {
  id: string
  event_type: string
  customer_id: string | null
  customers?: { full_name: string | null; email: string | null } | null
  created_at: string
}

export default function AdminCustomerInsights() {
  const [metrics, setMetrics] = useState<CustomerMetrics | null>(null)
  const [activityBreakdown, setActivityBreakdown] = useState<ActivityBreakdown[]>([])
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([])
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = async () => {
    const supabase = getSupabase()
    if (!supabase) { setError('Database not configured'); setLoading(false); return }
    setLoading(true)
    try {
      const [custRes, orderRes, cartRes, cancRes, actRes, topRes, recentRes] = await Promise.all([
        supabase.from('customers').select('id', { count: 'exact', head: true }),
        supabase.from('orders').select('id, total, status', { count: 'exact', head: true }),
        supabase.from('abandoned_carts').select('id, subtotal, status', { count: 'exact', head: true }),
        supabase.from('order_cancellations').select('id, status', { count: 'exact', head: true }),
        supabase.from('customer_activities').select('id, event_type, customer_id, created_at, customers(full_name, email)').order('created_at', { ascending: false }).limit(50),
        supabase
          .from('orders')
          .select('customer_id, id, total, status, customers(full_name, email, phone)')
          .order('created_at', { ascending: false })
          .limit(500),
        supabase.from('customer_activities').select('event_type', { count: 'exact', head: true }),
      ])

      const totalCustomers = custRes.count ?? 0
      const totalOrders = orderRes.count ?? 0
      const abandonedCount = cartRes.count ?? 0
      const pendingCancellations = cancRes.count ?? 0
      const totalActivities = actRes.count ?? 0

      const ordersData = (orderRes.data || []) as Array<{ id: string; customer_id: string | null; total: number; status: string; customers?: { full_name: string | null; email: string | null; phone: string | null } | null }>
      const totalRevenue = ordersData.reduce((s, o) => s + Number(o.total || 0), 0)
      const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0
      const customersWithOrders = new Set(ordersData.map((o) => o.customer_id).filter(Boolean)).size
      const conversionRate = totalCustomers > 0 ? (customersWithOrders / totalCustomers) * 100 : 0

      const cartData = (cartRes.data || []) as Array<{ id: string; subtotal: number; status: string }>
      const abandonedValue = cartData.reduce((s, c) => s + Number(c.subtotal || 0), 0)

      // Activity breakdown
      const actData = (actRes.data || []) as Array<{ event_type: string }>
      const breakdownMap = new Map<string, number>()
      for (const a of actData) {
        breakdownMap.set(a.event_type, (breakdownMap.get(a.event_type) || 0) + 1)
      }
      const breakdown = Array.from(breakdownMap.entries())
        .map(([event_type, count]) => ({ event_type, count }))
        .sort((a, b) => b.count - a.count)

      // Top customers
      const custMap = new Map<string, { full_name: string; email: string | null; phone: string | null; order_count: number; total_spent: number }>()
      for (const o of ordersData) {
        if (!o.customer_id) continue
        const key = o.customer_id
        const existing = custMap.get(key)
        if (existing) {
          existing.order_count += 1
          existing.total_spent += Number(o.total || 0)
        } else {
          custMap.set(key, {
            full_name: o.customers?.full_name || 'Guest',
            email: o.customers?.email || null,
            phone: o.customers?.phone || null,
            order_count: 1,
            total_spent: Number(o.total || 0),
          })
        }
      }
      const top = Array.from(custMap.values()).sort((a, b) => b.total_spent - a.total_spent).slice(0, 10)

      setMetrics({
        total_customers: totalCustomers,
        total_orders: totalOrders,
        total_revenue: totalRevenue,
        avg_order_value: avgOrderValue,
        customers_with_orders: customersWithOrders,
        conversion_rate: conversionRate,
        abandoned_carts: abandonedCount,
        abandoned_value: abandonedValue,
        pending_cancellations: pendingCancellations,
        total_activities: totalActivities,
      })
      setActivityBreakdown(breakdown)
      setTopCustomers(top)
      setRecentActivities((recentRes.data || []) as RecentActivity[])
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadData() }, [])

  const statCard = (title: string, value: string, sub: string, Icon: React.ComponentType<{ className?: string }>, color: string) => (
    <div className="rounded-xl border border-line bg-card p-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{title}</p>
          <p className="font-display text-xl font-bold text-ink">{value}</p>
          <p className="text-[10px] text-muted">{sub}</p>
        </div>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${color}`}>
          <Icon className="h-4 w-4 text-white" />
        </div>
      </div>
    </div>
  )

  if (loading) {
    return (
      <AdminLayout title="Customer Intelligence" subtitle="Customer behaviour, revenue and abandonment analytics">
        <div className="p-8 text-center text-muted">Loading intelligence…</div>
      </AdminLayout>
    )
  }

  if (!metrics) {
    return (
      <AdminLayout title="Customer Intelligence" subtitle={error || 'Unable to load data.'}>
        <div className="p-8 text-center text-muted">{error}</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout title="Customer Intelligence" subtitle="360° view of customer behaviour, revenue and funnel health">
      {/* Metrics grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCard('Total Customers', metrics.total_customers.toLocaleString(), 'registered customer profiles', Users, 'bg-blue-500/10 text-blue-600')}
        {statCard('Total Orders', metrics.total_orders.toLocaleString(), 'placed across all channels', ShoppingCart, 'bg-emerald-500/10 text-emerald-600')}
        {statCard('Total Revenue', formatKES(metrics.total_revenue), 'from confirmed orders', DollarSign, 'bg-indigo-500/10 text-indigo-600')}
        {statCard('Avg Order Value', formatKES(metrics.avg_order_value), 'revenue ÷ orders', TrendingUp, 'bg-teal-500/10 text-teal-600')}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCard('Conversion Rate', `${metrics.conversion_rate.toFixed(1)}%`, 'customers with orders ÷ total customers', Activity, 'bg-purple-500/10 text-purple-600')}
        {statCard('Abandoned Carts', metrics.abandoned_carts.toLocaleString(), 'idle 24+ hours with items', Clock, 'bg-amber-500/10 text-amber-600')}
        {statCard('Abandoned Value', formatKES(metrics.abandoned_value), 'potential recovery revenue', AlertTriangle, 'bg-orange-500/10 text-orange-600')}
        {statCard('Pending Cancellations', metrics.pending_cancellations.toLocaleString(), 'awaiting staff review', Mail, 'bg-rose-500/10 text-rose-600')}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Activity breakdown */}
        <div className="lg:col-span-2 rounded-xl border border-line bg-card p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-bold text-ink">Customer Activity Breakdown</h2>
            <p className="text-[10px] text-muted">Total: {metrics.total_activities.toLocaleString()} events</p>
          </div>
          <div className="space-y-2">
            {activityBreakdown.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">No activity recorded yet.</p>
            ) : activityBreakdown.map((a) => (
              <div key={a.event_type} className="flex items-center justify-between">
                <span className="text-xs text-muted">{a.event_type.replace(/_/g, ' ')}</span>
                <div className="flex items-center gap-2">
                  <span className="w-20 bg-blue-50 rounded-full h-2">
                    <span className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(100, (a.count / Math.max(1, activityBreakdown[0]?.count || 1)) * 100)}%` }} />
                  </span>
                  <span className="text-[10px] font-bold text-ink">{a.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top customers */}
        <div className="rounded-xl border border-line bg-card p-4">
          <div className="mb-4">
            <h2 className="font-display text-sm font-bold text-ink">Top Customers by Spend</h2>
            <p className="text-[10px] text-muted">Linked orders only</p>
          </div>
          <div className="space-y-2">
            {topCustomers.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">No customer orders yet.</p>
            ) : topCustomers.map((c) => (
              <div key={c.email || c.full_name} className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-ink truncate max-w-[120px]">{c.full_name}</div>
                  <div className="text-[10px] text-muted truncate max-w-xs">{c.email || c.phone || '—'}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold text-ink">{formatKES(c.total_spent)}</div>
                  <div className="text-[10px] text-muted">{c.order_count} order{c.order_count !== 1 ? 's' : ''}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent activity feed */}
      <div className="mt-6 rounded-xl border border-line bg-card overflow-hidden">
        <div className="border-b border-line bg-mist p-3 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-ink">Recent Customer Activity</h2>
          <ButtonLink to="/admin/activity-centre">View full feed →</ButtonLink>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5">Event</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recentActivities.length === 0 ? (
                <tr><td colSpan={3} className="px-4 py-6 text-center text-muted">No recent activity.</td></tr>
              ) : recentActivities.map((a) => (
                <tr key={a.id} className="hover:bg-mist/40">
                  <td className="px-4 py-3">
                    <span className="text-xs font-bold text-ink capitalize">{a.event_type.replace(/_/g, ' ')}</span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="text-xs font-bold text-ink">{a.customers?.full_name || 'Guest'}</div>
                    <div className="text-[10px] text-muted">{a.customers?.email || '—'}</div>
                  </td>
                  <td className="px-3 py-3 text-muted">{formatNairobi(a.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  )
}

function ButtonLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <a href={to} className="text-[10px] font-bold text-primary hover:text-primary underline underline-offset-2">
      {children}
    </a>
  )
}
