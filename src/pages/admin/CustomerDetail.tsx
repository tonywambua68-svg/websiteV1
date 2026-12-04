import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import {
  ShoppingBag, FileText, MessageSquare, RotateCcw, Clock, User, Mail, Phone, Calendar, ChevronRight, Eye, RefreshCw
} from 'lucide-react'

const norm = (v: string | null | undefined) => (v || '').trim().toLowerCase()
const digits = (v: string | null | undefined) => (v || '').replace(/\D/g, '')

interface CustOrder {
  id: string
  order_number: string
  customer_id: string | null
  guest_email: string | null
  guest_phone: string | null
  status: string
  total: number
  created_at: string
  order_items?: any[]
  payment_records?: any[]
}

interface CustInvoice {
  id: string
  invoice_number: string
  order_id: string
  order_number?: string
  status: string
  payment_status: string
  total: number
  amount_paid: number
  issued_at: string
  orders?: { order_number: string } | null
}

interface CustInquiry {
  id: string
  name: string
  email: string | null
  phone: string | null
  message: string
  status: string
  created_at: string
}

interface CustReturn {
  id: string
  reference: string | null
  order_id: string
  order_number?: string
  status: string
  reason_category: string | null
  preferred_resolution: string | null
  created_at: string
  orders?: { order_number: string } | null
}

export default function CustomerDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [customer, setCustomer] = useState<any>(null)
  const [orders, setOrders] = useState<CustOrder[]>([])
  const [invoices, setInvoices] = useState<CustInvoice[]>([])
  const [inquiries, setInquiries] = useState<CustInquiry[]>([])
  const [returns, setReturns] = useState<CustReturn[]>([])
  const [tab, setTab] = useState<'overview' | 'orders' | 'invoices' | 'support' | 'returns' | 'activity'>('overview')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    loadCustomer()
  }, [id])

  const loadCustomer = async () => {
    const supabase = getSupabase()
    if (!supabase) { setMessage('Database not configured.'); setLoading(false); return }
    setLoading(true)
    try {
      const { data: cust } = await supabase.from('customers').select('*').eq('id', id).maybeSingle()
      if (!cust) { setMessage('Customer not found.'); setLoading(false); return }
      setCustomer(cust)

      // Fetch orders linked by customer_id OR by matching email/phone
      const { data: allOrders } = await supabase
        .from('orders')
        .select('*, order_items(*), payment_records(*)')
        .order('created_at', { ascending: false })
      const linkedOrders = (allOrders || []).filter((o: any) =>
        o.customer_id === id ||
        (cust.email && norm(o.guest_email) === norm(cust.email)) ||
        (cust.phone && digits(o.guest_phone) === digits(cust.phone))
      )
      setOrders(linkedOrders)

      // Fetch invoices for these orders
      const orderIds = linkedOrders.map((o: any) => o.id)
      const { data: allInvoices } = await supabase
        .from('invoices')
        .select('*, orders(order_number)')
        .order('issued_at', { ascending: false })
      const linkedInvoices = (allInvoices || []).filter((inv: any) =>
        orderIds.includes(inv.order_id) || inv.customer_id === id
      )
      setInvoices(linkedInvoices)

      // Fetch inquiries linked by email/phone
      const { data: allInquiries } = await supabase
        .from('customer_inquiries')
        .select('*')
        .order('created_at', { ascending: false })
      const linkedInquiries = (allInquiries || []).filter((inq: any) =>
        (cust.email && norm(inq.email) === norm(cust.email)) ||
        (cust.phone && digits(inq.phone) === digits(cust.phone))
      )
      setInquiries(linkedInquiries)

      // Fetch returns for these orders
      const { data: allReturns } = await supabase
        .from('returns')
        .select('*, orders(order_number)')
        .order('created_at', { ascending: false })
      const linkedReturns = (allReturns || []).filter((ret: any) =>
        orderIds.includes(ret.order_id)
      )
      setReturns(linkedReturns)
    } catch (err: any) {
      setMessage(`Could not load customer: ${err.message || 'check the database connection.'}`)
    } finally {
      setLoading(false)
    }
  }

  const totalOrders = orders.length
  const totalSpent = orders.reduce((s, o) => s + Number(o.total || 0), 0)
  const totalVerified = orders.reduce((s, o) => {
    const confirmed = o.payment_records?.some((p: any) => p.status === 'confirmed')
    return confirmed ? s + Number(o.total || 0) : s
  }, 0)
  const outstanding = orders.reduce((s, o) => {
    const confirmed = o.payment_records?.some((p: any) => p.status === 'confirmed')
    return confirmed ? s : s + Number(o.total || 0)
  }, 0)
  const totalRefunds = returns.reduce((s, r) => s, 0)

  const goToOrder = (orderId: string) => navigate(`/admin/orders/${orderId}`)
  const goToInvoice = (invoiceId: string) => navigate(`/admin/invoices/${invoiceId}`)

  if (loading) {
    return (
      <AdminLayout title="Customer Details" subtitle="Loading customer…">
        <div className="p-8 text-center text-muted">Loading customer details…</div>
      </AdminLayout>
    )
  }

  if (!customer) {
    return (
      <AdminLayout title="Customer Details" subtitle="Customer not found.">
        <div className="p-8 text-center text-muted">{message || 'Customer not found.'}</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout title={customer.full_name} subtitle={`${totalOrders} orders · ${formatKES(totalSpent)} total`}>
      <nav className="mb-4 flex gap-1 overflow-x-auto pb-2 scrollbar-hide">
        <button type="button" onClick={() => navigate('/admin/customers')} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-muted hover:bg-mist transition-colors">
          <ChevronRight className="h-3 w-3" /> Back to Customers
        </button>
      </nav>

      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">✕</button>
        </div>
      )}

      {/* Customer Header */}
      <section className="mb-6 rounded-xl border border-line bg-card p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-lg font-bold text-ink">{customer.full_name}</h1>
            <div className="mt-1 space-y-0.5 text-sm text-muted">
              <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{customer.email || 'No email'}</p>
              <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{customer.phone || 'No phone'}</p>
              <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />Registered {new Date(customer.created_at).toLocaleDateString('en-KE')}</p>
              {customer.user_id && (
                <p className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" />Registered account</p>
              )}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <div className="rounded-xl border border-line bg-card p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Orders</p>
              <p className="font-display text-xl font-bold text-ink">{totalOrders}</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Spent</p>
              <p className="font-display text-xl font-bold text-ink">{formatKES(totalSpent)}</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Verified Payments</p>
              <p className="font-display text-xl font-bold text-ink">{formatKES(totalVerified)}</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Outstanding</p>
              <p className="font-display text-xl font-bold text-ink">{formatKES(outstanding)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 border-b border-line">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'orders', label: 'Orders' },
          { key: 'invoices', label: 'Invoices' },
          { key: 'support', label: 'Support' },
          { key: 'returns', label: 'Returns & Refunds' },
          { key: 'activity', label: 'Activity History' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as 'overview' | 'orders' | 'invoices' | 'support' | 'returns' | 'activity')}
            className={`border-b-2 px-3 py-2 text-xs font-bold transition-colors ${tab === t.key ? 'border-tealdeep text-tealdeep bg-teal/5' : 'text-muted hover:text-ink hover:bg-mist/50'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-xl border border-line bg-card p-4">
              <h3 className="font-display text-sm font-bold text-ink mb-3">Customer Summary</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Name</p><p className="text-sm text-ink">{customer.full_name}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Email</p><p className="text-sm text-ink">{customer.email || '—'}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Phone</p><p className="text-sm text-ink">{customer.phone || '—'}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Registered</p><p className="text-sm text-ink">{new Date(customer.created_at).toLocaleDateString('en-KE')}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Orders</p><p className="text-sm font-bold text-ink">{totalOrders}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Total Spent</p><p className="text-sm font-bold text-ink">{formatKES(totalSpent)}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Verified Payments</p><p className="text-sm font-bold text-ink">{formatKES(totalVerified)}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted">Outstanding</p><p className="text-sm font-bold text-ink">{formatKES(outstanding)}</p></div>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-card p-4">
              <h3 className="font-display text-sm font-bold text-ink mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <button type="button" onClick={() => navigate('/admin/support')} className="w-full flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
                  <MessageSquare className="h-3.5 w-3.5" /> Open Customer Support
                </button>
                <button type="button" onClick={() => customer.phone && (window.location.href = `tel:${customer.phone}`)} className="w-full flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
                  <Phone className="h-3.5 w-3.5" /> Call Customer
                </button>
                {customer.email && (
                  <button type="button" onClick={() => window.location.href = `mailto:${customer.email}`} className="w-full flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
                    <Mail className="h-3.5 w-3.5" /> Email Customer
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="border-b border-line bg-mist p-3">
            <h2 className="font-display text-sm font-bold text-ink">Orders ({orders.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Order #</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5">Payment</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No orders.</td></tr>
                ) : orders.map((o) => (
                  <tr key={o.id} className="hover:bg-mist/40 cursor-pointer" onClick={() => goToOrder(o.id)}>
                    <td className="px-4 py-3 font-mono font-bold text-ink">#{o.order_number}</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-mist text-slate-500`}>{o.status.replace(/_/g, ' ')}</span></td>
                    <td className="px-4 py-3 text-right font-bold text-ink">{formatKES(o.total)}</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${o.payment_records?.some((p: any) => p.status === 'confirmed') ? 'bg-emerald/10 text-emerald' : 'bg-amber/10 text-amber-700'}`}>
                      {o.payment_records?.some((p: any) => p.status === 'confirmed') ? 'Verified' : 'Pending'}
                    </span></td>
                    <td className="px-4 py-3 text-muted">{formatNairobi(o.created_at)}</td>
                    <td className="px-4 py-3 text-right"><Eye className="h-3.5 w-3.5 text-muted" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'invoices' && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="border-b border-line bg-mist p-3">
            <h2 className="font-display text-sm font-bold text-ink">Invoices ({invoices.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Invoice #</th>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5">Payment Status</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoices.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No invoices.</td></tr>
                ) : invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-mist/40">
                    <td className="px-4 py-3 font-mono font-bold text-ink">{inv.invoice_number}</td>
                    <td className="px-4 py-3">#{inv.orders?.order_number || inv.order_number}</td>
                    <td className="px-4 py-3 text-right font-bold text-ink">{formatKES(inv.total)}</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${inv.payment_status === 'paid' ? 'bg-emerald/10 text-emerald' : 'bg-amber/10 text-amber-700'}`}>
                      {inv.payment_status.charAt(0).toUpperCase() + inv.payment_status.slice(1)}
                    </span></td>
                    <td className="px-4 py-3 text-muted">{formatNairobi(inv.issued_at)}</td>
                    <td className="px-4 py-3 text-right"><Eye className="h-3.5 w-3.5 text-muted" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="border-b border-line bg-mist p-3">
            <h2 className="font-display text-sm font-bold text-ink">Support Conversations ({inquiries.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-4 py-2.5">Message</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {inquiries.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-muted">No support conversations.</td></tr>
                ) : inquiries.map((inq) => (
                  <tr key={inq.id} className="hover:bg-mist/40">
                    <td className="px-4 py-3 font-mono text-muted">#{inq.id.slice(-8)}</td>
                    <td className="px-4 py-3 truncate max-w-xs">{inq.message}</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-mist text-slate-500`}>{inq.status.replace(/_/g, ' ')}</span></td>
                    <td className="px-4 py-3 text-muted">{formatNairobi(inq.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'returns' && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="border-b border-line bg-mist p-3">
            <h2 className="font-display text-sm font-bold text-ink">Returns & Refunds ({returns.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Resolution</th>
                  <th className="px-4 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {returns.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-muted">No returns or refunds.</td></tr>
                ) : returns.map((ret) => (
                  <tr key={ret.id} className="hover:bg-mist/40">
                    <td className="px-4 py-3 font-mono text-muted">{ret.reference || '—'}</td>
                    <td className="px-4 py-3">#{ret.orders?.order_number || ret.order_id}</td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-mist text-slate-500`}>{ret.status.replace(/_/g, ' ')}</span></td>
                    <td className="px-4 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${ret.preferred_resolution ? 'bg-emerald/10 text-emerald' : 'bg-mist text-slate-500'}`}>
                      {ret.preferred_resolution ? ret.preferred_resolution.replace(/_/g, ' ') : '—'}
                    </span></td>
                    <td className="px-4 py-3 text-muted">{formatNairobi(ret.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="rounded-xl border border-line bg-card p-4">
          <h2 className="font-display text-sm font-bold text-ink mb-3">Activity History</h2>
          <div className="space-y-3">
            {orders.length === 0 && inquiries.length === 0 && returns.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">No activity recorded.</p>
            ) : (
              <>
                {orders.map((o) => (
                  <div key={`order-${o.id}`} className="flex gap-3">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue/10 text-[10px] font-bold text-blue-600">
                      <ShoppingBag className="h-3 w-3" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-ink">Order #{o.order_number}</p>
                      <p className="text-[10px] text-muted">{o.status} · {formatNairobi(o.created_at)}</p>
                    </div>
                  </div>
                ))}
                {inquiries.map((inq) => (
                  <div key={`inq-${inq.id}`} className="flex gap-3">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo/10 text-[10px] font-bold text-indigo-600">
                      <MessageSquare className="h-3 w-3" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-ink">Support Inquiry</p>
                      <p className="text-[10px] text-muted">{inq.status} · {formatNairobi(inq.created_at)}</p>
                    </div>
                  </div>
                ))}
                {returns.map((ret) => (
                  <div key={`ret-${ret.id}`} className="flex gap-3">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-purple/10 text-[10px] font-bold text-purple-600">
                      <RotateCcw className="h-3 w-3" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-ink">Return {ret.reference}</p>
                      <p className="text-[10px] text-muted">{ret.status} · {formatNairobi(ret.created_at)}</p>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
