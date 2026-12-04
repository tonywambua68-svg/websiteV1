import { FormEvent, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { triggerEmailOutbox } from '@/lib/emailTrigger'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { orderStatusLabel, ORDER_STATUS_TONE } from '@/lib/orderStatus'
import {
  ShoppingCart,
  CheckCircle2,
  Clock,
  Truck,
  CreditCard,
  AlertCircle,
  Eye,
  X,
  ShieldCheck,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  Mail,
  Download,
  MoreHorizontal,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { requestInvoice, openInvoiceDownload } from '@/lib/invoice'

function StatusBadge({ status }: { status: string }) {
  const tone = ORDER_STATUS_TONE[status] || 'bg-mist text-ink'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`}>
      {orderStatusLabel(status)}
    </span>
  )
}

function SummaryCard({ title, value, icon: Icon, color }: { title: string; value: number | string; icon: React.ComponentType<{ className?: string }>; color: string }) {
  return (
    <div className="rounded-xl border border-line bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{title}</p>
          <p className="mt-1 font-display text-2xl font-black text-ink">{value}</p>
        </div>
        <div className={`grid h-12 w-12 place-items-center rounded-lg ${color}`}>
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </div>
  )
}

const STATUS_OPTIONS = [
  'all',
  'pending',
  'awaiting_supplier_confirmation',
  'confirmed',
  'awaiting_payment',
  'paid',
  'processing',
  'ready_for_delivery',
  'dispatched',
  'delivered',
  'cancelled',
  'refunded',
] as const

const STATUS_TRANSITIONS: Record<string, { next: string; label: string; variant: 'emerald' | 'outline' }> = {
  pending: { next: 'confirmed', label: 'Confirm Order', variant: 'emerald' },
  awaiting_supplier_confirmation: { next: 'confirmed', label: 'Confirm Order', variant: 'emerald' },
  confirmed: { next: 'processing', label: 'Mark Processing', variant: 'emerald' },
  paid: { next: 'processing', label: 'Mark Processing', variant: 'emerald' },
  processing: { next: 'ready_for_delivery', label: 'Ready for Delivery', variant: 'emerald' },
  ready_for_delivery: { next: 'dispatched', label: 'Mark Dispatched', variant: 'emerald' },
  dispatched: { next: 'delivered', label: 'Mark Delivered', variant: 'emerald' },
}

export default function AdminOrders() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [paymentRefCode, setPaymentRefCode] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | typeof STATUS_OPTIONS[number]>('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'created_at', direction: 'desc' })
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(20)
  const [openMenu, setOpenMenu] = useState<{ id: string; top: number; left: number } | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!openMenu) return
    const close = () => setOpenMenu(null)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [openMenu])

  const menuOrder = openMenu ? orders.find((o) => o.id === openMenu.id) ?? null : null

  // Summary stats
  const stats = useMemo(() => {
    const counts = {
      total: orders.length,
      new: orders.filter((o) => ['pending', 'awaiting_supplier_confirmation'].includes(o.status)).length,
      pendingPayment: orders.filter((o) => ['awaiting_payment', 'pending'].includes(o.status) && o.payment_method === 'mpesa_paybill').length,
      paid: orders.filter((o) => o.status === 'paid').length,
      processing: orders.filter((o) => o.status === 'processing').length,
      dispatched: orders.filter((o) => o.status === 'dispatched').length,
      delivered: orders.filter((o) => o.status === 'delivered').length,
      cancelled: orders.filter((o) => ['cancelled', 'refunded'].includes(o.status)).length,
      refunded: orders.filter((o) => o.status === 'refunded').length,
    }
    return counts
  }, [orders])

  const loadOrders = async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setOrders([])
      setMessage('Orders cannot be loaded because the store database is not configured.')
      setLoading(false)
      return []
    }

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*), order_status_history(*), payment_records(*), shipments(*)')
        .order('created_at', { ascending: false })

      if (error) throw error
      const freshOrders = data ?? []
      setOrders(freshOrders)
      setLastUpdated(new Date())
      setSelectedOrder((current: any) => current ? freshOrders.find((order: any) => order.id === current.id) ?? current : null)
      return freshOrders
    } catch (error: any) {
      setMessage(`Could not load orders: ${error?.message || 'check the database connection and your staff permissions.'}`)
      return []
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOrders()
    const timer = window.setInterval(() => { void loadOrders() }, 30000)
    return () => window.clearInterval(timer)
  }, [])

  const handleAdvanceStatus = async (orderId: string, nextStatus: string) => {
    const supabase = getSupabase()
    if (!supabase) { setMessage('Orders cannot be updated because the store database is not configured.'); return }
    try {
      const { error } = await supabase.rpc('update_order_status', {
        p_order_id: orderId,
        p_status: nextStatus,
        p_note: `Order advanced to ${nextStatus.replace(/_/g, ' ')} by staff`,
      })
      if (error) { setMessage(`Error: ${error.message}`); return }
      setMessage(`Order updated to ${nextStatus.replace(/_/g, ' ')}.`)
      triggerEmailOutbox()
      const refreshed = await loadOrders()
      setSelectedOrder(refreshed.find((order: any) => order.id === orderId) ?? null)
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    }
  }

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedOrder || !paymentRefCode.trim()) return
    const supabase = getSupabase()
    if (!supabase) { setMessage('Payments cannot be verified because the store database is not configured.'); return }
    try {
      const { error } = await supabase.rpc('record_payment', {
        p_order_id: selectedOrder.id,
        p_provider: 'manual',
        p_status: 'confirmed',
        p_reference: paymentRefCode.trim().toUpperCase(),
        p_amount: Number(paymentAmount),
      })
      if (error) { setMessage(`Error: ${error.message}`); return }
      setMessage(`M-PESA transaction ${paymentRefCode.toUpperCase()} confirmed and linked to order!`)
      triggerEmailOutbox()
      setPaymentModalOpen(false)
      setPaymentRefCode('')
      setPaymentAmount('')
      await loadOrders()
      setSelectedOrder(null)
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    }
  }

  const handleSendInvoice = async (orderId: string) => {
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.rpc('queue_order_invoice', { p_order_id: orderId })
    if (error) { setMessage(`Could not queue invoice: ${error.message}`); return }
    if (!data?.queued) { setMessage('This order has no customer email address on file.'); return }
    triggerEmailOutbox()
    setMessage(`Invoice queued for delivery to ${data.recipient}.`)
  }

  const handleDownloadInvoice = async (order: any) => {
    const phone = order.guest_phone || order.customer_phone
    if (!phone) { setMessage('No phone number on this order.'); return }
    try {
      const res = await requestInvoice({ orderNumber: order.order_number, phone })
      openInvoiceDownload(res)
    } catch (err: any) {
      setMessage(err.message || 'Invoice unavailable.')
    }
  }

  const handleSort = (key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  const getNextAction = (order: any) => {
    const transition = STATUS_TRANSITIONS[order.status]
    return transition ? { label: transition.label, nextStatus: transition.next, variant: transition.variant } : null
  }

  const canAdvance = (order: any) => {
    return !!getNextAction(order)
  }

  const hasPendingPayment = (order: any) => {
    return order.payment_method === 'mpesa_paybill' &&
      !['paid', 'delivered', 'cancelled', 'refunded'].includes(order.status) &&
      !order.payment_records?.some((p: any) => p.status === 'confirmed')
  }

  const renderActions = (ord: any) => {
    const nextAction = getNextAction(ord)
    const pendingPayment = hasPendingPayment(ord)
    const total = ord.total ?? ord.total_amount

    return (
      <td className="px-4 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          {/* View Order */}
          <button
            type="button"
            onClick={() => navigate(`/admin/orders/${ord.id}`)}
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted hover:text-teal transition-colors"
            title="View order details"
          >
            <Eye className="h-4 w-4" />
          </button>

          {/* Verify M-PESA */}
          {pendingPayment && (
            <button
              type="button"
              onClick={() => {
                setSelectedOrder(ord)
                setPaymentAmount(String(total))
                setPaymentModalOpen(true)
              }}
              className="inline-flex items-center gap-1 rounded border border-teal/40 bg-mint/50 px-2 py-1 text-[10px] font-bold text-tealdeep hover:bg-mint transition-colors"
              title="Verify M-PESA payment"
            >
              <ShieldCheck className="h-3 w-3" />
              Verify Payment
            </button>
          )}

          {/* Primary Action Button */}
          {canAdvance(ord) && (
            <button
              type="button"
              onClick={() => handleAdvanceStatus(ord.id, nextAction!.nextStatus)}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold transition-colors ${
                nextAction!.variant === 'emerald'
                  ? 'btn-emerald !h-8 text-white'
                  : 'btn-outline !h-8 text-ink'
              }`}
              title={nextAction!.label}
            >
              {nextAction!.label}
            </button>
          )}

          {/* More Actions Dropdown */}
          <div className="relative inline-block">
            <button
              type="button"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                const left = Math.max(8, Math.min(r.right - 190, window.innerWidth - 198))
                setOpenMenu(openMenu?.id === ord.id ? null : { id: ord.id, top: r.bottom + 4, left })
              }}
              className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted hover:text-teal transition-colors"
              title="More actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </td>
    )
  }

  const visibleOrders = useMemo(() => {
    let filtered = orders.filter((order) => {
      const statusMatch = statusFilter === 'all' || order.status === statusFilter
      const haystack = `${order.order_number || ''} ${order.guest_name || ''} ${order.guest_phone || ''} ${order.delivery_location || ''}`.toLowerCase()
      return statusMatch && haystack.includes(search.trim().toLowerCase())
    })

    filtered.sort((a, b) => {
      let aVal = a[sortConfig.key]
      let bVal = b[sortConfig.key]
      if (sortConfig.key === 'created_at') {
        aVal = new Date(aVal).getTime()
        bVal = new Date(bVal).getTime()
      } else if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase()
        bVal = bVal.toLowerCase()
      }
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
      return 0
    })

    return filtered
  }, [orders, statusFilter, search, sortConfig])

  const totalPages = Math.ceil(visibleOrders.length / pageSize) || 1
  if (currentPage > totalPages) setCurrentPage(totalPages)

  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return visibleOrders.slice(start, start + pageSize)
  }, [visibleOrders, currentPage])

  return (
    <AdminLayout
      title="Sales & Customer Orders"
      subtitle="Fulfill customer orders, verify genuine M-PESA references, and coordinate Kenya dispatches"
    >
      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">✕</button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Total Orders" value={stats.total} icon={ShoppingCart} color="bg-blue-500" />
        <SummaryCard title="New / Awaiting" value={stats.new} icon={Clock} color="bg-amber-500" />
        <SummaryCard title="Pending Payment" value={stats.pendingPayment} icon={CreditCard} color="bg-orange-500" />
        <SummaryCard title="Paid" value={stats.paid} icon={CheckCircle2} color="bg-emerald-500" />
        <SummaryCard title="Processing" value={stats.processing} icon={Package} color="bg-purple-500" />
        <SummaryCard title="Dispatched" value={stats.dispatched} icon={Truck} color="bg-indigo-500" />
        <SummaryCard title="Delivered" value={stats.delivered} icon={CheckCircle2} color="bg-teal-500" />
        <SummaryCard title="Cancelled / Refunded" value={stats.cancelled} icon={AlertCircle} color="bg-red-500" />
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
        <div className="border-b border-line bg-mist px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-sm font-bold text-ink">All Customer Orders ({orders.length})</h2>
            {totalPages > 1 && (
              <span className="text-[11px] text-muted">Page {currentPage} of {totalPages} · {visibleOrders.length} of {orders.length}</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] text-muted">{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString('en-KE')}` : 'Loading…'}</span>
            <button type="button" onClick={() => void loadOrders()} disabled={loading} className="inline-flex items-center gap-1 rounded border border-line px-2 py-1 font-bold hover:text-teal disabled:opacity-50">
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
        <div className="grid gap-2 border-b border-line p-4 sm:grid-cols-[1fr_220px_160px]">
          <label className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input className="input w-full pl-9 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order, customer, phone, or destination" />
          </label>
          <select className="input text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} aria-label="Filter orders by status">
            {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status === 'all' ? 'All statuses' : status.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-[11px] font-extrabold uppercase text-muted">
              <tr>
                {[
                  { key: 'order_number', label: 'Order #' },
                  { key: 'guest_name', label: 'Customer' },
                  { key: 'guest_phone', label: 'Contact' },
                  { key: 'delivery_location', label: 'Destination' },
                  { key: 'total', label: 'Amount' },
                  { key: 'status', label: 'Status' },
                  { key: 'created_at', label: 'Date' },
                ].map((col) => (
                  <th key={col.key} className="px-4 py-3 cursor-pointer hover:text-teal select-none" onClick={() => handleSort(col.key)}>
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      {sortConfig.key === col.key && (
                        <span className="inline-flex">{sortConfig.direction === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}</span>
                      )}
                    </span>
                  </th>
                ))}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted font-semibold">
                    Loading orders…
                  </td>
                </tr>
              ) : visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted">
                    {orders.length === 0 ? 'No orders recorded yet.' : 'No orders match these filters.'}
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((ord) => {
                  const num = ord.order_number || ord.id
                  const status = ord.status || 'pending'
                  const total = ord.total ?? ord.total_amount
                  return (
                    <tr key={ord.id} className="hover:bg-mist/40">
                      <td className="px-4 py-3 font-mono font-bold text-ink">#{num}</td>
                      <td className="px-3 py-3">
                        <p className="font-bold text-ink">{ord.guest_name || ord.customer_name || 'Customer'}</p>
                        <p className="text-[11px] text-muted">{ord.guest_phone || ord.customer_phone}</p>
                      </td>
                      <td className="px-3 py-3 text-muted">{ord.guest_phone || ord.customer_phone}</td>
                      <td className="px-3 py-3 text-muted max-w-xs truncate">{ord.delivery_location || ord.destination || 'Kenya'}</td>
                      <td className="px-3 py-3 font-extrabold text-teal">{formatKES(total)}</td>
                      <td className="px-3 py-3"><StatusBadge status={status} /></td>
                      <td className="px-3 py-3 text-muted">{formatNairobi(ord.created_at)}</td>
                      {renderActions(ord)}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-line px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-muted">Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, visibleOrders.length)} of {visibleOrders.length}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-teal disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 text-xs font-bold text-ink">{currentPage}</span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="inline-flex items-center justify-center rounded border border-line px-2 py-1 text-xs font-bold hover:text-teal disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Details Drawer */}
      {selectedOrder && !paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-ink">
                  Order #{selectedOrder.order_number || selectedOrder.id}
                </h3>
                <p className="text-xs text-muted">{formatNairobi(selectedOrder.created_at)}</p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="rounded-lg p-1 text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              {/* Customer Info */}
              <div className="rounded-lg border border-line bg-mist p-3">
                <p className="font-bold text-ink">Customer: {selectedOrder.guest_name || selectedOrder.customer_name || 'Customer'}</p>
                <p className="text-muted">Phone: {selectedOrder.guest_phone || selectedOrder.customer_phone}</p>
                <p className="text-muted">Email: {selectedOrder.guest_email || selectedOrder.customer_email || '—'}</p>
                <p className="text-muted">Destination: {selectedOrder.delivery_location || selectedOrder.destination || 'Kenya'}</p>
                <p className="text-muted">Payment: {String(selectedOrder.payment_method || 'pending').replace(/_/g, ' ')}</p>
              </div>

              {/* Items */}
              <div className="rounded-lg border border-line p-3">
                <p className="mb-2 font-bold text-ink">Items</p>
                <div className="space-y-1.5">
                  {(selectedOrder.order_items || []).map((item: any) => (
                    <div key={item.id} className="flex justify-between gap-3 text-muted">
                      <span>{item.quantity} × {item.product_name}</span>
                      <span className="shrink-0 font-semibold text-ink">{formatKES(item.line_total)}</span>
                    </div>
                  ))}
                  {(!selectedOrder.order_items || selectedOrder.order_items.length === 0) && (
                    <p className="text-muted">No item details were returned.</p>
                  )}
                </div>
              </div>

              {/* Payment Records */}
              <div className="rounded-lg border border-line p-3">
                <p className="mb-2 font-bold text-ink">Payment Records</p>
                <div className="space-y-1.5">
                  {[...(selectedOrder.payment_records || [])].sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((payment: any) => (
                    <div key={payment.id} className="flex flex-wrap justify-between gap-2 text-muted">
                      <span className="capitalize">{payment.provider} · {payment.status}{payment.reference ? ` · ${payment.reference}` : ''}</span>
                      <span>{formatKES(payment.amount)}</span>
                    </div>
                  ))}
                  {(!selectedOrder.payment_records || selectedOrder.payment_records.length === 0) && (
                    <p className="text-muted">No payment attempts recorded.</p>
                  )}
                </div>
              </div>

              {/* Shipment */}
              {(selectedOrder.shipments && selectedOrder.shipments.length > 0) && (
                <div className="rounded-lg border border-line bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Shipment</p>
                  <div className="space-y-1.5">
                    {[...selectedOrder.shipments].sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((ship: any) => (
                      <div key={ship.id} className="text-muted">
                        <p className="font-semibold capitalize text-ink">{ship.status.replace(/_/g, ' ')}</p>
                        {ship.waybill && <p>Waybill: <span className="font-semibold text-ink">{ship.waybill}</span></p>}
                        {ship.provider && <p>Provider: <span className="font-semibold text-ink">{ship.provider}</span></p>}
                        {ship.rider_name && <p>Courier: <span className="font-semibold text-ink">{ship.rider_name}{ship.rider_phone ? ` · ${ship.rider_phone}` : ''}</span></p>}
                        {ship.expected_delivery_at && <p>Expected: <span className="font-semibold text-ink">{formatNairobi(ship.expected_delivery_at)}</span></p>}
                        {ship.delivered_at && <p>Delivered: <span className="font-semibold text-ink">{formatNairobi(ship.delivered_at)}</span></p>}
                        {ship.proof_of_delivery_ref && <p>POD ref: <span className="font-semibold text-ink">{ship.proof_of_delivery_ref}</span></p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Status History */}
              <div className="rounded-lg border border-line p-3">
                <p className="mb-2 font-bold text-ink">Order Progress</p>
                <ol className="space-y-2">
                  {[...(selectedOrder.order_status_history || [])].sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()).map((entry: any) => (
                    <li key={entry.id} className="border-l-2 border-teal/30 pl-3">
                      <p className="font-bold capitalize text-ink">{entry.status.replace(/_/g, ' ')}</p>
                      {entry.note && <p className="text-xs text-muted">{entry.note}</p>}
                      <p className="text-xs text-muted">{formatNairobi(entry.created_at)}</p>
                    </li>
                  ))}
                  {(!selectedOrder.order_status_history || selectedOrder.order_status_history.length === 0) && (
                    <li className="text-muted">No status history recorded.</li>
                  )}
                </ol>
              </div>

              {/* Total */}
              <div className="flex justify-between border-t border-line pt-2 text-sm font-extrabold">
                <span className="text-ink">Total Order Value:</span>
                <span className="text-teal">{formatKES(selectedOrder.total ?? selectedOrder.total_amount)}</span>
              </div>

              {/* Status Advancement Buttons */}
              <div className="border-t border-line pt-4">
                <p className="font-bold text-muted mb-2">Advance Workflow Status:</p>
                <div className="flex flex-wrap gap-2">
                  {(() => {
                      const nextAction = getNextAction(selectedOrder)
                      if (!nextAction) return null
                      return (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStatus(selectedOrder.id, nextAction.nextStatus)}
                          className={`inline-flex items-center gap-1 rounded px-3 py-1.5 text-[11px] font-bold transition-colors ${
                            nextAction.variant === 'emerald'
                              ? 'btn-emerald !h-8 text-white'
                              : 'btn-outline !h-8 text-ink'
                          }`}
                        >
                          {nextAction.label}
                        </button>
                      )
                    })()}
                  {!['cancelled', 'refunded', 'delivered', 'paid'].includes(selectedOrder.status) && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceStatus(selectedOrder.id, 'cancelled')}
                      className="btn-outline !h-8 text-[11px] font-bold text-error"
                    >
                      Cancel Order
                    </button>
                  )}
                  {selectedOrder.guest_email && (
                    <button
                      type="button"
                      onClick={() => handleSendInvoice(selectedOrder.id)}
                      className="btn-outline !h-8 text-[11px] font-bold"
                    >
                      <Mail className="mr-1.5 h-3.5 w-3.5" /> Send Invoice Email
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownloadInvoice(selectedOrder)}
                    className="btn-outline !h-8 text-[11px] font-bold"
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download Invoice
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* M-PESA Verification Modal */}
      {paymentModalOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-line bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center gap-2 text-teal">
                <ShieldCheck className="h-5 w-5" />
                <h3 className="font-display text-base font-bold text-ink">Record Genuine M-PESA Payment</h3>
              </div>
              <button type="button" onClick={() => setPaymentModalOpen(false)} className="rounded-lg p-1 text-muted hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-4 text-xs">
              <p className="text-muted leading-relaxed">
                Enter the <strong>M-PESA transaction code</strong> (e.g., TCH12345ABC) and the <strong>exact amount</strong> paid by the customer.
                This will mark the order as paid and trigger confirmation emails.
              </p>

              <div>
                <label className="mb-1 block text-sm font-bold text-ink">Transaction Reference</label>
                <input
                  type="text"
                  value={paymentRefCode}
                  onChange={(e) => setPaymentRefCode(e.target.value)}
                  placeholder="e.g., TCH9A8B7C6D"
                  className="input w-full text-sm uppercase"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-ink">Amount Paid (KES)</label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="e.g., 134200"
                  className="input w-full text-sm"
                  required
                  min="1"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setPaymentModalOpen(false); setPaymentRefCode(''); setPaymentAmount(''); }} className="flex-1 btn-outline !h-9 text-sm font-bold">Cancel</button>
                <button type="submit" className="flex-1 btn-emerald !h-9 text-sm font-bold">Confirm &amp; Record Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {openMenu && menuOrder && createPortal(
        <>
          <div className="fixed inset-0 z-[59]" onClick={() => setOpenMenu(null)} />
          <div
            className="fixed z-[60] min-w-[190px] rounded-lg border border-line bg-card py-1 shadow-xl"
            style={{ top: openMenu.top, left: openMenu.left }}
          >
            {menuOrder.guest_email && (
              <button
                type="button"
                onClick={() => { setOpenMenu(null); handleSendInvoice(menuOrder.id) }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-mist"
              >
                <Mail className="h-3.5 w-3.5" /> Send Invoice Email
              </button>
            )}
            <button
              type="button"
              onClick={() => { setOpenMenu(null); handleDownloadInvoice(menuOrder) }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-ink hover:bg-mist"
            >
              <Download className="h-3.5 w-3.5" /> Download Invoice
            </button>
            {!['cancelled', 'refunded', 'delivered', 'paid'].includes(menuOrder.status) && (
              <button
                type="button"
                onClick={() => { setOpenMenu(null); handleAdvanceStatus(menuOrder.id, 'cancelled') }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold text-error hover:bg-mist"
              >
                <X className="h-3.5 w-3.5" /> Cancel Order
              </button>
            )}
          </div>
        </>,
        document.body,
      )}
    </AdminLayout>
  )
}