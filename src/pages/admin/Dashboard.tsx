import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { downloadCsv } from '@/lib/csv'
import { NavButton } from '@/components/admin/NavButton'
import {
  DollarSign,
  ShoppingCart,
  CalendarDays,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Boxes,
  Minus,
  Download,
  RefreshCw,
  Plus,
  ChevronRight,
  Package,
  CreditCard,
  Truck,
  MessageSquare,
  Target,
  TrendingUp,
  Receipt,
  Users,
  RotateCcw,
  Star,
  Zap,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react'

type Period = '7D' | '30D' | '3M' | '6M' | '1Y'
const PERIOD_DAYS: Record<Period, number> = { '7D': 7, '30D': 30, '3M': 90, '6M': 180, '1Y': 365 }

const DONUT_COLORS = ['#1674E8', '#398CFF', '#8B5CF6', '#16A34A', '#F59E0B', '#DC2626', '#0EA5E9', '#A855F7', '#22C55E', '#EAB308']

type OrderRow = {
  id: string
  order_number: string
  guest_name: string
  guest_phone: string
  total: number
  discount: number | null
  status: string
  payment_method: string | null
  created_at: string
  payment_records: { status: string; amount: number | null; provider: string | null }[] | null
}

type DonutSlice = { label: string; value: number; color: string }
type TopProduct = { id: string; name: string; image: string | null; qty: number; revenue: number }

function greeting(now?: Date): string {
  const d = now ?? new Date()
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', hour12: false }).format(d))
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

function growth(current: number, previous: number): number | 'new' | null {
  if (current === 0 && previous === 0) return null
  if (previous <= 0 && current > 0) return 'new'
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

function Trend({ value }: { value: number | 'new' | null }) {
  if (value === null) return <span className="shrink-0 text-[9px] font-bold text-slate-400">—</span>
  if (value === 'new') return <span className="inline-flex shrink-0 items-center gap-0.5 text-[9px] font-extrabold text-[#16A34A]"><ArrowUpRight className="h-3 w-3" /> New</span>
  const up = value >= 0
  const Icon = value === 0 ? Minus : up ? ArrowUpRight : ArrowDownRight
  return (
    <span className={`inline-flex shrink-0 items-center gap-0.5 text-[9px] font-extrabold ${value === 0 ? 'text-slate-400' : up ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
      <Icon className="h-3 w-3" /> {up ? '+' : ''}{value}%
    </span>
  )
}

// Monotone cubic interpolation (Steffen) — smooth but never overshoots, preserves endpoints.
function monotonePath(pts: Array<{ x: number; y: number }>): string {
  const n = pts.length
  if (n === 0) return ''
  if (n === 1) return `M ${pts[0].x} ${pts[0].y}`
  if (n === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`
  const dx: number[] = [], dy: number[] = [], m: number[] = []
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1].x - pts[i].x; dy[i] = pts[i + 1].y - pts[i].y; m[i] = dy[i] / dx[i] }
  const t: number[] = [m[0]]
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) t[i] = 0
    else { const w1 = 2 * dx[i] + dx[i - 1], w2 = dx[i] + 2 * dx[i - 1]; t[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]) }
  }
  t[n - 1] = m[n - 2]
  let d = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += ` C ${(pts[i].x + h).toFixed(1)} ${(pts[i].y + t[i] * h).toFixed(1)}, ${(pts[i + 1].x - h).toFixed(1)} ${(pts[i + 1].y - t[i + 1] * h).toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`
  }
  return d
}

// Nice round scale max for chart y-axis (0, 250K, 500K, 1M...).
function niceMax(max: number): number {
  if (max <= 0) return 1000
  const magnitude = Math.pow(10, Math.floor(Math.log10(max)))
  const scaled = max / magnitude
  let nice: number
  if (scaled <= 1.5) nice = 1
  else if (scaled <= 2.5) nice = 2
  else if (scaled <= 4) nice = 4
  else if (scaled <= 7) nice = 5
  else nice = 10
  return nice * magnitude
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const w = 96, h = 28
  if (!data.length) return <div style={{ width: w, height: h }} />
  const max = Math.max(1, ...data)
  const min = Math.min(...data)
  const span = Math.max(1, max - min)
  const step = data.length > 1 ? w / (data.length - 1) : w
  // Map to a band that keeps the line clearly visible (not glued to the bottom border).
  const pts = data.map((v, i) => ({ x: i * step, y: h - 6 - ((v - min) / span) * (h - 12) }))
  const line = monotonePath(pts)
  const area = `${line} L ${w} ${h} L 0 ${h} Z`
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" className="max-w-full overflow-visible">
      <path d={area} fill={color} opacity="0.10" />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function MetricCard({ title, value, growthValue, spark, color, icon: Icon, to, caption }: {
  title: string; value: string; growthValue: number | 'new' | null; spark: number[]; color: string;
  icon: LucideIcon; to: string; caption?: string;
}) {
  return (
    <div className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white p-3 shadow-sm transition hover:shadow-md">
      <div className="flex items-center justify-between gap-1">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full" style={{ backgroundColor: `${color}1A` }}>
          <Icon className="h-4 w-4" style={{ color }} />
        </span>
        <Trend value={growthValue} />
      </div>
      <p className="mt-2 truncate text-[10px] font-extrabold uppercase tracking-wider text-muted">{title}</p>
      <p className="mt-0.5 truncate font-display text-lg font-black text-[#101828] sm:text-xl">{value}</p>
      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
        <span className="min-w-0 truncate text-[9px] text-slate-400">{caption}</span>
        <span className="shrink-0"><Sparkline data={spark} color={color} /></span>
      </div>
      <NavButton label={`Open ${title}`} to={to} variant="ghost" size="sm" className="mt-2 w-full" />
    </div>
  )
}

function LineChart({ labels, current, previous, currentOrders, basis }: { labels: string[]; current: number[]; previous: number[]; currentOrders: number[]; basis?: 'verified' | 'order_value' }) {
  const w = 720, h = 200, padL = 44, padR = 10, padT = 10, axisH = 20
  const innerW = w - padL - padR, innerH = h - padT - padT - axisH
  const all = [...current, ...previous]
  const rawMax = Math.max(1, ...all)
  const max = niceMax(rawMax)
  const n = current.length
  const step = n > 1 ? innerW / (n - 1) : 0
  const x = (i: number) => padL + i * step
  const y = (v: number) => padT + innerH - (v / max) * innerH
  const curPts = current.map((v, i) => ({ x: x(i), y: y(v) }))
  const prevPts = previous.map((v, i) => ({ x: x(i), y: y(v) }))
  const curLine = monotonePath(curPts)
  const prevLine = monotonePath(prevPts)
  const baseY = padT + innerH
  const area = n ? `${curLine} L ${x(n - 1).toFixed(1)} ${baseY} L ${padL} ${baseY} Z` : ''
  const [hover, setHover] = useState<number | null>(null)
  const yTicks = [0, 0.25, 0.5, 0.75, 1]
  const fmtTick = (v: number) => v >= 1000 ? `${Math.round(v / 1000)}K` : String(Math.round(v))

  if (!n) return <div className="flex h-[200px] items-center justify-center text-xs text-slate-400">No sales in this period yet.</div>

  // Text summary for accessibility.
  const totalCurrent = current.reduce((a, b) => a + b, 0)
  const totalPrevious = previous.reduce((a, b) => a + b, 0)
  const totalOrders = currentOrders.reduce((a, b) => a + b, 0)

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[200px] w-full" preserveAspectRatio="none" role="img" aria-label="Sales performance">
        <title>Sales performance over the selected period</title>
        <desc>{totalOrders} orders, {formatKES(totalCurrent)} verified sales vs {formatKES(totalPrevious)} in the previous period.</desc>
        <defs>
          <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1674E8" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#1674E8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {yTicks.map((g) => {
          const val = max * g
          return (
            <>
              <line key={`g${g}`} x1={padL} x2={w - padR} y1={padT + innerH * g} y2={padT + innerH * g} stroke="#E5EAF2" strokeWidth="1" />
              <text key={`y${g}`} x={padL - 10} y={padT + innerH * g + 3} textAnchor="end" fontSize="9" fill="#94A3B8" fontWeight="600">{fmtTick(val)}</text>
            </>
          )
        })}
        <path d={area} fill="url(#salesFill)" />
        {n > 1 && <path d={prevLine} fill="none" stroke="#398CFF" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />}
        <path d={curLine} fill="none" stroke="#1674E8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={baseY} stroke="#1674E8" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(current[hover])} r="4" fill="#1674E8" stroke="#fff" strokeWidth="2" />
          </g>
        )}
        {labels.map((lb, i) =>
          i % Math.max(1, Math.ceil(n / 5)) === 0 || i === n - 1 ? (
            <text key={`t${i}`} x={x(i)} y={h - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="9" fill="#94A3B8" fontWeight="700">{lb}</text>
          ) : null,
        )}
        <rect x={padL} y={padT} width={innerW} height={innerH} fill="transparent"
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const rel = (e.clientX - r.left) / r.width
            const idx = Math.round(rel * (n - 1))
            setHover(idx >= 0 && idx < n ? idx : null)
          }}
        />
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute rounded-lg border border-[#374151] bg-[#1F2937] px-2.5 py-1.5 text-[11px] shadow-xl" style={{ left: `${(x(hover) / w) * 100}%`, top: 8 }}>
          <p className="font-bold text-white">{labels[hover]}</p>
          <p className="text-[#398CFF]">Sales: {formatKES(current[hover])}</p>
          <p className="text-[#101828]/70">Orders: {currentOrders[hover]}</p>
        </div>
      )}
      <p className="mt-2 text-[11px] text-slate-500 text-center">{basis === 'verified' ? 'Verified sales only' : 'Placed-order value (no verified sales yet)'}</p>
    </div>
  )
}

function Donut({ slices, centerValue, centerLabel }: { slices: DonutSlice[]; centerValue: string; centerLabel: string }) {
  const total = slices.reduce((s, d) => s + d.value, 0)
  const r = 62, circ = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="flex min-w-0 flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative shrink-0">
        <svg viewBox="0 0 160 160" className="h-32 w-32" role="img" aria-label={centerLabel}>
          <circle cx="80" cy="80" r={r} fill="none" stroke="#F0F3F8" strokeWidth="18" />
          {total > 0 && slices.map((s, i) => {
            const len = (s.value / total) * circ
            const dash = `${len} ${circ - len}`
            const el = <circle key={i} cx="80" cy="80" r={r} fill="none" stroke={s.color} strokeWidth="18" strokeDasharray={dash} strokeDashoffset={-offset} transform="rotate(-90 80 80)" />
            offset += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] font-bold uppercase text-slate-400">{centerLabel}</span>
          <span className="font-display text-sm font-black text-[#101828]">{centerValue}</span>
        </div>
      </div>
      <div className="w-full min-w-0 space-y-1.5">
        {total === 0 ? (
          <p className="text-xs text-slate-400">No data in this period.</p>
        ) : (
          slices.slice(0, 6).map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="min-w-0 flex-1 truncate font-semibold text-[#101828]">{s.label}</span>
              <span className="shrink-0 font-bold text-muted">{Math.round((s.value / total) * 100)}%</span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// Skeleton placeholders shown while data loads.
function Skeleton({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`animate-pulse rounded-lg bg-[#F0F3F8] ${className}`} style={style} />
  )
}

function SkeletonLine({ className = '', w = '60%', h = '10' }: { className?: string; w?: string; h?: string }) {
  return <Skeleton className={className} style={{ height: h, width: w }} />
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    delivered: 'bg-[#16A34A]/10 text-[#16A34A]',
    paid: 'bg-[#16A34A]/10 text-[#16A34A]',
    processing: 'bg-[#1674E8]/10 text-[#1674E8]',
    ready_for_delivery: 'bg-[#1674E8]/10 text-[#1674E8]',
    dispatched: 'bg-[#8B5CF6]/10 text-[#8B5CF6]',
    pending: 'bg-[#F59E0B]/10 text-[#F59E0B]',
    awaiting_payment: 'bg-[#F59E0B]/10 text-[#F59E0B]',
    awaiting_supplier_confirmation: 'bg-[#F59E0B]/10 text-[#F59E0B]',
    cancelled: 'bg-[#DC2626]/10 text-[#DC2626]',
    refunded: 'bg-[#DC2626]/10 text-[#DC2626]',
    failed: 'bg-[#DC2626]/10 text-[#DC2626]',
  }
  return <span className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${map[status] || 'bg-slate-100 text-slate-500'}`}>{status.replace(/_/g, ' ')}</span>
}

// Loading skeletons shown while dashboard data loads.
function LoadingDashboard() {
  return (
    <div className="space-y-4">
      {/* Greeting skeleton */}
      <div className="min-w-0">
        <SkeletonLine w="40%" />
        <SkeletonLine w="70%" h="8" />
      </div>

      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl border border-line bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-1 mb-2">
              <Skeleton style={{ height: 8, width: 8 }} className="rounded-full" />
              <SkeletonLine w="30%" />
            </div>
            <SkeletonLine w="60%" className="mt-4" h="18" />
            <div className="mt-6 flex items-end justify-between gap-2 pt-1">
              <SkeletonLine w="40%" h="10" />
              <Skeleton style={{ height: 28, width: 96 }} />
            </div>
          </div>
        ))}
      </div>

      {/* Chart + Activity skeleton */}
      <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <SkeletonLine w="100%" className="mb-2" />
          <Skeleton style={{ height: 200, width: 'full' }} />
        </section>
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <SkeletonLine w="60%" className="mb-3" />
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg px-2 py-1.5 bg-slate-50/50">
              <Skeleton style={{ height: 8, width: 8 }} className="rounded-full" />
              <div className="min-w-0 flex-1">
                <SkeletonLine w="50%" />
                <SkeletonLine w="80%" h="8" className="mt-1" />
              </div>
              <SkeletonLine w="20%" h="10" />
            </div>
          ))}
        </section>
      </div>

      {/* Three cards row skeleton */}
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <section key={i} className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
            <SkeletonLine w="60%" className="mb-2" />
            <Skeleton style={{ height: 120, width: 'full' }} />
          </section>
        ))}
      </div>

      {/* Goals + CTA + Recent Orders skeleton */}
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm lg:col-span-2">
          <SkeletonLine w="60%" className="mb-3" />
          {[1, 2].map((i) => (
            <div key={i} className="mb-3">
              <SkeletonLine w="70%" className="mb-1" />
              <Skeleton style={{ height: 4, width: 'full' }} className="w-3/4" />
            </div>
          ))}
        </section>
        <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#1674E8] to-[#0958D9] p-4 text-white shadow-sm">
          <Skeleton style={{ height: 64, width: 64 }} className="rounded-full" />
          <SkeletonLine w="60%" className="mt-2" />
          <SkeletonLine w="80%" h="8" className="mt-1 text-white/90" />
          <SkeletonLine w="40%" h="36" className="mt-4" />
        </section>
        <section className="mt-4 rounded-xl border border-line bg-white p-3 shadow-sm">
          <SkeletonLine w="50%" className="mb-3" />
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg px-2 py-2 bg-slate-50/50">
              <Skeleton style={{ height: 8, width: 8 }} className="rounded-lg" />
              <div className="min-w-0 flex-1">
                <SkeletonLine w="40%" />
                <SkeletonLine w="70%" h="8" className="mt-1" />
              </div>
              <SkeletonLine w="20%" h="12" />
              <SkeletonLine w="25%" h="10" />
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const { user } = useAuthStore()
  const isOwner = user?.role === 'owner'
  const canViewSales = user?.role === 'owner' || user?.role === 'manager' || user?.role === 'sales_assistant'
  const navigate = useNavigate()
  const navigateTo = (to: string) => navigate(to)

  const [period, setPeriod] = useState<Period>('30D')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [currentGreeting, setCurrentGreeting] = useState(greeting())
  const [currentDate, setCurrentDate] = useState(() => {
    const d = new Date()
    return new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d)
  })

  // Keep the greeting and date current even if the dashboard stays open across time boundaries.
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentGreeting(greeting())
      setCurrentDate(new Intl.DateTimeFormat('en-KE', { timeZone: 'Africa/Nairobi', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()))
    }, 60000)
    return () => clearInterval(timer)
  }, [])

  const [metrics, setMetrics] = useState({
    todaySales: 0, todayOrders: 0, monthSales: 0, monthNetSales: 0, completedOrders: 0,
    todaySalesPrev: 0, todayOrdersPrev: 0, monthSalesPrev: 0, monthNetPrev: 0,
  })
  const [series, setSeries] = useState<{ labels: string[]; current: number[]; previous: number[]; currentOrders: number[]; basis: 'verified' | 'order_value' }>({ labels: [], current: [], previous: [], currentOrders: [], basis: 'verified' })
  const [sparks, setSparks] = useState<{ a: number[]; b: number[]; c: number[]; d: number[] }>({ a: [], b: [], c: [], d: [] })
  const [activity, setActivity] = useState({ newOrders: 0, paymentsAwaiting: 0, awaitingDispatch: 0, inquiries: 0, lowStock: 0, bulk: 0, returns: 0 })
  const [topProducts, setTopProducts] = useState<TopProduct[]>([])
  const [categorySlices, setCategorySlices] = useState<DonutSlice[]>([])
  const [paymentSlices, setPaymentSlices] = useState<DonutSlice[]>([])
  const [paymentOnlinePct, setPaymentOnlinePct] = useState(0)
  const [paymentSettings, setPaymentSettings] = useState<{ paybill_enabled: boolean; stk_enabled: boolean } | null>(null)
  const [recentOrders, setRecentOrders] = useState<OrderRow[]>([])
  const [goals, setGoals] = useState<{ revenueTarget: number | null; ordersTarget: number | null }>({ revenueTarget: null, ordersTarget: null })
  const [editingGoals, setEditingGoals] = useState(false)
  const [savingGoals, setSavingGoals] = useState(false)
  const [editRev, setEditRev] = useState('')
  const [editOrd, setEditOrd] = useState('')

  const days = PERIOD_DAYS[period]

  const load = async () => {
    let supabase: ReturnType<typeof getSupabase>
    try { supabase = getSupabase() } catch { setMessage('Dashboard unavailable: store database not configured.'); setLoading(false); return }
    setLoading(true)
    setMessage(null)
    try {
      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
      const prevDay = new Date(todayStart); prevDay.setDate(prevDay.getDate() - 1)
      const periodStart = new Date(todayStart); periodStart.setDate(periodStart.getDate() - (days - 1))
      const prevPeriodStart = new Date(periodStart); prevPeriodStart.setDate(prevPeriodStart.getDate() - days)

      const [ordersRes, invRes, catRes, prodRes, inqRes, bulkRes, retRes, refundRes, settingsRes, paymentSettingsRes, imgRes] = await Promise.all([
        supabase.from('orders').select('id, order_number, guest_name, guest_phone, total, discount, status, payment_method, created_at, payment_records(status, amount, provider)').order('created_at', { ascending: false }),
        supabase.from('inventory_balances').select('product_id, owned_qty, reserved_qty, reorder_level, products!inner(deleted_at, publication_status)'),
        supabase.from('categories').select('id, name, slug, parent_id'),
        supabase.from('products').select('id, name, category_id, deleted_at'),
        supabase.from('customer_inquiries').select('id', { count: 'exact', head: true }).in('status', ['new', 'open', 'in_progress']),
        supabase.from('bulk_enquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
        supabase.from('returns').select('id', { count: 'exact', head: true }).eq('status', 'requested'),
        supabase.from('refunds').select('id', { count: 'exact', head: true }).in('status', ['pending_review', 'approved', 'awaiting_payment', 'processing']),
        supabase.from('business_settings').select('key, value'),
        supabase.from('payment_settings').select('paybill_enabled, stk_enabled').eq('id', 1).maybeSingle(),
        supabase.from('product_images').select('product_id, url, is_primary, sort_order'),
      ])
      if (ordersRes.error) throw ordersRes.error

      const orders = (ordersRes.data ?? []) as unknown as OrderRow[]
      const categories = (catRes.data ?? []) as Array<{ id: string; name: string; slug: string; parent_id: string | null }>
      const products = (prodRes.data ?? []) as Array<{ id: string; name: string; category_id: string | null; deleted_at: string | null }>
      const settingsMap = new Map<string, string>((settingsRes.data ?? []).map((s: any) => [s.key, s.value]))
      const psData = (paymentSettingsRes.data as { paybill_enabled?: boolean; stk_enabled?: boolean } | null) ?? {}

      const isPaid = (o: OrderRow) => o.status !== 'refunded' && (o.payment_records ?? []).some((p) => p.status === 'confirmed')
      const isCounted = (o: OrderRow) => !['cancelled', 'refunded'].includes(o.status)
      const sum = (list: OrderRow[], fn: (o: OrderRow) => number) => list.reduce((s, o) => s + fn(o), 0)
      const totalOf = (o: OrderRow) => Number(o.total || 0)
      const netOf = (o: OrderRow) => Math.max(0, Number(o.total || 0) - Number(o.discount || 0))

      const todayOrders = orders.filter((o) => new Date(o.created_at) >= todayStart && isCounted(o))
      const monthOrders = orders.filter((o) => new Date(o.created_at) >= monthStart && isCounted(o))
      const todayOrdersPrev = orders.filter((o) => new Date(o.created_at) >= prevDay && new Date(o.created_at) < todayStart && isCounted(o))
      const monthOrdersPrev = orders.filter((o) => {
        const d = new Date(o.created_at)
        const pmStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
        return d >= pmStart && d < monthStart && isCounted(o)
      })

      // Verified sales only (confirmed payments); Pay-on-Delivery stays unpaid until verified.
      const todaySales = sum(todayOrders.filter(isPaid), totalOf)
      const monthSales = sum(monthOrders.filter(isPaid), totalOf)
      const monthNetSales = sum(monthOrders.filter(isPaid), netOf)
      const completedOrders = monthOrders.filter((o) => o.status === 'delivered').length

      // Verified-sales daily series (current vs previous period).
      const labels: string[] = []
      const current: number[] = []
      const previous: number[] = []
      const orderCounts: number[] = []
      const orderValues: number[] = []
      const prevOrderValues: number[] = []
      const dayMs = 86400000
      for (let i = 0; i < days; i++) {
        const d = new Date(periodStart.getTime() + i * dayMs)
        labels.push(d.toLocaleDateString('en-KE', { month: 'short', day: 'numeric' }))
        current.push(0)
        previous.push(0)
        orderCounts.push(0)
        orderValues.push(0)
        prevOrderValues.push(0)
      }
      const idxOf = (t: number) => Math.round((t - periodStart.getTime()) / dayMs)
      const prevIdxOf = (t: number) => Math.round((t - prevPeriodStart.getTime()) / dayMs)
      orders.forEach((o) => {
        const t = new Date(o.created_at).getTime()
        const ci = idxOf(t)
        if (ci >= 0 && ci < days && isCounted(o)) { orderCounts[ci] += 1; orderValues[ci] += totalOf(o) }
        const pi = prevIdxOf(t)
        if (pi >= 0 && pi < days && isCounted(o)) prevOrderValues[pi] += totalOf(o)
        if (isPaid(o)) {
          if (ci >= 0 && ci < days) current[ci] += totalOf(o)
          if (pi >= 0 && pi < days) previous[pi] += totalOf(o)
        }
      })

      // Order items for the current period (top products + category donut) — verified sales only.
      const periodOrders = orders.filter((o) => isPaid(o) && new Date(o.created_at) >= periodStart)
      const periodIds = periodOrders.map((o) => o.id)
      let items: Array<{ product_id: string | null; product_name: string; quantity: number; line_total: number }> = []
      if (periodIds.length) {
        const { data } = await supabase.from('order_items').select('product_id, product_name, quantity, line_total').in('order_id', periodIds)
        items = (data ?? []) as any
      }
      const prodMap = new Map(products.map((p) => [p.id, p]))
      const catMap = new Map(categories.map((c) => [c.id, c]))
      // Primary image per product.
      const imgMap = new Map<string, string>()
      ;(imgRes.data ?? []).forEach((r: any) => {
        const cur = imgMap.get(r.product_id)
        if (!cur || r.is_primary) imgMap.set(r.product_id, r.url)
      })
      const topMap = new Map<string, TopProduct>()
      const catTotals = new Map<string, number>()
      items.forEach((it) => {
        const key = it.product_id || it.product_name
        if (!topMap.has(key)) topMap.set(key, { id: it.product_id || key, name: it.product_name, image: it.product_id ? imgMap.get(it.product_id) || null : null, qty: 0, revenue: 0 })
        const t = topMap.get(key)!
        t.qty += Number(it.quantity || 0)
        t.revenue += Number(it.line_total || 0)
        const prod = it.product_id ? prodMap.get(it.product_id) : undefined
        let cat = prod?.category_id ? catMap.get(prod.category_id) : undefined
        if (cat?.parent_id) cat = catMap.get(cat.parent_id) ?? cat
        const catName = cat?.name || 'Uncategorised'
        catTotals.set(catName, (catTotals.get(catName) || 0) + Number(it.line_total || 0))
      })
      setTopProducts([...topMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5))
      setCategorySlices([...catTotals.entries()].map(([label, value], i) => ({ label, value, color: DONUT_COLORS[i % DONUT_COLORS.length] })).sort((a, b) => b.value - a.value))

      // Payment methods donut — verified payments only, filtered by enabled methods.
      const payTotals = new Map<string, number>()
      orders.filter(isPaid).forEach((o) => {
        const m = o.payment_method || 'other'
        // Only count methods that are enabled in payment settings.
        if (m === 'mpesa_paybill' && paymentSettings?.paybill_enabled !== true) return
        if (m === 'cash_on_delivery') { /* COD always available */ }
        if (m === 'manual' && paymentSettings?.stk_enabled !== true) return
        payTotals.set(m, (payTotals.get(m) || 0) + totalOf(o))
      })
      const PAY_LABEL: Record<string, string> = { mpesa_paybill: 'M-PESA STK Push', cash_on_delivery: 'Cash on Delivery', manual: 'Card or Bank', other: 'Other' }
      const payEntries = [...payTotals.entries()].map(([m, value], i) => ({ label: PAY_LABEL[m] || m, value, color: DONUT_COLORS[i % DONUT_COLORS.length] })).sort((a, b) => b.value - a.value)
      setPaymentSlices(payEntries)
      const payTotal = payEntries.reduce((s, d) => s + d.value, 0)
      const payOnline = payEntries.filter((d) => d.label === 'M-PESA STK Push' || d.label === 'Card or Bank').reduce((s, d) => s + d.value, 0)
      setPaymentOnlinePct(payTotal > 0 ? Math.round((payOnline / payTotal) * 100) : 0)

      // Low stock: owned_available <= reorder_level, counting only live published products
      // (excludes draft/archived/deleted rows that previously inflated the count to ~777).
      const lowStock = (invRes.data ?? []).filter((r: any) => {
        const p = r.products
        const live = p && p.deleted_at === null && p.publication_status === 'published'
        return live && Math.max(0, (r.owned_qty || 0) - (r.reserved_qty || 0)) <= (r.reorder_level ?? 1)
      }).length

      setMetrics({
        todaySales, todayOrders: todayOrders.length, monthSales, monthNetSales, completedOrders,
        todaySalesPrev: sum(todayOrdersPrev.filter(isPaid), totalOf), todayOrdersPrev: todayOrdersPrev.length,
        monthSalesPrev: sum(monthOrdersPrev.filter(isPaid), totalOf),
        monthNetPrev: sum(monthOrdersPrev.filter(isPaid), netOf),
      })
      // Chart basis: verified sales when any exist; otherwise real placed-order value
      // so the curve reflects actual store activity (never fabricated).
      const hasVerified = current.some((v) => v > 0)
      setSeries(hasVerified
        ? { labels, current, previous, currentOrders: orderCounts, basis: 'verified' }
        : { labels, current: orderValues, previous: prevOrderValues, currentOrders: orderCounts, basis: 'order_value' })
      // Real sparkline data. Sales cards use the daily order-value trend (real, non-zero);
      // orders card uses daily order counts. No fabricated points.
      const tail = (arr: number[]) => arr.slice(-12)
      setSparks({ a: tail(orderValues), b: tail(orderCounts), c: tail(orderValues), d: tail(orderValues) })
      setActivity({
        newOrders: orders.filter((o) => ['pending', 'awaiting_supplier_confirmation'].includes(o.status)).length,
        paymentsAwaiting: orders.filter((o) => !(o.payment_records ?? []).some((p) => p.status === 'confirmed')).length,
        awaitingDispatch: orders.filter((o) => ['processing', 'ready_for_delivery'].includes(o.status)).length,
        inquiries: inqRes.count ?? 0,
        lowStock,
        bulk: bulkRes.count ?? 0,
        returns: (retRes.count ?? 0) + (refundRes.count ?? 0),
      })
      setRecentOrders(orders.slice(0, 5))

      const revTarget = Number(settingsMap.get('monthly_revenue_target') || '')
      const ordTarget = Number(settingsMap.get('monthly_orders_target') || '')
      setGoals({ revenueTarget: revTarget > 0 ? revTarget : null, ordersTarget: ordTarget > 0 ? ordTarget : null })
      setPaymentSettings({ paybill_enabled: !!psData.paybill_enabled, stk_enabled: !!psData.stk_enabled })
      setLastUpdated(new Date())
    } catch (e: any) {
      setMessage(`Error loading dashboard: ${e.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [period])

  const exportCsv = () => {
    downloadCsv(`OREMITECH_sales_${new Date().toISOString().slice(0, 10)}.csv`, recentOrders.map((o) => ({ order_number: o.order_number, customer: o.guest_name, total: o.total, status: o.status, created_at: o.created_at })))
    setMessage('Sales report exported as CSV.')
  }

  const monthProgress = goals.revenueTarget && goals.revenueTarget > 0 ? Math.min(100, Math.round((metrics.monthSales / goals.revenueTarget) * 100)) : null
  const ordersProgress = goals.ordersTarget && goals.ordersTarget > 0 ? Math.min(100, Math.round((metrics.completedOrders / goals.ordersTarget) * 100)) : null
  const onTrack = monthProgress !== null && monthProgress >= 100

  const saveGoals = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isOwner) return
    let supabase: ReturnType<typeof getSupabase>
    try { supabase = getSupabase() } catch { return }
    setSavingGoals(true)
    try {
      const rev = editRev.trim() ? String(Number(editRev)) : ''
      const ord = editOrd.trim() ? String(Number(editOrd)) : ''
      const { error } = await supabase.from('business_settings').upsert(
        [
          { key: 'monthly_revenue_target', value: rev },
          { key: 'monthly_orders_target', value: ord },
        ],
        { onConflict: 'key' },
      )
      if (error) throw error
      setGoals({ revenueTarget: rev ? Number(rev) : null, ordersTarget: ord ? Number(ord) : null })
      setEditingGoals(false)
      setMessage('Monthly targets saved.')
    } catch (err: any) {
      setMessage(`Could not save targets: ${err.message}`)
    } finally {
      setSavingGoals(false)
    }
  }

    return (
    <AdminLayout
      title="Dashboard Overview"
      subtitle=""
      actions={
        <>
          {canViewSales && <button type="button" onClick={exportCsv} className="btn btn-outline !h-9 gap-1.5 text-xs font-bold"><Download className="h-3.5 w-3.5" /> Export</button>}
          <button type="button" onClick={() => void load()} disabled={loading} className="btn btn-outline !h-9 gap-1.5 text-xs font-bold disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
          <button type="button" onClick={() => navigate('/admin/products/new')} className="btn btn-primary !h-9 text-xs font-bold"><Plus className="h-4 w-4" /> Add Product</button>
        </>
      }
    >
      {loading ? (
        <LoadingDashboard />
      ) : (
        <>
          {message && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-[#1674E8]/30 bg-[#1674E8]/10 p-3 text-xs font-bold text-[#1674E8]">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage(null)} className="text-slate-400 hover:text-ink">✕</button>
            </div>
          )}

      {/* Greeting */}
      <div className="mb-4 min-w-0">
        <h1 className="font-display text-2xl font-bold text-[#101828] tracking-tight">{currentGreeting}, {user?.full_name?.split(' ')[0] || 'Admin'}! <span role="img" aria-label="wave">👋</span></h1>
        <p className="mt-1 text-[11px] text-muted">{currentDate} · Here's what's happening with your store today.</p>
      </div>

      {/* Four KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard title="Today's Sales" value={canViewSales ? formatKES(metrics.todaySales) : '—'} growthValue={canViewSales ? growth(metrics.todaySales, metrics.todaySalesPrev) : null} spark={sparks.a} color="#1674E8" icon={DollarSign} to="/admin/sales-insights" caption="vs yesterday" />
        <MetricCard title="Today's Orders" value={canViewSales ? String(metrics.todayOrders) : '—'} growthValue={canViewSales ? growth(metrics.todayOrders, metrics.todayOrdersPrev) : null} spark={sparks.b} color="#16A34A" icon={ShoppingCart} to="/admin/orders" caption="vs yesterday" />
        <MetricCard title="This Month's Sales" value={canViewSales ? formatKES(metrics.monthSales) : '—'} growthValue={canViewSales ? growth(metrics.monthSales, metrics.monthSalesPrev) : null} spark={sparks.c} color="#F59E0B" icon={CalendarDays} to="/admin/sales-insights" caption="vs last month" />
        <MetricCard title="Net Sales" value={canViewSales ? formatKES(metrics.monthNetSales) : '—'} growthValue={canViewSales ? growth(metrics.monthNetSales, metrics.monthNetPrev) : null} spark={sparks.d} color="#8B5CF6" icon={Wallet} to="/admin/finance" caption="after discounts" />
      </div>

      {/* Sales performance + Business activity */}
      <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-[10px] font-bold text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-full bg-[#1674E8]" />Current</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-full bg-[#398CFF] opacity-70" style={{ borderTop: '2px dashed #398CFF', backgroundColor: 'transparent' }} />Previous</span>
            </div>
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#F5F7FB] p-0.5">
              {(Object.keys(PERIOD_DAYS) as Period[]).map((p) => (
                <button key={p} type="button" onClick={() => setPeriod(p)} className={`rounded-md px-2.5 py-1 text-[10px] font-extrabold transition ${period === p ? 'bg-[#1674E8] text-white' : 'text-muted hover:text-ink'}`}>{p}</button>
              ))}
            </div>
          </div>
          <LineChart labels={series.labels} current={series.current} previous={series.previous} currentOrders={series.currentOrders} />
        </section>

        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <h2 className="mb-2 font-display text-sm font-bold text-[#101828]">Business Activity</h2>
          <div className="space-y-0.5">
            {[
              { label: 'New Orders', sub: 'Awaiting processing', count: activity.newOrders, color: '#1674E8', icon: ShoppingCart, to: '/admin/orders?status=pending' },
              { label: 'Payments Awaiting Verification', sub: 'M-PESA and bank', count: activity.paymentsAwaiting, color: '#F59E0B', icon: CreditCard, to: '/admin/orders?status=awaiting_payment' },
              { label: 'Orders Awaiting Dispatch', sub: 'Ready to ship', count: activity.awaitingDispatch, color: '#8B5CF6', icon: Truck, to: '/admin/orders?status=processing' },
              { label: 'Customer Enquiries', sub: 'Awaiting reply', count: activity.inquiries, color: '#16A34A', icon: MessageSquare, to: '/admin/support?status=new' },
              { label: 'Low Stock Products', sub: 'Reorder needed', count: activity.lowStock, color: '#DC2626', icon: AlertTriangle, to: '/admin/inventory' },
              { label: 'Bulk Enquiries', sub: 'New requests', count: activity.bulk, color: '#EAB308', icon: Package, to: '/admin/business-enquiries' },
              { label: 'Returns & Refunds', sub: 'Needs review', count: activity.returns, color: '#6B7280', icon: RotateCcw, to: '/admin/returns' },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() => navigateTo(row.to)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 transition ${row.count === 0 ? 'text-slate-400 bg-slate-50/50' : 'hover:bg-mist'}`}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${row.count === 0 ? 'bg-slate-100' : `${row.color}1A`}`}><row.icon className={`h-4 w-4 ${row.count === 0 ? 'text-slate-400' : ''}`} style={{ color: row.count === 0 ? undefined : row.color }} /></span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-xs font-bold ${row.count === 0 ? 'text-slate-400' : 'text-[#101828]'}`}>{row.label}</p>
                  <p className={`truncate text-[10px] ${row.count === 0 ? 'text-slate-400' : 'text-slate-400'}`}>{row.sub}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${row.count === 0 ? 'text-slate-400 bg-slate-200' : 'text-white'}`} style={{ backgroundColor: row.count === 0 ? '#E5E7EB' : row.color }}>{row.count}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Third row: Top Products | Sales by Category | Payment Methods */}
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#101828]">Top Products</h2>
            <NavButton label="View all products" to="/admin/product-reports" variant="ghost" size="sm" />
          </div>
          <div className="space-y-2">
            {topProducts.length === 0 ? (
              <p className="text-xs text-slate-400">No product sales in this period.</p>
            ) : topProducts.map((p, i) => (
              <div key={i} className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#1674E8]/10 text-[10px] font-extrabold text-[#1674E8]">{i + 1}</span>
                {p.image ? (
                  <img src={p.image} alt={p.name} className="h-9 w-9 shrink-0 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F5F7FB] text-[#1674E8]"><Package className="h-4 w-4" /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#101828]">{p.name}</p>
                  <p className="text-[10px] text-slate-400">{p.qty} sold</p>
                </div>
                <span className="shrink-0 text-[11px] font-extrabold text-[#16A34A]">{formatKES(p.revenue)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#101828]">Sales by Category</h2>
            <NavButton label="View category reports" to="/admin/sales-insights" variant="ghost" size="sm" />
          </div>
          <Donut slices={categorySlices} centerLabel="Total" centerValue={formatKES(categorySlices.reduce((s, d) => s + d.value, 0))} />
        </section>

        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-[#101828]">Payment Methods</h2>
            <NavButton label="View payments" to="/admin/orders" variant="ghost" size="sm" />
          </div>
          <Donut slices={paymentSlices} centerLabel="Online" centerValue={`${paymentOnlinePct}%`} />
        </section>
      </div>

      {/* Goals + Growth */}
      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[#1674E8]" />
              <h2 className="font-display text-sm font-bold text-[#101828]">Your Goals — Monthly Progress</h2>
            </div>
            {isOwner && !editingGoals && (
              <button type="button" onClick={() => { setEditRev(goals.revenueTarget?.toString() || ''); setEditOrd(goals.ordersTarget?.toString() || ''); setEditingGoals(true) }} className="btn btn-outline !h-8 text-[10px] font-bold">Set New Goal</button>
            )}
          </div>

          {editingGoals && isOwner ? (
            <form onSubmit={saveGoals} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-[11px] font-bold text-[#101828]">
                  Monthly confirmed-sales target (KSh)
                  <input type="number" min="0" value={editRev} onChange={(e) => setEditRev(e.target.value)} placeholder="e.g. 500000" className="input mt-1 w-full text-xs" />
                </label>
                <label className="block text-[11px] font-bold text-[#101828]">
                  Monthly completed-orders target
                  <input type="number" min="0" value={editOrd} onChange={(e) => setEditOrd(e.target.value)} placeholder="e.g. 20" className="input mt-1 w-full text-xs" />
                </label>
              </div>
              <p className="text-[10px] text-slate-500">Revenue progress counts <strong>confirmed sales only</strong> (verified payments). Orders progress counts <strong>completed (delivered) valid orders</strong> this month.</p>
              <div className="flex gap-2">
                <button type="submit" disabled={savingGoals} className="btn btn-primary !h-8 text-[10px] font-bold disabled:opacity-50">{savingGoals ? 'Saving…' : 'Save targets'}</button>
                <button type="button" onClick={() => setEditingGoals(false)} className="btn btn-outline !h-8 text-[10px] font-bold">Cancel</button>
              </div>
            </form>
          ) : goals.revenueTarget === null && goals.ordersTarget === null ? (
            <p className="text-xs text-slate-400">No goals set yet.{isOwner ? ' Click “Set New Goal” to configure your targets.' : ''}</p>
          ) : (
            <div className="space-y-3">
              {goals.revenueTarget !== null && (
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold"><span className="text-[#101828]">Monthly revenue target</span><span className="text-muted">{formatKES(metrics.monthSales)} / {formatKES(goals.revenueTarget)}</span></div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0F3F8]"><div className="h-full rounded-full bg-[#1674E8]" style={{ width: `${monthProgress ?? 0}%` }} /></div>
                  <p className="mt-0.5 text-[10px] text-slate-400">{monthProgress}% completed · confirmed sales only</p>
                </div>
              )}
              {goals.ordersTarget !== null && (
                <div>
                  <div className="mb-1 flex justify-between text-[11px] font-bold"><span className="text-[#101828]">Monthly orders target</span><span className="text-muted">{metrics.completedOrders} / {goals.ordersTarget}</span></div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0F3F8]"><div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${ordersProgress ?? 0}%` }} /></div>
                  <p className="mt-0.5 text-[10px] text-slate-400">{ordersProgress}% completed · delivered orders only</p>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="relative flex flex-col justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#1674E8] to-[#0958D9] p-4 text-white shadow-sm">
          <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-8 -left-4 h-24 w-24 rounded-full bg-white/10" />
          <div className="relative">
            <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
              <g transform="rotate(45 32 32)">
                <rect x="26" y="6" width="12" height="34" rx="6" fill="#fff" opacity="0.95" />
                <circle cx="32" cy="18" r="4" fill="#1674E8" />
                <path d="M26 40 L20 52 L26 48 Z" fill="#fff" opacity="0.9" />
                <path d="M38 40 L44 52 L38 48 Z" fill="#fff" opacity="0.9" />
                <path d="M32 44 L32 58" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
              </g>
            </svg>
            <h2 className="mt-2 font-display text-lg font-black">Keep Growing Your Business!</h2>
            {goals.revenueTarget !== null ? (
              <p className="mt-1 text-xs text-white/90">You&rsquo;re at {monthProgress ?? 0}% of your monthly revenue goal.</p>
            ) : (
              <p className="mt-1 text-xs text-white/90">Set a monthly revenue goal to track your progress.</p>
            )}
          </div>
          <button type="button" onClick={() => navigateTo('/admin/sales-insights')} className="relative mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-extrabold text-[#1674E8] hover:bg-white/90 transition-colors">
            View Detailed Reports <ChevronRight className="h-4 w-4" />
          </button>
        </section>
      </div>

      {/* Recent orders */}
      <section className="mt-4 rounded-xl border border-line bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-[#101828]">Recent Orders</h2>
          <NavButton label="View all orders" to="/admin/orders" variant="ghost" size="sm" />
        </div>
        <div className="space-y-1.5">
          {recentOrders.length === 0 ? (
            <p className="text-xs text-slate-400">No orders yet.</p>
          ) : recentOrders.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => void navigateTo('/admin/orders')}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 hover:bg-mist transition-colors"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#1674E8]/10 text-[#1674E8]"><Receipt className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#101828]">#{o.order_number}</p>
                <p className="truncate text-[10px] text-slate-400">{o.guest_name} · {formatNairobi(o.created_at)}</p>
              </div>
              <span className="shrink-0 text-xs font-extrabold text-[#101828]">{formatKES(o.total)}</span>
              <StatusBadge status={o.status} />
            </button>
          ))}
        </div>
        {lastUpdated && <p className="mt-2 text-right text-[10px] text-slate-400">Last updated {lastUpdated.toLocaleTimeString('en-KE')}</p>}
      </section>

      {/* Phone layout */}
      <section className="sm:hidden space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[10px] font-bold text-muted">Last 30 Days</label>
          <button type="button" onClick={() => setPeriod('30D')} className="rounded-md border border-line bg-white px-2 py-1 text-[10px] font-extrabold">30D</button>
        </div>

        {/* KPI cards 2x2 */}
        <div className="grid grid-cols-2 gap-2.5">
          <MetricCard title="Today's Sales" value={canViewSales ? formatKES(metrics.todaySales) : '—'} growthValue={canViewSales ? growth(metrics.todaySales, metrics.todaySalesPrev) : null} spark={sparks.a} color="#1674E8" icon={DollarSign} to="/admin/sales-insights" caption="vs yesterday" />
          <MetricCard title="Today's Orders" value={canViewSales ? String(metrics.todayOrders) : '—'} growthValue={canViewSales ? growth(metrics.todayOrders, metrics.todayOrdersPrev) : null} spark={sparks.b} color="#16A34A" icon={ShoppingCart} to="/admin/orders" caption="vs yesterday" />
          <MetricCard title="Month Sales" value={canViewSales ? formatKES(metrics.monthSales) : '—'} growthValue={canViewSales ? growth(metrics.monthSales, metrics.monthSalesPrev) : null} spark={sparks.c} color="#F59E0B" icon={CalendarDays} to="/admin/sales-insights" caption="vs last month" />
          <MetricCard title="Net Sales" value={canViewSales ? formatKES(metrics.monthNetSales) : '—'} growthValue={canViewSales ? growth(metrics.monthNetSales, metrics.monthNetPrev) : null} spark={sparks.d} color="#8B5CF6" icon={Wallet} to="/admin/finance" caption="after discounts" />
        </div>

        {/* Sales trend chart */}
        <section className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#101828]">Sales Trend</h2>
            <div className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#F5F7FB] p-0.5">
              {(Object.keys(PERIOD_DAYS) as Period[]).map((p) => (
                <button key={p} type="button" onClick={() => setPeriod(p)} className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold transition ${period === p ? 'bg-[#1674E8] text-white' : 'text-muted hover:text-ink'}`}>{p}</button>
              ))}
            </div>
          </div>
          <LineChart labels={series.labels} current={series.current} previous={series.previous} currentOrders={series.currentOrders} />
        </section>

        {/* Quick Actions */}
        <section className="rounded-xl border border-line bg-white p-3 shadow-sm">
          <h2 className="mb-3 font-display text-sm font-bold text-[#101828]">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => navigateTo('/admin/orders')} className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-line bg-white p-2.5 text-xs font-bold text-[#101828] hover:bg-mist transition-colors"><ShoppingCart className="h-4 w-4" /> View Orders</button>
            <button type="button" onClick={() => navigateTo('/admin/products/new')} className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-line bg-white p-2.5 text-xs font-bold text-[#101828] hover:bg-mist transition-colors"><Plus className="h-4 w-4" /> Add Product</button>
            <button type="button" onClick={() => navigateTo('/admin/inventory')} className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-line bg-white p-2.5 text-xs font-bold text-[#101828] hover:bg-mist transition-colors"><Boxes className="h-4 w-4" /> Check Stock</button>
            <button type="button" onClick={() => navigateTo('/admin/sales-insights')} className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-line bg-white p-2.5 text-xs font-bold text-[#101828] hover:bg-mist transition-colors"><BarChart3 className="h-4 w-4" /> View Reports</button>
          </div>
        </section>
      </section>
        </>
      )}
    </AdminLayout>
  )
}