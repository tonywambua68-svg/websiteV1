import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatKES, formatNairobi } from '@/lib/commerce'
import {
  Package,
  Boxes,
  Compass,
  ShoppingCart,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Plus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Truck,
  Clock,
  CreditCard,
  Users,
  User,
  RefreshCw,
  Download,
  UploadCloud,
  Sparkles,
  BookOpen,
  MessageSquare,
  Mail,
  Flag,
  RotateCcw,
  Building2,
  Inbox,
} from 'lucide-react'
import { downloadCsv } from '@/lib/csv'

type OrderRow = {
  id: string
  order_number: string
  guest_name: string
  guest_phone: string
  total: number
  status: string
  created_at: string
  user_id: string | null
}

type DateRange = 'today' | '7d' | '30d' | 'month' | 'custom'

type Series = {
  labels: string[]
  revenue: number[]
  profit: number[]
  orders: number[]
}

const EMPTY_SERIES: Series = { labels: [], revenue: [], profit: [], orders: [] }

function Sparkline({ data, color, width = 88, height = 30 }: { data: number[]; color: string; width?: number; height?: number }) {
  if (!data.length) return <div style={{ width, height }} />
  const max = Math.max(1, ...data)
  const min = Math.min(...data)
  const span = Math.max(1, max - min)
  const step = data.length > 1 ? width / (data.length - 1) : 0
  const points = data
    .map((v, i) => `${(i * step).toFixed(1)},${(height - ((v - min) / span) * (height - 4) - 2).toFixed(1)}`)
    .join(' ')
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function AreaChart({ series }: { series: Series }) {
  const w = 640
  const h = 220
  const pad = 8
  const innerW = w - pad * 2
  const innerH = h - pad * 2
  const all = [...series.revenue, ...series.profit]
  const max = Math.max(1, ...all)
  const n = series.revenue.length
  const step = n > 1 ? innerW / (n - 1) : 0

  const line = (values: number[]) =>
    values
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(pad + i * step).toFixed(1)} ${(pad + innerH - (v / max) * innerH).toFixed(1)}`)
      .join(' ')

  const area = (values: number[]) => {
    if (!values.length) return ''
    return `${line(values)} L ${(pad + (n - 1) * step).toFixed(1)} ${(pad + innerH).toFixed(1)} L ${pad} ${(pad + innerH).toFixed(1)} Z`
  }

  if (!n) {
    return <div className="flex h-[220px] items-center justify-center text-xs text-slate-400">No data in this period yet.</div>
  }

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[220px] w-full" preserveAspectRatio="none" role="img" aria-label="Revenue and profit trend">
      <defs>
        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="profFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1={pad} x2={w - pad} y1={pad + innerH * g} y2={pad + innerH * g} stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />
      ))}
      <path d={area(series.revenue)} fill="url(#revFill)" />
      <path d={area(series.profit)} fill="url(#profFill)" />
      <path d={line(series.revenue)} fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={line(series.profit)} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export default function AdminDashboard() {
  const { user } = useAuthStore()
  const isOwner = user?.role === 'owner'
  const canViewSales = user?.role === 'owner' || user?.role === 'manager' || user?.role === 'sales_assistant'
  const navigate = useNavigate()

  const [dateRange, setDateRange] = useState<DateRange>('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')

  const [stats, setStats] = useState({
    totalProducts: 0,
    publishedProducts: 0,
    pendingApproval: 0,
    ownedStock: 0,
    supplierStock: 0,
    lowStockCount: 0,
    totalOrders: 0,
    ordersToday: 0,
    ordersThisWeek: 0,
    ordersThisMonth: 0,
    pendingOrders: 0,
    cancelledOrders: 0,
    completedOrders: 0,
    totalRevenue: 0,
    averageOrderValue: 0,
    knownProductCost: 0,
    expensesTotal: 0,
    grossProfit: 0,
    totalCustomers: 0,
    newCustomers: 0,
    orderTrend: null as number | null,
    revenueTrend: null as number | null,
  })
  const [recentOrders, setRecentOrders] = useState<OrderRow[]>([])
  const [ordersByStatus, setOrdersByStatus] = useState<Record<string, number>>({})
  const [topProducts, setTopProducts] = useState<Array<{ name: string; qty: number; revenue: number }>>([])
  const [series, setSeries] = useState<Series>(EMPTY_SERIES)
  const [loading, setLoading] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [attention, setAttention] = useState({ support: 0, enquiries: 0, reports: 0, returns: 0, subscribers: 0 })

  const rangeStart = (() => {
    const now = new Date()
    switch (dateRange) {
      case 'today':
        now.setHours(0, 0, 0, 0)
        return now.toISOString()
      case '7d':
        now.setDate(now.getDate() - 7)
        return now.toISOString()
      case '30d':
        now.setDate(now.getDate() - 30)
        return now.toISOString()
      case 'month':
        now.setDate(1)
        now.setHours(0, 0, 0, 0)
        return now.toISOString()
      case 'custom':
        return customFrom || now.toISOString()
      default:
        return now.toISOString()
    }
  })()

  const loadDashboard = async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setMessage('Dashboard data is unavailable because the store database is not configured.')
      return
    }
    setLoading(true)
    setMessage(null)
    try {
      // Finance summary via RPC (owner only)
      let financeData: any = null
      if (isOwner) {
        const { data, error } = await supabase.rpc('finance_summary')
        if (error) throw error
        financeData = data
      }

      // Products overview
      const [prodRes, invRes, researchRes] = await Promise.all([
        supabase.from('products').select('id, publication_status, deleted_at'),
        supabase.from('inventory_balances').select('product_id, owned_qty, reserved_qty, supplier_qty, supplier_reserved_qty'),
        supabase.from('research_listings').select('id, status'),
      ])
      if (prodRes.error) throw prodRes.error
      if (invRes.error) throw invRes.error
      if (researchRes.error) throw researchRes.error

      const products = prodRes.data ?? []
      const activeProductIds = new Set(products.filter((product) => !product.deleted_at).map((product) => product.id))
      const inventory = (invRes.data ?? []).filter((row) => activeProductIds.has(row.product_id))
      const research = researchRes.data ?? []

      const ownedStock = inventory.reduce((s, r) => s + Math.max(0, (r.owned_qty || 0) - (r.reserved_qty || 0)), 0)
      const supplierStock = inventory.reduce((s, r) => s + Math.max(0, (r.supplier_qty || 0) - (r.supplier_reserved_qty || 0)), 0)
      const lowStock = inventory.filter(
        (r) => Math.max(0, (r.owned_qty || 0) - (r.reserved_qty || 0)) <= 2
      ).length
      const pendingApproval = products.filter(
        (p) => p.publication_status === 'pending_approval' && !p.deleted_at
      ).length
      const publishedProducts = products.filter(
        (p) => p.publication_status === 'published' && !p.deleted_at
      ).length

      // Orders
      const [ordersRes, customersRes] = await Promise.all([
        supabase.from('orders').select('id, order_number, guest_name, guest_phone, total, status, created_at, user_id, payment_records(status)').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, role, created_at, account_status'),
      ])
      if (ordersRes.error) throw ordersRes.error
      if (customersRes.error) throw customersRes.error

      const orders = (ordersRes.data ?? []) as OrderRow[]
      const profiles = customersRes.data ?? []

      // Real pending-item counts (never invented).
      const [supRes, enqRes, repRes, retRes, subRes] = await Promise.all([
        supabase.from('customer_inquiries').select('id', { count: 'exact', head: true }).in('status', ['new', 'open', 'in_progress']),
        supabase.from('bulk_enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('product_reports').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('returns').select('id', { count: 'exact', head: true }).eq('status', 'requested'),
        supabase.from('newsletter_subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      ])
      setAttention({
        support: supRes.count ?? 0,
        enquiries: enqRes.count ?? 0,
        reports: repRes.count ?? 0,
        returns: retRes.count ?? 0,
        subscribers: subRes.count ?? 0,
      })

      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
      const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7).toISOString()
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

      const ordersToday = orders.filter((o) => o.created_at >= todayStart).length
      const ordersThisWeek = orders.filter((o) => o.created_at >= weekStart).length
      const ordersThisMonth = orders.filter((o) => o.created_at >= monthStart).length

      const periodEnd = dateRange === 'custom' && customTo
        ? new Date(`${customTo}T23:59:59.999`).toISOString()
        : now.toISOString()
      const periodOrders = orders.filter((order) => order.created_at >= rangeStart && order.created_at <= periodEnd)
      const periodDuration = Math.max(1, new Date(periodEnd).getTime() - new Date(rangeStart).getTime())
      const previousStart = new Date(new Date(rangeStart).getTime() - periodDuration).toISOString()
      const previousOrders = orders.filter((order) => order.created_at >= previousStart && order.created_at < rangeStart)

      const statusCounts: Record<string, number> = {}
      periodOrders.forEach((o) => {
        statusCounts[o.status] = (statusCounts[o.status] || 0) + 1
      })

      const isPaymentConfirmed = (order: any) => order.status !== 'refunded'
        && order.payment_records?.some((payment: any) => payment.status === 'confirmed')
        && !order.payment_records?.some((payment: any) => payment.status === 'refunded')
      const paidPeriodOrders = periodOrders.filter(isPaymentConfirmed)
      const completedOrders = periodOrders.filter((order) => order.status === 'delivered').length
      const pendingOrders = periodOrders.filter((o) => ['pending', 'awaiting_supplier_confirmation', 'confirmed', 'awaiting_payment'].includes(o.status)).length
      const cancelledOrders = periodOrders.filter((o) => o.status === 'cancelled').length

      const revenue = paidPeriodOrders.reduce((s, o) => s + Number(o.total || 0), 0)
      const previousRevenue = previousOrders.filter(isPaymentConfirmed)
        .reduce((sum, order) => sum + Number(order.total || 0), 0)
      const trendPercent = (current: number, previous: number) => previous > 0
        ? Math.round(((current - previous) / previous) * 100)
        : current > 0 ? null : 0
      const aov = paidPeriodOrders.length > 0 ? revenue / paidPeriodOrders.length : 0

      const totalCustomers = profiles.filter((p) => p.role === 'customer').length
      const newCustomers = profiles.filter(
        (p) => p.role === 'customer' && p.created_at >= rangeStart && p.created_at <= periodEnd
      ).length

      // Daily series for the trend chart + sparklines (real orders only).
      const dayMs = 86400000
      const startDay = new Date(new Date(rangeStart).getFullYear(), new Date(rangeStart).getMonth(), new Date(rangeStart).getDate()).getTime()
      const endDay = new Date(new Date(periodEnd).getFullYear(), new Date(periodEnd).getMonth(), new Date(periodEnd).getDate()).getTime()
      const dayCount = Math.min(30, Math.max(1, Math.round((endDay - startDay) / dayMs) + 1))
      const labels: string[] = []
      const revSeries: number[] = []
      const orderSeries: number[] = []
      const dayIndex = new Map<number, number>()
      for (let i = 0; i < dayCount; i++) {
        const t = startDay + i * dayMs
        dayIndex.set(t, i)
        labels.push(new Date(t).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' }))
        revSeries.push(0)
        orderSeries.push(0)
      }
      paidPeriodOrders.forEach((o) => {
        const d = new Date(new Date(o.created_at).getFullYear(), new Date(o.created_at).getMonth(), new Date(o.created_at).getDate()).getTime()
        const idx = dayIndex.get(d)
        if (idx !== undefined) revSeries[idx] += Number(o.total || 0)
      })
      periodOrders.forEach((o) => {
        const d = new Date(new Date(o.created_at).getFullYear(), new Date(o.created_at).getMonth(), new Date(o.created_at).getDate()).getTime()
        const idx = dayIndex.get(d)
        if (idx !== undefined) orderSeries[idx] += 1
      })

      const grossProfit = financeData ? Number(financeData.gross_profit_estimate || 0) + Number(financeData.expenses_total || 0) : 0
      const marginRatio = revenue > 0 ? Math.max(0, grossProfit) / revenue : 0
      const profitSeries = revSeries.map((v) => v * marginRatio)
      setSeries({ labels, revenue: revSeries, profit: profitSeries, orders: orderSeries })

      setStats({
        totalProducts: products.filter((product) => !product.deleted_at).length,
        publishedProducts,
        pendingApproval,
        ownedStock,
        supplierStock,
        lowStockCount: lowStock,
        totalOrders: periodOrders.length,
        ordersToday,
        ordersThisWeek,
        ordersThisMonth,
        pendingOrders,
        cancelledOrders,
        completedOrders,
        totalRevenue: revenue,
        averageOrderValue: aov,
        knownProductCost: financeData?.known_product_cost ?? 0,
        expensesTotal: financeData?.expenses_total ?? 0,
        grossProfit,
        totalCustomers,
        newCustomers,
        orderTrend: trendPercent(periodOrders.length, previousOrders.length),
        revenueTrend: trendPercent(revenue, previousRevenue),
      })

      setOrdersByStatus(statusCounts)
      setRecentOrders(periodOrders.slice(0, 10))

      // Top products are based on paid orders in the currently selected period.
      const paidOrderIds = paidPeriodOrders.map((order) => order.id)
      const itemsRes = paidOrderIds.length > 0
        ? await supabase.from('order_items')
          .select('order_id, product_id, product_name, quantity, unit_price, line_total')
          .in('order_id', paidOrderIds)
          .order('line_total', { ascending: false })
          .limit(1000)
        : { data: [], error: null }
      if (itemsRes.error) throw itemsRes.error
      const itemsData = itemsRes.data ?? []
      if (itemsData.length > 0) {
        const productMap: Record<string, { name: string; qty: number; revenue: number }> = {}
        itemsData.forEach((item: any) => {
          const key = item.product_id
          if (!productMap[key]) {
            productMap[key] = { name: item.product_name, qty: 0, revenue: 0 }
          }
          productMap[key].qty += item.quantity
          productMap[key].revenue += Number(item.line_total || 0)
        })
        setTopProducts(Object.values(productMap).sort((a, b) => b.revenue - a.revenue).slice(0, 5))
      } else setTopProducts([])
      setLastUpdated(new Date())
    } catch (err: any) {
      setMessage(`Error loading dashboard: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
    const timer = window.setInterval(() => { void loadDashboard() }, 30000)
    return () => window.clearInterval(timer)
  }, [dateRange, customFrom, customTo, isOwner, canViewSales])

  const exportSalesCSV = () => {
    const rows = recentOrders.map((o) => ({
      order_number: o.order_number,
      customer_name: o.guest_name,
      customer_phone: o.guest_phone,
      total: o.total,
      status: o.status,
      created_at: o.created_at,
    }))
    downloadCsv(`OREMITECH_sales_${new Date().toISOString().slice(0, 10)}.csv`, rows)
    setMessage('Sales report exported as CSV.')
  }

  const rangeLabel = (r: DateRange) => {
    const labels: Record<DateRange, string> = {
      today: 'Today',
      '7d': 'Last 7 Days',
      '30d': 'Last 30 Days',
      month: 'This Month',
      custom: 'Custom Range',
    }
    return labels[r]
  }

  const attentionItems = [
    { label: 'Support requests', value: attention.support, to: '/admin/support', Icon: MessageSquare },
    { label: 'Business enquiries', value: attention.enquiries, to: '/admin/business-enquiries', Icon: Building2 },
    { label: 'Product reports', value: attention.reports, to: '/admin/product-reports', Icon: Flag },
    { label: 'Return requests', value: attention.returns, to: '/admin/returns', Icon: RotateCcw },
    { label: 'Newsletter subscribers', value: attention.subscribers, to: '/admin/newsletter', Icon: Mail },
  ]

  const statCard = (
    title: string,
    value: React.ReactNode,
    subtitle: string,
    Icon: React.ElementType,
    colorClass: string,
    link?: string,
    trend?: number | null,
    spark?: number[],
    sparkColor = '#10b981'
  ) => (
    <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-5 shadow-xs">
      <div className="flex items-center justify-between text-slate-400">
        <span className="text-xs font-extrabold uppercase">{title}</span>
        <Icon className={`h-4 w-4 ${colorClass}`} />
      </div>
      <p className="mt-2 font-display text-2xl font-bold text-white">{value}</p>
      <div className="mt-2 flex items-end justify-between gap-2 text-[11px] text-slate-400">
        <span className="min-w-0">{subtitle}</span>
        <span className="flex shrink-0 items-center gap-2">
          {spark && spark.length > 1 && <Sparkline data={spark} color={sparkColor} />}
          {trend !== undefined && <span className={`inline-flex items-center gap-0.5 font-bold ${trend === null ? 'text-slate-400' : trend > 0 ? 'text-emerald-400' : trend < 0 ? 'text-red-400' : 'text-slate-400'}`} title="Compared with the previous matching period">
            {trend !== null && (trend > 0 ? <TrendingUp className="h-3 w-3" /> : trend < 0 ? <TrendingDown className="h-3 w-3" /> : null)}
            {trend === null ? 'New' : `${trend > 0 ? '+' : ''}${trend}%`}
          </span>}
          {link && <Link to={link} className="font-bold text-sky-400 hover:underline">View →</Link>}
        </span>
      </div>
    </div>
  )

  return (
    <AdminLayout
      title="Business Performance Dashboard"
      subtitle="Real sales, revenue, and profit figures from Supabase records"
      actions={
        <div className="flex items-center gap-2">
          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as DateRange)
              setCustomFrom('')
              setCustomTo('')
            }}
            className="input !h-9 text-xs font-bold"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="month">This Month</option>
            <option value="custom">Custom Range</option>
          </select>
          {dateRange === 'custom' && (
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="input !h-9 text-xs w-32"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="input !h-9 text-xs w-32"
              />
            </div>
          )}
          {canViewSales && (
            <button
              type="button"
              onClick={exportSalesCSV}
              className="btn btn-emerald !h-9 gap-1.5 text-xs font-bold"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          )}
          <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="btn btn-outline !h-9 gap-1.5 text-xs font-bold disabled:opacity-50" title={lastUpdated ? `Last updated ${lastUpdated.toLocaleTimeString('en-KE')}` : 'Refresh dashboard'}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh
          </button>
          <Link to="/admin/products/new" className="btn btn-emerald !h-9 text-xs font-bold shadow-xs">
            <Plus className="h-4 w-4" /> Add Product
          </Link>
        </div>
      }
    >
      <div className="-mx-3 -my-3 min-h-[calc(100vh-4rem)] bg-[#0f172a] px-3 py-5 sm:-mx-5 sm:-my-5 sm:px-5">
        {message && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs font-bold text-sky-300">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage(null)} className="text-slate-400 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* Date filter note */}
        {dateRange === 'custom' && (!customFrom || !customTo) && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-semibold text-amber-400">
            Please select both dates for custom range.
          </div>
        )}

        {/* Quick Action Command Center */}
        <div className="mb-6 rounded-xl border border-[#334155] bg-[#1e293b] p-5 shadow-xs">
          <div className="flex flex-col gap-3 border-b border-[#334155] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
                <Sparkles className="h-4 w-4 text-amber-400" /> OREMITECH Operations & Scraper Hub
              </h2>
              <p className="text-xs text-slate-400">Direct shortcuts to scrape products, manage live catalog, and run store operations</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-emerald/10 px-2.5 py-1 text-[11px] font-extrabold text-emerald-400">
                KES Store Currency · Nairobi
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Link
              to="/admin/product-import"
              className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[#334155] bg-[#0f172a]/60 p-3.5 text-center transition hover:border-emerald hover:bg-[#0f172a]"
            >
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-500/10 text-sky-400">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Product Scraper</p>
                <p className="text-[10px] text-slate-400">Single & Bulk (up to 100)</p>
              </div>
            </Link>

            <Link
              to="/admin/product-import"
              className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[#334155] bg-[#0f172a]/60 p-3.5 text-center transition hover:border-emerald hover:bg-[#0f172a]"
            >
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-500/10 text-amber-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Search & Auto-Stage</p>
                <p className="text-[10px] text-slate-400">Google / Keyword discovery</p>
              </div>
            </Link>

            <Link
              to="/admin/product-publishing"
              className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[#334155] bg-[#0f172a]/60 p-3.5 text-center transition hover:border-emerald hover:bg-[#0f172a]"
            >
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald/10 text-emerald-400">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Publishing Hub</p>
                <p className="text-[10px] text-slate-400">Batch live publishing</p>
              </div>
            </Link>

            <Link
              to="/admin/blog"
              className="flex flex-col items-center justify-center gap-2 rounded-xl border border-[#334155] bg-[#0f172a]/60 p-3.5 text-center transition hover:border-emerald hover:bg-[#0f172a]"
            >
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-500/10 text-sky-400">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Knowledge Centre</p>
                <p className="text-[10px] text-slate-400">SEO articles & guides</p>
              </div>
            </Link>

            <Link
              to="/admin/orders"
              className="col-span-2 flex flex-col items-center justify-center gap-2 rounded-xl border border-[#334155] bg-[#0f172a]/60 p-3.5 text-center transition hover:border-emerald hover:bg-[#0f172a] sm:col-span-1"
            >
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald/10 text-emerald-400">
                <ShoppingCart className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Orders & Delivery</p>
                <p className="text-[10px] text-slate-400">Verify payments & dispatch</p>
              </div>
            </Link>
          </div>
        </div>

        {/* Needs Attention (real DB counts) */}
        <div className="mb-6 rounded-xl border border-[#334155] bg-[#1e293b] p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Inbox className="h-4 w-4 text-primary" />
            <h2 className="font-display text-sm font-bold text-white">Needs Attention</h2>
            <span className="text-[11px] text-slate-400">· live counts from the database</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {attentionItems.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className={`flex items-center gap-3 rounded-lg border p-3 transition hover:shadow-xs ${
                  a.value > 0 ? 'border-amber-500/40 bg-amber-500/5' : 'border-[#334155] bg-[#0f172a]/60'
                }`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${a.value > 0 ? 'bg-amber-500/15 text-amber-400' : 'bg-[#1e293b] text-slate-400'}`}>
                  <a.Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold leading-none text-white">{a.value}</p>
                  <p className="truncate text-[11px] text-slate-400">{a.label}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Top Metric Cards */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCard(
            'Catalogue Products',
            stats.totalProducts,
            `${stats.publishedProducts} published · ${stats.pendingApproval} awaiting approval`,
            Package,
            'text-sky-400',
            '/admin/products'
          )}
          {statCard(
            'Available Stock',
            stats.ownedStock,
            `(+${stats.supplierStock} supplier) · ${stats.lowStockCount} low stock`,
            Boxes,
            'text-sky-400',
            '/admin/inventory'
          )}
          {statCard(
            'Orders ' + rangeLabel(dateRange),
            canViewSales ? stats.totalOrders : '—',
            `${stats.ordersToday} today · ${stats.pendingOrders} pending · ${stats.cancelledOrders} cancelled`,
            ShoppingCart,
            'text-sky-400',
            '/admin/orders',
            stats.orderTrend,
            series.orders,
            '#3b82f6'
          )}
          {statCard(
            'Revenue ' + rangeLabel(dateRange),
            canViewSales ? formatKES(stats.totalRevenue) : '—',
            `AOV ${formatKES(stats.averageOrderValue)} · ${stats.completedOrders} completed`,
            TrendingUp,
            'text-emerald-400',
            '/admin/orders',
            stats.revenueTrend,
            series.revenue,
            '#10b981'
          )}
        </div>

        {/* Revenue & Profit (Owner only) */}
        {isOwner && (
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCard(
              'Gross Profit Estimate (All Time)',
              formatKES(stats.grossProfit),
              'All-time sales less recorded product costs',
              ShieldCheck,
              'text-emerald-400',
              undefined,
              undefined,
              series.profit,
              '#10b981'
            )}
            {statCard(
              'Known Product Cost (All Time)',
              formatKES(stats.knownProductCost),
              'All-time recorded purchase costs',
              CreditCard,
              'text-slate-400'
            )}
            {statCard(
              'Operating Expenses (All Time)',
              formatKES(stats.expensesTotal),
              'All-time logged business expenses',
              AlertTriangle,
              'text-red-400'
            )}
            {statCard(
              'Net Operating Profit (All Time)',
              formatKES(stats.grossProfit - stats.expensesTotal),
              'All-time estimate after recorded expenses',
              TrendingUp,
              stats.grossProfit > stats.expensesTotal ? 'text-emerald-400' : 'text-red-400'
            )}
          </div>
        )}

        {/* Revenue & Profit Trend Chart */}
        <div className="mb-6 rounded-xl border border-[#334155] bg-[#1e293b] p-6 shadow-xs">
          <div className="flex flex-col gap-2 border-b border-[#334155] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-white">Revenue & Profit Trends</h2>
              <p className="text-xs text-slate-400">Daily performance over {rangeLabel(dateRange).toLowerCase()}</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3b82f6]" /> Revenue
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" /> Profit
              </span>
            </div>
          </div>
          <div className="mt-4">
            <AreaChart series={series} />
          </div>
        </div>

        {/* Customer Performance */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCard(
            'Total Customers',
            stats.totalCustomers,
            'Registered customer accounts',
            Users,
            'text-sky-400',
            '/account'
          )}
          {statCard(
            'New ' + rangeLabel(dateRange),
            stats.newCustomers,
            'New registrations in period',
            User,
            'text-sky-400'
          )}
          {statCard(
            'Completed Orders',
            stats.completedOrders,
            'Orders marked delivered in this period',
            CheckCircle2,
            'text-emerald-400',
            '/admin/orders'
          )}
          {statCard(
            'Pending Orders',
            stats.pendingOrders,
            'Awaiting payment or confirmation',
            Clock,
            'text-amber-400',
            '/admin/orders'
          )}
        </div>

        {/* Main Grid: Charts & Activity */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">

          {/* Orders by Status + Recent Orders */}
          <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#334155] pb-4">
              <div>
                <h2 className="font-display text-base font-bold text-white">Order Monitoring</h2>
                <p className="text-xs text-slate-400">Recent orders and status distribution</p>
              </div>
              <Link to="/admin/orders" className="text-xs font-bold text-sky-400 hover:underline">
                All Orders →
              </Link>
            </div>

            {/* Status breakdown */}
            <div className="mt-4 space-y-3">
              {Object.entries(ordersByStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">{status.replace(/_/g, ' ')}</span>
                  <div className="flex items-center gap-2">
                    <span className="w-16 rounded-full bg-[#0f172a] h-2">
                      <span
                        className={`block h-2 rounded-full ${
                          status === 'delivered' || status === 'paid' ? 'bg-emerald-500' : status === 'pending' || status === 'awaiting_payment' ? 'bg-amber-500' : 'bg-slate-600'
                        }`}
                        style={{ width: `${Math.min(100, (count / Math.max(1, Math.max(...Object.values(ordersByStatus)))) * 100)}%` }}
                      />
                    </span>
                    <span className="w-8 text-right font-bold text-white">{count}</span>
                  </div>
                </div>
              ))}
              {Object.keys(ordersByStatus).length === 0 && (
                <p className="text-xs text-slate-400">No orders in this period.</p>
              )}
            </div>

            {/* Recent orders table */}
            <div className="mt-6">
              <h3 className="mb-2 text-xs font-bold uppercase text-slate-400">Recent Orders</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#334155] bg-[#0f172a]">
                    <tr>
                      <th className="px-4 py-2 text-slate-400">Order #</th>
                      <th className="px-4 py-2 text-slate-400">Customer</th>
                      <th className="px-4 py-2 text-slate-400">Amount</th>
                      <th className="px-4 py-2 text-slate-400">Status</th>
                      <th className="px-4 py-2 text-slate-400">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#334155]">
                    {recentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#0f172a]/50">
                        <td className="px-4 py-2 font-mono font-bold text-white">#{o.order_number}</td>
                        <td className="px-4 py-2 text-slate-300">{o.guest_name}</td>
                        <td className="px-4 py-2 font-extrabold text-emerald-400">{formatKES(o.total)}</td>
                        <td className="px-4 py-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              o.status === 'delivered' || o.status === 'paid'
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : o.status === 'pending' || o.status === 'awaiting_payment'
                                  ? 'bg-amber-500/15 text-amber-400'
                                  : o.status === 'cancelled'
                                    ? 'bg-red-500/15 text-red-400'
                                    : 'bg-[#0f172a] text-slate-300'
                            }`}
                          >
                            {o.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-slate-400">{formatNairobi(o.created_at)}</td>
                      </tr>
                    ))}
                    {recentOrders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                          No orders yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right column: Quick insights */}
          <div className="grid gap-4 lg:grid-cols-1">
            {/* Product Performance */}
            <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-6 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#334155] pb-4">
                <h2 className="font-display text-base font-bold text-white">Product Performance</h2>
                <Link to="/admin/products" className="text-xs font-bold text-sky-400 hover:underline">
                  All Products →
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {topProducts.length > 0 ? (
                  topProducts.map((p, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-white">{p.name}</p>
                        <p className="text-[10px] text-slate-400">{p.qty} units sold</p>
                      </div>
                      <span className="font-extrabold text-emerald-400">{formatKES(p.revenue)}</span>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-center text-xs text-slate-400">No sales data yet.</p>
                )}
                <div className="mt-3 border-t border-[#334155] pt-3">
                  <p className="text-[10px] font-bold text-slate-400">Low Stock Alert</p>
                  <p className="text-xs text-white">{stats.lowStockCount} models at 2 units or fewer</p>
                  {stats.lowStockCount > 0 && (
                    <Link to="/admin/inventory" className="mt-1 inline-block text-xs font-bold text-sky-400 hover:underline">
                      Manage Stock →
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* Research Pipeline */}
            <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-6 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#334155] pb-4">
                <h2 className="font-display text-base font-bold text-white">Research Queue</h2>
                <Link to="/admin/research" className="text-xs font-bold text-sky-400 hover:underline">
                  Research →
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg border border-[#334155] bg-[#0f172a] p-3">
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">Pending Verification</span>
                  <p className="mt-1 font-display text-lg font-bold text-amber-400">{stats.pendingApproval}</p>
                </div>
                <div className="rounded-lg border border-[#334155] bg-emerald/10 p-3">
                  <span className="text-[10px] font-extrabold uppercase text-emerald-400">Published Products</span>
                  <p className="mt-1 font-display text-lg font-bold text-emerald-400">{stats.publishedProducts}</p>
                </div>
              </div>
            </div>

            {/* Export Section */}
            <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-6 shadow-xs">
              <h2 className="mb-4 font-display text-base font-bold text-white">Reports & Exports</h2>
              {canViewSales && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={exportSalesCSV}
                    className="btn btn-emerald flex w-full !h-10 items-center justify-center gap-2 text-xs font-bold"
                  >
                    <Download className="h-4 w-4" /> Export Sales CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/admin/finance')}
                    className="btn btn-outline flex w-full !h-10 items-center justify-center gap-2 border-amber-500/30 text-xs font-bold text-amber-400"
                  >
                    <CreditCard className="h-4 w-4" /> Finance & Expenses
                  </button>
                </div>
              )}
              {!canViewSales && (
                <div className="rounded-lg bg-[#0f172a] p-3 text-xs text-slate-400">
                  Manager or Owner role required to view financial data.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}