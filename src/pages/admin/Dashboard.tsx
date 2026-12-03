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
  Bell,
  DollarSign,
  Star,
  LayoutTemplate,
  Megaphone,
  Layers,
  Tags,
  MapPin,
  Sliders,
  Percent,
  Rocket,
  Settings,
  FileText,
  ChevronRight,
  Eye,
  AlertCircle,
  XCircle,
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
  payment_method: string | null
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
    <div className="relative">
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
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="pointer-events-auto w-full h-full" onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const x = e.clientX - rect.left
          const idx = Math.round((x - pad) / step)
          if (idx >= 0 && idx < n) {
            const rev = series.revenue[idx]
            const prof = series.profit[idx]
            const label = series.labels[idx]
            const tooltip = document.getElementById('areachart-tooltip')
            if (tooltip) {
              tooltip.style.left = `${x + 12}px`
              tooltip.style.top = `${e.clientY - rect.top - 40}px`
              tooltip.style.opacity = '1'
              tooltip.innerHTML = `<strong>${label}</strong><br/>Revenue: ${rev.toLocaleString()}<br/>Profit: ${prof.toLocaleString()}`
            }
          }
        }} onMouseLeave={() => {
          const tooltip = document.getElementById('areachart-tooltip')
          if (tooltip) tooltip.style.opacity = '0'
        }}>
          <div id="areachart-tooltip" className="absolute pointer-events-none rounded bg-[#111A2E] border border-[#22304D] px-2 py-1 text-[11px] text-white opacity-0 transition-opacity z-10" style={{ opacity: 0 }} />
        </div>
      </div>
    </div>
  )
}

interface PriorityActionCard {
  title: string
  count: number
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  href: string
  badge?: string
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
    totalOrderValue: 0,
    paidOrderCount: 0,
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

  // Priority action counts (real-time from database)
  const [priorityActions, setPriorityActions] = useState<Record<string, number>>({
    awaiting_payment: 0,
    new_orders: 0,
    unverified_payments: 0,
    unread_complaints: 0,
    unanswered_inquiries: 0,
    pending_returns: 0,
    pending_refunds: 0,
    awaiting_dispatch: 0,
  })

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
        supabase.from('orders').select('id, order_number, guest_name, guest_phone, total, status, created_at, user_id, payment_method, payment_records(status)').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, role, created_at, account_status'),
      ])
      if (ordersRes.error) throw ordersRes.error
      if (customersRes.error) throw customersRes.error

      const orders = (ordersRes.data ?? []) as OrderRow[]
      const profiles = customersRes.data ?? []

      // Real pending-item counts (never invented)
      const [supRes, enqRes, repRes, retRes, subRes, payRes] = await Promise.all([
        supabase.from('customer_inquiries').select('id', { count: 'exact', head: true }).in('status', ['new', 'open', 'in_progress']),
        supabase.from('bulk_enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('product_reports').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('returns').select('id', { count: 'exact', head: true }).eq('status', 'requested'),
        supabase.from('newsletter_subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('payment_records').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      ])
      setPriorityActions({
        awaiting_payment: orders.filter((o) => ['awaiting_payment', 'pending'].includes(o.status) && o.payment_method === 'mpesa_paybill').length,
        new_orders: orders.filter((o) => ['pending', 'awaiting_supplier_confirmation'].includes(o.status)).length,
        unverified_payments: payRes.count ?? 0,
        unread_complaints: supRes.count ?? 0,
        unanswered_inquiries: enqRes.count ?? 0,
        pending_returns: retRes.count ?? 0,
        pending_refunds: 0, // will be loaded separately
        awaiting_dispatch: orders.filter((o) => ['processing', 'ready_for_delivery'].includes(o.status)).length,
      })

      // Get pending refunds count
      const { count: refundCount } = await supabase
        .from('refunds')
        .select('id', { count: 'exact', head: true })
        .in('status', ['pending_review', 'approved', 'awaiting_payment', 'processing'])
      setPriorityActions((prev) => ({ ...prev, pending_refunds: refundCount ?? 0 }))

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
      // Total order value for the period across all non-cancelled/non-refunded orders
      // (paid + pending + awaiting payment). This is the "shop turnover" figure and is
      // intentionally distinct from paid revenue so a 0 paid-revenue day is explainable.
      const totalOrderValue = periodOrders
        .filter((o) => !['cancelled', 'refunded'].includes(o.status))
        .reduce((sum, o) => sum + Number(o.total || 0), 0)
      const paidOrderCount = paidPeriodOrders.length
      const trendPercent = (current: number, previous: number) => previous > 0
        ? Math.round(((current - previous) / previous) * 100)
        : current > 0 ? null : 0
      const aov = paidOrderCount > 0 ? revenue / paidOrderCount : 0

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
        totalOrderValue,
        paidOrderCount,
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

  // Priority Action Cards Configuration
  const priorityActionCards: PriorityActionCard[] = [
    {
      title: 'Awaiting Payment',
      count: priorityActions.awaiting_payment,
      description: 'Orders waiting for customer payment',
      icon: CreditCard,
      color: 'bg-orange-500',
      href: '/admin/orders?status=awaiting_payment',
      badge: 'High Priority',
    },
    {
      title: 'New Orders',
      count: priorityActions.new_orders,
      description: 'Orders requiring confirmation',
      icon: ShoppingCart,
      color: 'bg-blue-500',
      href: '/admin/orders?status=pending',
      badge: 'High Priority',
    },
    {
      title: 'Unverified Payments',
      count: priorityActions.unverified_payments,
      description: 'M-PESA payments pending verification',
      icon: ShieldCheck,
      color: 'bg-amber-500',
      href: '/admin/orders',
      badge: 'Critical',
    },
    {
      title: 'Unread Complaints',
      count: priorityActions.unread_complaints,
      description: 'Customer support requests needing response',
      icon: MessageSquare,
      color: 'bg-red-500',
      href: '/admin/support?status=new',
      badge: 'High Priority',
    },
    {
      title: 'Unanswered Inquiries',
      count: priorityActions.unanswered_inquiries,
      description: 'Business & bulk enquiries awaiting reply',
      icon: Building2,
      color: 'bg-purple-500',
      href: '/admin/business-enquiries?status=new',
    },
    {
      title: 'Pending Returns',
      count: priorityActions.pending_returns,
      description: 'Return requests awaiting review',
      icon: RotateCcw,
      color: 'bg-indigo-500',
      href: '/admin/returns?status=requested',
      badge: 'High Priority',
    },
    {
      title: 'Pending Refunds',
      count: priorityActions.pending_refunds,
      description: 'Refunds awaiting authorisation',
      icon: CreditCard,
      color: 'bg-teal-500',
      href: '/admin/returns',
    },
    {
      title: 'Awaiting Dispatch',
      count: priorityActions.awaiting_dispatch,
      description: 'Orders ready for courier pickup',
      icon: Truck,
      color: 'bg-emerald-500',
      href: '/admin/orders?status=ready_for_delivery',
    },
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
    <div className="rounded-[14px] border border-[#22304D] bg-[#111A2E] p-5 shadow-xs">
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
          {link && <Link to={link} className="admin-btn-link-sm">View →</Link>}
        </span>
      </div>
    </div>
  )

  return (
    <AdminLayout
      title="Business Command Centre"
      subtitle="Real-time overview of orders, payments, support and operations"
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
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="input !h-9 text-xs w-32" />
              <span className="text-xs text-slate-400">to</span>
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="input !h-9 text-xs w-32" />
            </div>
          )}
          {canViewSales && (
            <button type="button" onClick={exportSalesCSV} className="btn btn-emerald !h-9 gap-1.5 text-xs font-bold">
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          )}
          <button type="button" onClick={() => void loadDashboard()} disabled={loading} className="btn btn-outline !h-9 gap-1.5 text-xs font-bold disabled:opacity-50" title={lastUpdated ? `Last updated ${lastUpdated.toLocaleTimeString('en-KE')}` : 'Refresh dashboard'}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <Link to="/admin/products/new" className="btn btn-emerald !h-9 text-xs font-bold shadow-xs">
            <Plus className="h-4 w-4" /> Add Product
          </Link>
        </div>
      }
    >
      <div className="-mx-3 -my-3 min-h-[calc(100vh-4rem)] bg-[#0A0F1C] px-3 py-5 text-[#E8EEFB] sm:-mx-5 sm:-my-5 sm:px-5">
        {message && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs font-bold text-sky-300">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage(null)} className="text-slate-400 hover:text-white">✕</button>
          </div>
        )}
        {dateRange === 'custom' && (!customFrom || !customTo) && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-semibold text-amber-400">Please select both dates for custom range.</div>
        )}

        {/* TOP SECTION: Key Business Metrics */}
        <section className="mb-4 rounded-[14px] border border-[#22304D] bg-[#111A2E] p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#9AA7BD]">Paid revenue · {rangeLabel(dateRange)}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p className="font-display text-[44px] font-black leading-none text-[#E8EEFB]">{canViewSales ? formatKES(stats.totalRevenue) : '—'}</p>
                {canViewSales && stats.revenueTrend !== null && stats.revenueTrend !== undefined && (
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${stats.revenueTrend > 0 ? 'bg-[#34D399]/15 text-[#34D399]' : stats.revenueTrend < 0 ? 'bg-red-500/15 text-red-400' : 'bg-[#22304D] text-[#9AA7BD]'}`}>
                    {stats.revenueTrend > 0 ? '+' : ''}{stats.revenueTrend}% vs previous period
                  </span>
                )}
              </div>
              {canViewSales && (
                <p className="mt-1 text-[11px] text-[#9AA7BD]">
                  {stats.paidOrderCount} paid order{stats.paidOrderCount === 1 ? '' : 's'} · Total order value (all statuses) <span className="font-bold text-[#E8EEFB]">{formatKES(stats.totalOrderValue)}</span>
                </p>
              )}
            </div>
            <div className="flex items-center gap-4 text-[11px] font-bold text-[#9AA7BD]">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#60A5FA]" />Paid revenue</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />Est. profit</span>
            </div>
          </div>
          <div className="mt-4"><AreaChart series={series} /></div>
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#22304D] pt-4 lg:grid-cols-4">
            {canViewSales ? (
              <>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9AA7BD]">Orders</p>
                  <p className="mt-1 font-display text-[22px] font-bold text-[#E8EEFB]">{stats.totalOrders}</p>
                  <p className="text-[11px] text-[#9AA7BD]">{stats.orderTrend === null || stats.orderTrend === undefined ? '—' : `${stats.orderTrend > 0 ? '+' : ''}${stats.orderTrend}% vs previous`}</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9AA7BD]">Average order value</p>
                  <p className="mt-1 font-display text-[22px] font-bold text-[#E8EEFB]">{formatKES(stats.averageOrderValue)}</p>
                  <p className="text-[11px] text-[#9AA7BD]">per paid order</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9AA7BD]">Total order value</p>
                  <p className="mt-1 font-display text-[22px] font-bold text-[#E8EEFB]">{formatKES(stats.totalOrderValue)}</p>
                  <p className="text-[11px] text-[#9AA7BD]">all non-cancelled orders</p>
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9AA7BD]">Paid revenue</p>
                  <p className="mt-1 font-display text-[22px] font-bold text-[#34D399]">{formatKES(stats.totalRevenue)}</p>
                  <p className="text-[11px] text-[#9AA7BD]">confirmed payments only</p>
                </div>
              </>
            ) : (
              <p className="col-span-full text-xs text-[#9AA7BD]">Manager or Owner role required to view financial data.</p>
            )}
          </div>
        </section>

        {/* PRIORITY ACTIONS SECTION - Most Important */}
        <section className="mb-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-[#E8EEFB]">Priority Actions Required</h2>
            </div>
            <span className="text-[11px] text-[#9AA7BD]">Live counts · Click to take action</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
            {priorityActionCards.map((card) => (
              <Link
                key={card.title}
                to={card.href}
                className={`relative flex flex-col rounded-xl border p-4 transition-all hover:shadow-lg ${
                  card.count > 0
                    ? 'border-amber-500/40 bg-amber-500/5'
                    : 'border-[#22304D] bg-[#0A0F1C]/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${card.color}`}>
                    <card.icon className="h-5 w-5 text-white" />
                  </div>
                  {card.badge && (
                    <span className="rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase bg-red-500/15 text-red-400">
                      {card.badge}
                    </span>
                  )}
                </div>
                <p className="font-display text-2xl font-extrabold leading-none text-[#E8EEFB]">{card.count}</p>
                <p className="mt-1 text-xs text-[#9AA7BD]">{card.title}</p>
                <p className="mt-0.5 text-[10px] text-slate-500 line-clamp-2">{card.description}</p>
                <ChevronRight className="absolute bottom-3 right-3 h-4 w-4 text-slate-500" />
              </Link>
            ))}
          </div>
        </section>

        {/* RECENT ACTIVITY FEED */}
        <section className="mb-4 rounded-[14px] border border-[#22304D] bg-[#111A2E] p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#60A5FA]" />
              <h2 className="font-display text-sm font-bold text-[#E8EEFB]">Recent Activity</h2>
            </div>
            <Link to="/admin/activity-centre" className="admin-btn-link-sm">View all →</Link>
          </div>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {recentOrders.slice(0, 8).map((o) => (
              <div key={o.id} className="flex items-center gap-3 rounded-lg p-3 bg-[#0A0F1C]/60 hover:bg-[#0A0F1C] transition-colors">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-500/15">
                  <ShoppingCart className="h-4 w-4 text-blue-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#E8EEFB] truncate">Order <span className="font-mono">{o.order_number}</span> — {o.guest_name}</p>
                  <p className="text-[11px] text-[#9AA7BD]">{formatKES(o.total)} · {o.status.replace(/_/g, ' ')} · {formatNairobi(o.created_at)}</p>
                </div>
                <Link to="/admin/orders" className="shrink-0 admin-btn-link-sm">View</Link>
              </div>
            ))}
            {recentOrders.length === 0 && (
              <p className="text-center text-xs text-[#9AA7BD] py-4">No recent orders in this period</p>
            )}
          </div>
        </section>

        {/* QUICK STATS GRID */}
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          {statCard('Catalogue products', stats.totalProducts, `${stats.publishedProducts} published · ${stats.pendingApproval} awaiting approval`, Package, 'text-[#60A5FA]', '/admin/products')}
          {statCard('Available units (owned)', stats.ownedStock, `(+${stats.supplierStock} supplier units) · ${stats.lowStockCount} low-stock models`, Boxes, 'text-[#60A5FA]', '/admin/inventory')}
          {statCard('Low-stock models', stats.lowStockCount, 'models with 2 or fewer units available', AlertTriangle, 'text-amber-400', '/admin/inventory')}
        </div>

        {/* OPERATIONS HUB */}
        <section className="mb-4 rounded-[14px] border border-[#22304D] bg-[#111A2E] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-sm font-bold text-[#E8EEFB]">Operations Hub</h2>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <Link to="/admin/product-import" className="btn btn-outline !h-9 text-[11px] font-bold">Product Scraper</Link>
              <Link to="/admin/product-import" className="btn btn-outline !h-9 text-[11px] font-bold">Search &amp; Auto-Stage</Link>
              <Link to="/admin/product-publishing" className="btn btn-outline !h-9 text-[11px] font-bold">Publishing Hub</Link>
              <Link to="/admin/blog" className="btn btn-outline !h-9 text-[11px] font-bold">Knowledge Centre</Link>
              <Link to="/admin/orders" className="btn btn-emerald !h-9 text-[11px] font-bold">Orders &amp; Delivery</Link>
              <Link to="/admin/activity-centre" className="btn btn-primary !h-9 text-[11px] font-bold">Activity Centre</Link>
            </div>
          </div>
        </section>

        {/* ADDITIONAL INSIGHTS */}
        <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCard('Total customers', stats.totalCustomers, 'Registered customer accounts', Users, 'text-[#60A5FA]', '/admin/customers')}
          {statCard('New ' + rangeLabel(dateRange), stats.newCustomers, 'New registrations in period', User, 'text-[#60A5FA]')}
          {statCard('Completed orders', stats.completedOrders, 'Orders marked delivered in this period', CheckCircle2, 'text-[#34D399]', '/admin/orders')}
          {statCard('Pending orders', stats.pendingOrders, 'Awaiting payment or confirmation', Clock, 'text-amber-400', '/admin/orders')}
        </div>

        {isOwner && (
          <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCard('Gross profit estimate (all time)', formatKES(stats.grossProfit), 'All-time sales less recorded product costs', ShieldCheck, 'text-[#34D399]', undefined, undefined, series.profit, '#34D399')}
            {statCard('Known product cost (all time)', formatKES(stats.knownProductCost), 'All-time recorded purchase costs', CreditCard, 'text-[#9AA7BD]')}
            {statCard('Operating expenses (all time)', formatKES(stats.expensesTotal), 'All-time logged business expenses', AlertTriangle, 'text-red-400')}
            {statCard('Net operating profit (all time)', formatKES(stats.grossProfit - stats.expensesTotal), 'All-time estimate after recorded expenses', TrendingUp, stats.grossProfit > stats.expensesTotal ? 'text-[#34D399]' : 'text-red-400')}
          </div>
        )}

        {/* BOTTOM SECTION: Recent Orders + Reports */}
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <section className="rounded-[14px] border border-[#22304D] bg-[#111A2E] p-5">
            <div className="flex items-center justify-between border-b border-[#22304D] pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-[#E8EEFB]">Recent orders</h2>
                <p className="text-xs text-[#9AA7BD]">Latest orders in the selected period</p>
              </div>
              <Link to="/admin/orders" className="admin-btn-link-sm">All orders →</Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#22304D] bg-[#0A0F1C]">
                  <tr>
                    <th className="px-3 py-2 text-[#9AA7BD]">Order #</th>
                    <th className="px-3 py-2 text-[#9AA7BD]">Customer</th>
                    <th className="px-3 py-2 text-[#9AA7BD]">Amount</th>
                    <th className="px-3 py-2 text-[#9AA7BD]">Status</th>
                    <th className="px-3 py-2 text-[#9AA7BD]">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22304D]">
                  {recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#0A0F1C]/50">
                      <td className="px-3 py-2 font-mono font-bold text-[#E8EEFB]">#{o.order_number}</td>
                      <td className="px-3 py-2 text-[#9AA7BD]">{o.guest_name}</td>
                      <td className="px-3 py-2 font-extrabold text-[#34D399]">{formatKES(o.total)}</td>
                      <td className="px-3 py-2 text-[#9AA7BD] capitalize">{o.status.replace(/_/g, ' ')}</td>
                      <td className="px-3 py-2 text-[#9AA7BD]">{formatNairobi(o.created_at)}</td>
                    </tr>
                  ))}
                  {recentOrders.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-xs text-[#9AA7BD]">No orders yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-4">
            <section className="rounded-[14px] border border-[#22304D] bg-[#111A2E] p-5">
              <div className="flex items-center justify-between border-b border-[#22304D] pb-3">
                <h2 className="font-display text-base font-bold text-[#E8EEFB]">Research queue</h2>
                <Link to="/admin/research" className="admin-btn-link-sm">Research →</Link>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-lg border border-[#22304D] bg-[#0A0F1C] p-3">
                  <span className="text-[10px] font-extrabold uppercase text-[#9AA7BD]">Pending verification</span>
                  <p className="mt-1 font-display text-lg font-bold text-amber-400">{stats.pendingApproval}</p>
                </div>
                <div className="rounded-lg border border-[#22304D] bg-[#34D399]/10 p-3">
                  <span className="text-[10px] font-extrabold uppercase text-[#34D399]">Published products</span>
                  <p className="mt-1 font-display text-lg font-bold text-[#34D399]">{stats.publishedProducts}</p>
                </div>
              </div>
            </section>
            <section className="rounded-[14px] border border-[#22304D] bg-[#111A2E] p-5">
              <h2 className="mb-3 font-display text-base font-bold text-[#E8EEFB]">Reports &amp; exports</h2>
              {canViewSales ? (
                <div className="space-y-2">
                  <button type="button" onClick={exportSalesCSV} className="btn btn-emerald flex w-full !h-10 items-center justify-center gap-2 text-xs font-bold"><Download className="h-4 w-4" />Export sales CSV</button>
                  <button type="button" onClick={() => navigate('/admin/finance')} className="btn btn-outline flex w-full !h-10 items-center justify-center gap-2 border-amber-500/30 text-xs font-bold text-amber-400"><CreditCard className="h-4 w-4" />Finance &amp; expenses</button>
                  <Link to="/admin/activity-centre" className="btn btn-primary flex w-full !h-10 items-center justify-center gap-2 text-xs font-bold"><Bell className="h-4 w-4" />Activity Centre</Link>
                </div>
              ) : (
                <div className="rounded-lg bg-[#0A0F1C] p-3 text-xs text-[#9AA7BD]">Manager or Owner role required to view financial data.</div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}