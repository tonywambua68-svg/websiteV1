import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { orderStatusLabel, ORDER_STATUS_TONE } from '@/lib/orderStatus'
import { requestInvoice, openInvoiceDownload } from '@/lib/invoice'
import {
  Eye, Truck, CreditCard, Package, Download, ChevronRight, Mail, Phone, MapPin, Clock, Receipt, Wallet, ShieldCheck, AlertCircle, RefreshCw, MoreHorizontal, User, Calendar, FileText, Link as LinkIcon
} from 'lucide-react'

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  awaiting_supplier_confirmation: 'Awaiting Supplier Confirmation',
  confirmed: 'Confirmed',
  awaiting_payment: 'Awaiting Payment',
  paid: 'Paid',
  processing: 'Processing',
  ready_for_delivery: 'Ready for Delivery',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

function StatusBadge({ status }: { status: string }) {
  const tone = ORDER_STATUS_TONE[status] || 'bg-mist text-ink'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`}>
      {STATUS_LABELS[status] || status}
    </span>
  )
}

function PaymentBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    confirmed: 'bg-emerald/10 text-emerald',
    pending: 'bg-amber/10 text-amber-700',
    unpaid: 'bg-slate/10 text-slate-500',
    failed: 'bg-red/10 text-red-700',
    refunded: 'bg-emerald/10 text-emerald',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${map[status] || 'bg-mist text-ink'}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}

export default function OrderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState<any>(null)
  const [payment, setPayment] = useState<any>(null)
  const [invoice, setInvoice] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [paymentModal, setPaymentModal] = useState(false)
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')

  useEffect(() => {
    if (!id) return
    loadOrder()
  }, [id])

  const loadOrder = async () => {
    const supabase = getSupabase()
    if (!supabase) { setMessage('Database not configured.'); setLoading(false); return }
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*), order_status_history(actor_id, status, note, created_at), payment_records(*), shipments(*)')
        .eq('id', id)
        .maybeSingle()
      if (error) throw error
      if (!data) { setMessage('Order not found.'); setLoading(false); return }
      setOrder(data)

      // Fetch latest payment record
      const { data: paymentData } = await supabase
        .from('payment_records')
        .select('*')
        .eq('order_id', id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      setPayment(paymentData ?? null)

      // Fetch existing invoice
      const { data: invoiceData } = await supabase
        .from('invoices')
        .select('*')
        .eq('order_id', id)
        .maybeSingle()
      setInvoice(invoiceData ?? null)
    } catch (err: any) {
      setMessage(`Could not load order: ${err.message || 'check the database connection.'}`)
    } finally {
      setLoading(false)
    }
  }

  const handleAdvanceStatus = async (nextStatus: string) => {
    if (!order) return
    const supabase = getSupabase()
    if (!supabase) return
    setSaving(true)
    try {
      const { error } = await supabase.rpc('update_order_status', {
        p_order_id: order.id,
        p_status: nextStatus,
        p_note: `Order advanced to ${nextStatus.replace(/_/g, ' ')} via order detail page`,
      })
      if (error) { setMessage(`Error: ${error.message}`); return }
      setMessage(`Order updated to ${nextStatus.replace(/_/g, ' ')}.`)
      await loadOrder()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order || !paymentRef.trim()) return
    const supabase = getSupabase()
    if (!supabase) return
    setSaving(true)
    try {
      const { error } = await supabase.rpc('record_payment', {
        p_order_id: order.id,
        p_provider: 'manual',
        p_status: 'confirmed',
        p_reference: paymentRef.trim().toUpperCase(),
        p_amount: Number(paymentAmount),
      })
      if (error) { setMessage(`Error: ${error.message}`); return }
      setMessage(`M-PESA transaction ${paymentRef.toUpperCase()} confirmed and linked to order!`)
      setPaymentModal(false)
      setPaymentRef('')
      setPaymentAmount('')
      await loadOrder()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const handleGenerateInvoice = async () => {
    if (!order) return
    const supabase = getSupabase()
    if (!supabase) return
    setSaving(true)
    try {
      const { data, error } = await supabase.functions.invoke('generate-invoice', {
        body: { order_id: order.id, phone: order.guest_phone },
      })
      if (error) throw new Error(error.message || 'Invoice generation failed')
      if ((data as any)?.error) throw new Error((data as any).error)
      setInvoice((data as any).invoice ?? null)
      setMessage('Invoice generated successfully.')
      await loadOrder()
    } catch (err: any) {
      setMessage(`Invoice generation failed: ${err.message || 'check your connection and try again.'}`)
    } finally {
      setSaving(false)
    }
  }

  const handleDownloadInvoice = async () => {
    if (!invoice) return
    try {
      const res = await requestInvoice({ orderNumber: order!.order_number, phone: order!.guest_phone })
      openInvoiceDownload(res)
    } catch (err: any) {
      setMessage(err.message || 'Invoice download unavailable.')
    }
  }

  const handleSendInvoice = async () => {
    if (!order) return
    const supabase = getSupabase()
    if (!supabase) return
    const { data, error } = await supabase.rpc('queue_order_invoice', { p_order_id: order.id })
    if (error) { setMessage(`Could not queue invoice: ${error.message}`); return }
    if (!data?.queued) { setMessage('This order has no customer email address on file.'); return }
    setMessage(`Invoice queued for delivery to ${data.recipient}.`)
  }

  const getTransition = (currentStatus: string) => {
    const transitions: Record<string, { next: string; label: string }> = {
      pending: { next: 'confirmed', label: 'Confirm Order' },
      awaiting_supplier_confirmation: { next: 'confirmed', label: 'Confirm Order' },
      confirmed: { next: 'processing', label: 'Mark Processing' },
      paid: { next: 'processing', label: 'Mark Processing' },
      processing: { next: 'ready_for_delivery', label: 'Ready for Delivery' },
      ready_for_delivery: { next: 'dispatched', label: 'Mark Dispatched' },
      dispatched: { next: 'delivered', label: 'Mark Delivered' },
    }
    return transitions[currentStatus]
  }

  const hasPendingPayment = () => {
    if (!order) return false
    return order.payment_method === 'mpesa_paybill' &&
      !['paid', 'delivered', 'cancelled', 'refunded'].includes(order.status) &&
      !order.payment_records?.some((p: any) => p.status === 'confirmed')
  }

  const customer = {
    name: order?.guest_name || 'Customer',
    phone: order?.guest_phone || '—',
    email: order?.guest_email || '—',
    deliveryLocation: order?.delivery_location || '—',
  }

  const paymentHistory = order?.payment_records?.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || []

  const activityEvents: Array<{ time: string; label: string; detail: string | null }> = []
  if (order) {
    activityEvents.push({ time: formatNairobi(order.created_at), label: 'Order Placed', detail: `Order ${order.order_number} created` })
    if (order.payment_records?.some((p: any) => p.status === 'confirmed')) {
      const confirmed = order.payment_records.find((p: any) => p.status === 'confirmed')
      activityEvents.push({ time: formatNairobi(confirmed.created_at), label: 'Payment Verified', detail: `Ref: ${confirmed.reference || '—'}` })
    }
    if (order.status === 'confirmed') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Order Confirmed', detail: null })
    if (order.status === 'processing') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Processing Started', detail: null })
    if (order.status === 'ready_for_delivery') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Ready for Delivery', detail: null })
    if (order.status === 'dispatched') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Dispatched', detail: null })
    if (order.status === 'delivered') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Delivered', detail: null })
    if (order.status === 'cancelled') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Cancelled', detail: null })
    if (order.status === 'refunded') activityEvents.push({ time: formatNairobi(order.updated_at), label: 'Refunded', detail: null })
    order.order_status_history?.forEach((h: any) => {
      activityEvents.push({ time: formatNairobi(h.created_at), label: `Status: ${STATUS_LABELS[h.status] || h.status}`, detail: h.note || null })
    })
  }
  activityEvents.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())

  if (loading) {
    return (
      <AdminLayout title="Order Details" subtitle="Loading order…">
        <div className="p-8 text-center text-muted">Loading order details…</div>
      </AdminLayout>
    )
  }

  if (!order) {
    return (
      <AdminLayout title="Order Details" subtitle="Order not found.">
        <div className="p-8 text-center text-muted">{message || 'Order not found.'}</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout title={`Order #${order.order_number}`} subtitle={`Customer: ${order.guest_name} · ${formatKES(order.total)}`}>
      <nav className="mb-4 flex gap-1 overflow-x-auto pb-2 scrollbar-hide">
        <button type="button" onClick={() => navigate('/admin/orders')} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-muted hover:bg-mist transition-colors">
          <ChevronRight className="h-3 w-3" /> Back to Orders
        </button>
      </nav>

      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">✕</button>
        </div>
      )}

      {/* Order Header */}
      <section className="mb-6 rounded-xl border border-line bg-card p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-lg font-bold text-ink">Order #{order.order_number}</h1>
            <p className="mt-1 text-xs text-muted">
              Placed {formatNairobi(order.created_at)} · Last updated {formatNairobi(order.updated_at)}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <StatusBadge status={order.status} />
            <PaymentBadge status={payment?.status || order.status === 'paid' ? 'confirmed' : 'unpaid'} />
            {order.payment_method === 'mpesa_paybill' && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber/50 px-2 py-1 text-[10px] font-bold text-amber-700">
                <CreditCard className="h-3.5 w-3.5" /> M-PESA
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Order Info Grid */}
      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Order Total</p>
          <p className="mt-1 font-display text-2xl font-black text-ink">{formatKES(order.total)}</p>
        </div>
        <div className="rounded-xl border border-line bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Subtotal</p>
          <p className="mt-1 font-display text-xl font-bold text-ink">{formatKES(order.subtotal)}</p>
        </div>
        <div className="rounded-xl border border-line bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Discount</p>
          <p className="mt-1 font-display text-xl font-bold text-ink">-{formatKES(order.discount)}</p>
        </div>
        <div className="rounded-xl border border-line bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted">Delivery Fee</p>
          <p className="mt-1 font-display text-xl font-bold text-ink">{formatKES(order.delivery_fee)}</p>
        </div>
      </section>

      {/* Customer Info */}
      <section className="mb-6 rounded-xl border border-line bg-card p-4 shadow-sm">
        <h2 className="mb-3 font-display text-sm font-bold text-ink flex items-center gap-2">
          <User className="h-4 w-4" /> Customer Information
        </h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-muted w-20">Name:</span>
            <span className="text-sm text-ink">{customer.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-muted w-20">Phone:</span>
            <span className="text-sm text-ink">{customer.phone}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-muted w-20">Email:</span>
            <span className="text-sm text-ink">{customer.email}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-muted w-20">Delivery:</span>
            <span className="text-sm text-ink max-w-xs truncate">{customer.deliveryLocation}</span>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          {order?.customer_id && (
            <button type="button" onClick={() => navigate(`/admin/customers/${order.customer_id}`)} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
              <User className="h-3.5 w-3.5" /> View Customer Profile
            </button>
          )}
          {customer.phone !== '—' && (
            <button type="button" onClick={() => window.location.href = `tel:${customer.phone}`} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
              <Phone className="h-3.5 w-3.5" /> Call Customer
            </button>
          )}
          {customer.email !== '—' && (
            <button type="button" onClick={() => window.location.href = `mailto:${customer.email}`} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
              <Mail className="h-3.5 w-3.5" /> Email Customer
            </button>
          )}
        </div>
      </section>

      {/* Products */}
      <section className="mb-6 rounded-xl border border-line bg-card p-4 shadow-sm">
        <h2 className="mb-3 font-display text-sm font-bold text-ink">Products</h2>
        <div className="overflow-x-auto border-b border-line pb-2">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] font-extrabold uppercase text-muted">
              <tr>
                <th className="px-4 py-3 w-16">Image</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3 text-right w-20">SKU</th>
                <th className="px-4 py-3 text-right w-16">Qty</th>
                <th className="px-4 py-3 text-right w-24">Unit Price</th>
                <th className="px-4 py-3 text-right w-24">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {order.order_items?.map((item: any) => (
                <tr key={item.id} className="hover:bg-mist/40">
                  <td className="px-4 py-3">
                    <div className="h-12 w-12 rounded-lg border border-line bg-mist flex items-center justify-center overflow-hidden">
                      <div className="w-full h-full bg-[linear-gradient(135deg,#e2e8f0_0%,#cbd5e1_100%)] flex items-center justify-center">
                        <Package className="h-5 w-5 text-muted" />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-ink">{item.product_name}</td>
                  <td className="px-4 py-3 text-right font-mono text-muted">{item.variant_id ? 'Variant' : '—'}</td>
                  <td className="px-4 py-3 text-right font-bold text-ink">{item.quantity}</td>
                  <td className="px-4 py-3 text-right text-ink">{formatKES(item.unit_price)}</td>
                  <td className="px-4 py-3 text-right font-bold text-ink">{formatKES(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Information */}
      <section className="mb-6 rounded-xl border border-line bg-card p-4 shadow-sm">
        <h2 className="mb-3 font-display text-sm font-bold text-ink flex items-center gap-2">
          <Wallet className="h-4 w-4" /> Payment Information
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment Method</p>
            <p className="text-sm text-ink">
              {order.payment_method === 'mpesa_paybill' ? 'M-PESA STK Push' : order.payment_method === 'cash_on_delivery' ? 'Cash on Delivery' : order.payment_method || '—'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Expected Amount</p>
            <p className="text-sm text-ink">{formatKES(order.total)}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Verified Amount</p>
            <p className="text-sm font-bold text-ink">{payment ? formatKES(payment.amount) : formatKES(0)}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Verification Status</p>
            <PaymentBadge status={payment?.status || 'unpaid'} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Transaction Reference</p>
            <p className="text-sm font-mono text-ink">{payment?.reference || '—'}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment Date</p>
            <p className="text-sm text-ink">{payment ? formatNairobi(payment.created_at) : '—'}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Verified By</p>
            <p className="text-sm text-ink">{payment?.confirmed_by || '—'}</p>
          </div>
        </div>

        {hasPendingPayment() && (
          <div className="mt-4 pt-4 border-t border-line">
            <button
              type="button"
              onClick={() => { setPaymentAmount(String(order.total)); setPaymentModal(true) }}
              className="inline-flex items-center gap-1 rounded border border-teal/40 bg-mint/50 px-3 py-2 text-xs font-bold text-tealdeep hover:bg-mint transition-colors"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Verify M-PESA Payment
            </button>
          </div>
        )}
      </section>

      {/* Invoice */}
      <section className="mb-6 rounded-xl border border-line bg-card p-4 shadow-sm">
        <h2 className="mb-3 font-display text-sm font-bold text-ink flex items-center gap-2">
          <FileText className="h-4 w-4" /> Invoice
        </h2>
        {invoice ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Invoice Number</p>
              <p className="text-sm font-bold text-ink">{invoice.invoice_number}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Invoice Date</p>
              <p className="text-sm text-ink">{formatNairobi(invoice.issued_at)}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Payment Status</p>
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${invoice.payment_status === 'paid' ? 'bg-emerald/10 text-emerald' : 'bg-amber/10 text-amber-700'}`}>
                {invoice.payment_status.charAt(0).toUpperCase() + invoice.payment_status.slice(1)}
              </span>
            </div>
            <div className="sm:col-span-3 flex gap-2">
              <button type="button" onClick={handleDownloadInvoice} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button type="button" onClick={handleSendInvoice} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-mist transition-colors">
                <Mail className="h-3.5 w-3.5" /> Email Invoice
              </button>
              {!invoice.pdf_path && (
                <button type="button" onClick={handleGenerateInvoice} disabled={saving} className="flex items-center gap-1.5 rounded-lg border border-teal/40 bg-mint/50 px-3 py-2 text-xs font-bold text-tealdeep disabled:opacity-50 transition-colors">
                  {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} Generate PDF
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-8 text-muted">
            <FileText className="h-8 w-8 opacity-20 mb-2" />
            <p className="text-xs">No invoice generated yet.</p>
            <button type="button" onClick={handleGenerateInvoice} disabled={saving} className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-teal/40 bg-mint/50 px-3 py-2 text-xs font-bold text-tealdeep disabled:opacity-50 transition-colors">
              {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} Generate Invoice PDF
            </button>
          </div>
        )}
      </section>

      {/* Activity Timeline */}
      <section className="rounded-xl border border-line bg-card p-4 shadow-sm">
        <h2 className="mb-3 font-display text-sm font-bold text-ink">Order Activity Timeline</h2>
        <div className="space-y-3">
          {activityEvents.length === 0 ? (
            <p className="text-xs text-muted text-center py-4">No activity recorded.</p>
          ) : activityEvents.map((event, idx) => (
            <div key={idx} className="flex gap-3">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-mist text-[10px] font-bold text-muted">
                {idx === 0 ? 1 : activityEvents.length - 1 === idx ? 2 : 3}
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-ink">{event.label}</p>
                <p className="text-[10px] text-muted">{event.time}</p>
                {event.detail && <p className="text-xs text-muted mt-0.5">{event.detail}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Payment Verification Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setPaymentModal(false)} />
          <div className="relative bg-card rounded-xl border border-line p-5 max-w-md w-full mx-4">
            <h3 className="mb-3 font-display text-lg font-bold text-ink">Verify M-PESA Payment</h3>
            <p className="mb-4 text-sm text-muted">Enter the M-PESA transaction reference and amount to verify this order's payment.</p>
            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">Transaction Reference</label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value.toUpperCase())}
                  placeholder="e.g. NLJ423RX91"
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-muted">Verified Amount (KSh)</label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  step="0.01"
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPaymentModal(false)} className="flex-1 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-muted hover:bg-mist transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={saving || !paymentRef || !paymentAmount} className="flex-1 rounded-lg bg-tealdeep px-3 py-2 text-xs font-bold text-white disabled:opacity-50 transition-colors">
                  {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Confirm Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
