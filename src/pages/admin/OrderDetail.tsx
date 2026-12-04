import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { orderStatusLabel, ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from '@/lib/orderStatus'
import { requestInvoice, openInvoiceDownload } from '@/lib/invoice'
import InvoiceDocument, { type InvoiceView } from '@/components/invoice/InvoiceDocument'
import {
  ChevronRight, Printer, MoreHorizontal, Eye, Truck, CreditCard, Package, Download, FileText,
  Mail, Phone, User, Calendar, MapPin, Wallet, ShieldCheck, RefreshCw, X, Clock, MessageSquare,
  RotateCcw, Link as LinkIcon, ShieldAlert, HelpCircle, CheckCircle2
} from 'lucide-react'

// Brand colours per OREMITECH design system
const NAVY = '#101D38'
const ELECTRIC_BLUE = '#1674E8'
const SECONDARY_BLUE = '#398CFF'
const CARD_BG = '#FFFFFF'
const BORDER = '#E5EAF2'
const TEXT_PRIMARY = '#172033'
const TEXT_SECONDARY = '#64748B'
const PAGE_BG = '#F5F7FB'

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

function badgeTone(status: string) {
  const map: Record<string, string> = {
    pending: `bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]`,
    awaiting_supplier_confirmation: `bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]`,
    confirmed: `bg-[#DBEAFE] text-[#1D4ED8] border border-[#93C5FD]`,
    awaiting_payment: `bg-[#DBEAFE] text-[#1D4ED8] border border-[#93C5FD]`,
    paid: `bg-[#DBEAFE] text-[#1D4ED8] border border-[#93C5FD]`,
    processing: `bg-[#E9D5FF] text-[#7C3AED] border border-[#D8B4FE]`,
    ready_for_delivery: `bg-[#E0E7FF] text-[#4338CA] border border-[#A5B4FC]`,
    dispatched: `bg-[#E0E7FF] text-[#4338CA] border border-[#A5B4FC]`,
    delivered: `bg-[#D1FAE5] text-[#15803D] border border-[#86EFAC]`,
    cancelled: `bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]`,
    refunded: `bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]`,
  }
  return map[status] || 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
}

function paymentTone(status: string) {
  const map: Record<string, string> = {
    confirmed: `bg-[#D1FAE5] text-[#15803D] border border-[#86EFAC]`,
    pending: `bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]`,
    unpaid: `bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]`,
    failed: `bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]`,
    refunded: `bg-[#D1FAE5] text-[#15803D] border border-[#86EFAC]`,
  }
  return map[status] || 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('')
}

export default function OrderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState<any>(null)
  const [payment, setPayment] = useState<any>(null)
  const [invoice, setInvoice] = useState<any>(null)
  const [returnsList, setReturnsList] = useState<any[]>([])
  const [inquiries, setInquiries] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [paymentModal, setPaymentModal] = useState(false)
  const [paymentRef, setPaymentRef] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [invoiceModal, setInvoiceModal] = useState(false)
  const [cancelModal, setCancelModal] = useState(false)
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)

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

      // Latest payment record
      const { data: paymentData } = await supabase
        .from('payment_records')
        .select('*')
        .eq('order_id', id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      setPayment(paymentData ?? null)

      // Existing invoice
      const { data: invoiceData } = await supabase
        .from('invoices')
        .select('*')
        .eq('order_id', id)
        .maybeSingle()
      setInvoice(invoiceData ?? null)

      // Returns for this order
      const { data: returnsData } = await supabase
        .from('returns')
        .select('*')
        .eq('order_id', id)
        .order('created_at', { ascending: false })
      setReturnsList((returnsData ?? []) as any[])

      // Support inquiries matching customer email or phone
      const { data: inquiryData } = await supabase
        .from('customer_inquiries')
        .select('*')
        .order('created_at', { ascending: false })
      const email = data?.guest_email
      const phone = data?.guest_phone
      const matchedInquiries = (inquiryData ?? []).filter((inq: any) =>
        (email && inq.email === email) || (phone && inq.phone === phone)
      )
      setInquiries(matchedInquiries)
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
    if (!order) return
    try {
      const res = await requestInvoice({ order_id: order.id, phone: order.guest_phone })
      openInvoiceDownload(res)
    } catch (err: any) {
      setMessage(err.message || 'Invoice download unavailable.')
    }
  }

  const handleCancelOrder = async () => {
    if (!order) return
    const supabase = getSupabase()
    if (!supabase) return
    setSaving(true)
    try {
      const { error } = await supabase.rpc('update_order_status', {
        p_order_id: order.id,
        p_status: 'cancelled',
        p_note: 'Order cancelled from order detail page',
      })
      if (error) { setMessage(`Error: ${error.message}`); return }
      setMessage('Order cancelled.')
      setCancelModal(false)
      await loadOrder()
    } catch (err: any) {
      setMessage(`Error: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  const buildInvoiceView = (): InvoiceView | null => {
    if (!order || !invoice) return null
    const items = order.order_items?.map((item: any) => ({
      name: item.product_name || 'Product',
      model: item.variant_id ? `Variant ${item.variant_id}` : undefined,
      quantity: item.quantity || 0,
      unitPrice: item.unit_price || 0,
      lineTotal: item.line_total || 0,
    })) || []
    const subtotal = order.subtotal || 0
    const discount = order.discount || 0
    const deliveryFee = order.delivery_fee || 0
    const total = order.total || 0
    const paymentRecord = order.payment_records?.find((p: any) => p.status === 'confirmed')
    return {
      invoiceNumber: invoice.invoice_number,
      issuedAt: invoice.issued_at,
      orderNumber: order.order_number,
      paymentStatus: (invoice.payment_status as any) || 'pending',
      currency: invoice.currency || 'KES',
      business: {
        name: 'OREMITECH SOLUTIONS',
        website: 'https://oremitech.co.ke',
        email: 'support@oremitech.co.ke',
        phone: '+254 700 000 000',
        location: 'Nairobi, Kenya',
        taxPin: null,
      },
      customer: {
        name: order.guest_name || 'Customer',
        email: order.guest_email || null,
        phone: order.guest_phone || null,
        billingAddress: order.delivery_location || null,
        deliveryAddress: order.delivery_location || null,
      },
      items,
      subtotal,
      discount,
      deliveryFee,
      total,
      amountPaid: paymentRecord?.amount || 0,
      balance: invoice.balance ?? total,
      payment: {
        method: order.payment_method || '—',
        reference: paymentRecord?.reference || null,
        status: paymentRecord ? 'confirmed' : 'pending',
        paidAt: paymentRecord?.created_at || null,
      },
    }
  }

  const totalItems = order?.order_items?.reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0) || 0
  const subtotal = order?.subtotal || 0
  const discount = order?.discount || 0
  const deliveryFee = order?.delivery_fee || 0
  const total = order?.total || 0
  const confirmedPayment = order?.payment_records?.find((p: any) => p.status === 'confirmed')
  const paymentStatus = confirmedPayment ? 'confirmed' : (order?.status === 'paid' ? 'paid' : 'pending')
  const customer = {
    name: order?.guest_name || 'Customer',
    phone: order?.guest_phone || '—',
    email: order?.guest_email || '—',
    deliveryLocation: order?.delivery_location || '—',
    customerId: order?.customer_id || null,
  }

  // Action bar logic
  const getPrimaryActions = () => {
    if (!order) return []
    const actions: Array<{ label: string; onClick: () => void; variant: 'primary' | 'outline' }> = []
    if (hasPendingPayment()) {
      actions.push({ label: 'Verify Payment', onClick: () => { setPaymentAmount(String(total)); setPaymentModal(true) }, variant: 'primary' })
    }
    const transition = getTransition(order.status)
    if (transition) {
      actions.push({ label: transition.label, onClick: () => handleAdvanceStatus(transition.next), variant: 'primary' })
    }
    if (actions.length === 0 && order.status === 'delivered') {
      actions.push({ label: 'Mark Completed', onClick: () => {}, variant: 'outline' })
    }
    return actions
  }

  const getSecondaryActions = () => {
    if (!order) return []
    const actions: Array<{ label: string; onClick: () => void; variant: 'outline' | 'destructive' }> = []
    actions.push({ label: 'Contact Customer', onClick: () => { if (customer.email) window.location.href = `mailto:${customer.email}`; if (customer.phone !== '—') window.location.href = `tel:${customer.phone}` }, variant: 'outline' })
    if (!['cancelled', 'refunded', 'delivered'].includes(order.status)) {
      actions.push({ label: 'Cancel Order', onClick: () => setCancelModal(true), variant: 'destructive' })
    }
    return actions
  }

  const hasPendingPayment = () => {
    if (!order) return false
    return order.payment_method === 'mpesa_paybill' &&
      !['paid', 'delivered', 'cancelled', 'refunded'].includes(order.status) &&
      !order.payment_records?.some((p: any) => p.status === 'confirmed')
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

  const paymentHistory = order?.payment_records?.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) || []

  const activityEvents: Array<{ time: string; label: string; detail: string | null; status: string }> = []
  if (order) {
    activityEvents.push({ time: formatNairobi(order.created_at), label: 'Order Placed', detail: `Order ${order.order_number} created`, status: 'completed' })
    if (order.payment_records?.some((p: any) => p.status === 'confirmed')) {
      const confirmed = order.payment_records.find((p: any) => p.status === 'confirmed')
      activityEvents.push({ time: formatNairobi(confirmed.created_at), label: 'Payment Verified', detail: `Ref: ${confirmed.reference || '—'}`, status: 'completed' })
    }
    const statusOrder: Record<string, number> = { pending: 1, confirmed: 2, processing: 3, ready_for_delivery: 4, dispatched: 5, delivered: 6, cancelled: 7, refunded: 8 }
    const currentRank = statusOrder[order.status] || 0
    Object.entries(statusOrder).forEach(([status, rank]) => {
      if (rank <= currentRank && status !== 'pending') {
        const labelMap: Record<string, string> = {
          confirmed: 'Order Confirmed',
          processing: 'Processing Started',
          ready_for_delivery: 'Ready for Delivery',
          dispatched: 'Dispatched',
          delivered: 'Delivered',
          cancelled: 'Cancelled',
          refunded: 'Refunded',
        }
        activityEvents.push({ time: formatNairobi(order.updated_at), label: labelMap[status] || status, detail: null, status: status === 'cancelled' ? 'cancelled' : 'completed' })
      }
    })
    order.order_status_history?.forEach((h: any) => {
      activityEvents.push({ time: formatNairobi(h.created_at), label: `Status: ${STATUS_LABELS[h.status] || h.status}`, detail: h.note || null, status: 'completed' })
    })
  }
  activityEvents.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())

  if (loading) {
    return (
      <AdminLayout title="Order Details" subtitle="Loading order…">
        <div className={`min-h-screen bg-${PAGE_BG.replace('#', '')} p-8 flex items-center justify-center`}>
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-[#1674E8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-[#64748B] text-sm">Loading order details…</p>
          </div>
        </div>
      </AdminLayout>
    )
  }

  if (!order) {
    return (
      <AdminLayout title="Order Details" subtitle="Order not found.">
        <div className={`min-h-screen bg-${PAGE_BG.replace('#', '')} p-8 flex items-center justify-center`}>
          <div className="text-center">
            <ShieldAlert className="w-12 h-12 text-[#B91C1C] mx-auto mb-4" />
            <h2 className="text-[#172033] text-lg font-bold mb-2">Order not found</h2>
            <p className="text-[#64748B] text-sm">{message || 'The order you requested does not exist.'}</p>
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="mt-6 inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-4 py-2 text-xs font-bold text-[#1674E8] hover:bg-[#F5F7FB] transition-colors"
            >
              <ChevronRight className="h-3 w-3" /> Back to Orders
            </button>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout title={`Order #${order.order_number}`} subtitle={`Customer: ${customer.name} · ${formatKES(total)}`}>
      <div className={`min-h-screen bg-${PAGE_BG.replace('#', '')} px-4 lg:px-8 py-6`}>
        {/* Breadcrumb + Order Header */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <nav className="flex items-center gap-1.5 text-xs text-[#64748B]">
              <span>Orders</span>
              <span className="text-[#398CFF]">/</span>
              <span>Order Details</span>
            </nav>
            <h1 className={`mt-1 text-[#172033] font-display text-2xl font-bold tracking-tight`}>
              Order #{order.order_number}
            </h1>
            <p className="text-[#64748B] text-sm">
              {formatNairobi(order.created_at)} · {formatNairobi(order.updated_at)}
            </p>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3.5 py-2 text-xs font-bold text-[#172033] hover:bg-[#F5F7FB] transition-colors"
            >
              <Printer className="h-3.5 w-3.5" /> Print Order
            </button>
            <button
              type="button"
              onClick={() => setMoreMenuOpen(!moreMenuOpen)}
              className="relative inline-flex items-center justify-center rounded-lg border border-[#E5EAF2] bg-white px-3.5 py-2 text-xs font-bold text-[#172033] hover:bg-[#F5F7FB] transition-colors"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Order status badges */}
        <div className="mb-6 flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 ${badgeTone(order.status)} text-[10px] font-bold uppercase tracking-wide`}
          >
            {orderStatusLabel(order.status)}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 ${paymentTone(paymentStatus)} text-[10px] font-bold uppercase tracking-wide`}
          >
            {paymentStatus.charAt(0).toUpperCase() + paymentStatus.slice(1)} Payment
          </span>
          {order.payment_method === 'mpesa_paybill' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 py-1.5 text-[10px] font-bold text-[#64748B]">
              <CreditCard className="h-3 w-3" /> M-PESA Paybill
            </span>
          )}
          {order.payment_method === 'cash_on_delivery' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 py-1.5 text-[10px] font-bold text-[#64748B]">
              <Truck className="h-3 w-3" /> Cash on Delivery
            </span>
          )}
        </div>

        {/* Summary Cards */}
        <div className="mb-6 grid gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E5EAF2] bg-white p-4 shadow-sm">
            <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Order Total</p>
            <p className="mt-1 text-[#172033] font-display text-xl font-bold">{formatKES(total)}</p>
          </div>
          <div className="rounded-xl border border-[#E5EAF2] bg-white p-4 shadow-sm">
            <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Payment Status</p>
            <p className="mt-1 text-[#172033] font-display text-sm font-bold">{paymentStatus.charAt(0).toUpperCase() + paymentStatus.slice(1)}</p>
          </div>
          <div className="rounded-xl border border-[#E5EAF2] bg-white p-4 shadow-sm">
            <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Fulfilment Status</p>
            <p className="mt-1 text-[#172033] font-display text-sm font-bold">{orderStatusLabel(order.status)}</p>
          </div>
          <div className="rounded-xl border border-[#E5EAF2] bg-white p-4 shadow-sm">
            <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Items</p>
            <p className="mt-1 text-[#172033] font-display text-sm font-bold">{totalItems} {totalItems === 1 ? 'item' : 'items'}</p>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div className="mb-4 rounded-lg border border-[#1674E8]/30 bg-[#1674E8]/10 p-3 text-xs font-bold text-[#1674E8] flex items-center justify-between">
            <span>{message}</span>
            <button type="button" onClick={() => setMessage(null)} className="text-[#64748B] hover:text-[#172033]">✕</button>
          </div>
        )}

        {/* Two-column layout */}
        <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
          {/* LEFT COLUMN */}
          <div className="space-y-6">
            {/* Order Items */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[#172033] font-display text-sm font-bold">Order Items</h2>
                <span className="text-[#64748B] text-[10px] font-bold">{totalItems} product{totalItems === 1 ? '' : 's'}</span>
              </div>
              <div className="space-y-0 border-t border-[#E5EAF2]">
                {order.order_items?.length ? order.order_items.map((item: any, idx: number) => (
                  <div key={item.id} className="border-b border-[#E5EAF2] py-4 last:border-b-0 flex gap-3">
                    <div className="flex-shrink-0 h-14 w-14 rounded-lg border border-[#E5EAF2] bg-[#F5F7FB] flex items-center justify-center overflow-hidden">
                      <div className="w-full h-full flex items-center justify-center bg-[#F1F5F9]">
                        <Package className="h-5 w-5 text-[#64748B]" />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[#172033] text-sm font-semibold leading-tight">{item.product_name}</p>
                      {item.variant_id && <p className="text-[#64748B] text-[10px]">Variant #{item.variant_id}</p>}
                      <p className="text-[#64748B] text-[10px] mt-0.5">Quantity: {item.quantity}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[#172033] text-sm font-bold">{formatKES(item.unit_price)}</p>
                      <p className="text-[#172033] text-sm font-bold">{formatKES(item.line_total)}</p>
                    </div>
                  </div>
                )) : (
                  <div className="py-8 text-center text-[#64748B] text-sm">No items in this order.</div>
                )}
              </div>
              <div className="mt-4 pt-4 border-t border-[#E5EAF2] flex justify-between">
                <div>
                  <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Subtotal</p>
                  <p className="text-[#172033] font-display text-sm font-bold">{formatKES(subtotal)}</p>
                </div>
                <div>
                  <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Total Quantity</p>
                  <p className="text-[#172033] font-display text-sm font-bold">{totalItems}</p>
                </div>
              </div>
            </section>

            {/* Payment Information */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5 text-[#1674E8]" /> Payment Information
                </h2>
              </div>
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3 py-2">
                  <div>
                    <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Payment Method</p>
                    <p className="text-[#172033] text-sm font-medium">
                      {order.payment_method === 'mpesa_paybill' ? 'M-PESA Paybill' : order.payment_method === 'cash_on_delivery' ? 'Cash on Delivery' : order.payment_method || '—'}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${paymentTone(paymentStatus)} text-[9px] font-bold`}>
                    {paymentStatus.charAt(0).toUpperCase() + paymentStatus.slice(1)}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3 py-2 border-t border-[#E5EAF2]">
                  <div>
                    <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Amount Expected</p>
                    <p className="text-[#172033] text-sm font-bold">{formatKES(total)}</p>
                  </div>
                  <span className="text-[#172033] text-sm font-bold">{formatKES(confirmedPayment?.amount || 0)}</span>
                </div>
                <div className="flex items-start justify-between gap-3 py-2 border-t border-[#E5EAF2]">
                  <div>
                    <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Amount Verified</p>
                    <p className="text-[#172033] text-sm">{formatKES(confirmedPayment?.amount || 0)}</p>
                  </div>
                  <span className="text-[#64748B] text-[10px]">{confirmedPayment ? 'Verified' : 'Not verified'}</span>
                </div>
                <div className="flex items-start justify-between gap-3 py-2 border-t border-[#E5EAF2]">
                  <div>
                    <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Transaction Reference</p>
                    <p className="text-[#172033] text-sm font-mono">{confirmedPayment?.reference || '—'}</p>
                  </div>
                </div>
                <div className="flex items-start justify-between gap-3 py-2 border-t border-[#E5EAF2]">
                  <div>
                    <p className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Verification Date</p>
                    <p className="text-[#172033] text-sm">{confirmedPayment ? formatNairobi(confirmedPayment.created_at) : '—'}</p>
                  </div>
                </div>
              </div>
              {hasPendingPayment() && (
                <div className="mt-5 pt-4 border-t border-[#E5EAF2]">
                  <button
                    type="button"
                    onClick={() => { setPaymentAmount(String(total)); setPaymentModal(true) }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#1674E8] bg-[#1674E8] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#0F5FC4] transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Verify Payment
                  </button>
                </div>
              )}
            </section>

            {/* Order Timeline */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <div className="mb-4">
                <h2 className="text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#1674E8]" /> Order Timeline
                </h2>
              </div>
              <div className="relative space-y-4">
                <div className="absolute left-2.5 top-0 bottom-0 w-0.5 border-l border-l-[#E5EAF2]" />
                {activityEvents.length ? activityEvents.map((event, idx) => (
                  <div key={idx} className="relative pl-10">
                    <div className="absolute left-0 top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-white">
                      <div className={`h-1.5 w-1.5 rounded-full ${event.status === 'completed' ? 'bg-[#1674E8]' : event.status === 'cancelled' ? 'bg-[#B91C1C]' : 'bg-[#CBD5E1]'}`} />
                    </div>
                    <div className="flex justify-between">
                      <p className="text-[#172033] text-sm font-semibold">{event.label}</p>
                      <p className="text-[#64748B] text-[10px]">{event.time}</p>
                    </div>
                    {event.detail && <p className="text-[#64748B] text-[10px] mt-0.5">{event.detail}</p>}
                  </div>
                )) : (
                  <div className="py-8 text-center text-[#64748B] text-sm">No activity recorded.</div>
                )}
              </div>
            </section>

            {/* Customer Communication */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-[#1674E8]" /> Customer Communication
                </h2>
              </div>
              {inquiries.length ? (
                <div className="space-y-3">
                  {inquiries.map((inq: any) => (
                    <div key={inq.id} className="border border-[#E5EAF2] rounded-lg p-3 bg-[#F5F7FB]">
                      <div className="flex justify-between mb-1">
                        <p className="text-[#172033] text-sm font-semibold">{inq.category || 'Support'}</p>
                        <p className="text-[#64748B] text-[10px]">{formatNairobi(inq.created_at)}</p>
                      </div>
                      <p className="text-[#64748B] text-[11px] line-clamp-2">{inq.message}</p>
                      <div className="mt-2 flex gap-2">
                        <button type="button" onClick={() => navigate(`/admin/support`)} className="inline-flex items-center gap-1 rounded border border-[#E5EAF2] bg-white px-2 py-1 text-[10px] font-bold text-[#1674E8] hover:bg-[#F5F7FB] transition-colors">
                          <LinkIcon className="h-3 w-3" /> Open Conversation
                        </button>
                        <button type="button" onClick={() => inq.email && (window.location.href = `mailto:${inq.email}`)} className="inline-flex items-center gap-1 rounded border border-[#E5EAF2] bg-white px-2 py-1 text-[10px] font-bold text-[#172033] hover:bg-[#F5F7FB] transition-colors">
                          <Mail className="h-3 w-3" /> Contact
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-[#64748B]">
                  <MessageSquare className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
                  <p className="text-sm">No support conversations for this order yet.</p>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-6 lg:sticky lg:top-6">
            {/* Customer Information */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-[#1674E8]" /> Customer Information
              </h2>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 h-12 w-12 rounded-full border border-[#E5EAF2] bg-[#F5F7FB] flex items-center justify-center">
                  <span className="text-[#172033] font-bold text-sm">{initials(customer.name)}</span>
                </div>
                <div className="flex-1">
                  <p className="text-[#172033] text-sm font-bold">{customer.name}</p>
                  <p className="text-[#64748B] text-[10px] mt-0.5">{customer.customerId ? `Customer ID: ${customer.customerId}` : 'Guest customer'}</p>
                  <p className="text-[#64748B] text-[10px] mt-1 flex items-center gap-1.5"><Mail className="h-3 w-3" />{customer.email}</p>
                  <p className="text-[#64748B] text-[10px] flex items-center gap-1.5"><Phone className="h-3 w-3" />{customer.phone}</p>
                </div>
              </div>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => customer.customerId && navigate(`/admin/customers/${customer.customerId}`)}
                  disabled={!customer.customerId}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${customer.customerId ? 'border-[#1674E8] bg-[#1674E8] text-white hover:bg-[#0F5FC4]' : 'border-[#E5EAF2] text-[#64748B] opacity-50 cursor-not-allowed'}`}
                >
                  <User className="h-3.5 w-3.5" /> View Customer
                </button>
                <button
                  type="button"
                  onClick={() => customer.phone !== '—' && (window.location.href = `tel:${customer.phone}`)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 py-2 text-xs font-bold text-[#172033] hover:bg-[#F5F7FB] transition-colors"
                >
                  <Phone className="h-3.5 w-3.5" /> Contact
                </button>
              </div>
            </section>

            {/* Delivery Information */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#1674E8]" /> Delivery Information
              </h2>
              <div className="space-y-2.5">
                <div className="flex items-start gap-2">
                  <span className="flex-shrink-0 text-[#64748B] text-[10px]">Recipient</span>
                  <p className="text-[#172033] text-sm">{customer.name}</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="flex-shrink-0 text-[#64748B] text-[10px]">Destination</span>
                  <p className="text-[#172033] text-sm">{customer.deliveryLocation !== '—' ? customer.deliveryLocation : 'Not specified'}</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="flex-shrink-0 text-[#64748B] text-[10px]">Zone</span>
                  <p className="text-[#172033] text-sm">{order.delivery_zone_name || '—'}</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="flex-shrink-0 text-[#64748B] text-[10px]">Delivery Method</span>
                  <p className="text-[#172033] text-sm">{order.delivery_method || (order.payment_method === 'cash_on_delivery' ? 'Cash on Delivery' : 'Standard Delivery')}</p>
                </div>
                {order.is_outside_nairobi && (
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-[#64748B] text-[10px]">Coverage</span>
                    <p className="text-[#172033] text-sm font-bold text-[#B91C1C]">Outside Nairobi — Manual Arrangement</p>
                  </div>
                )}
                <div className="flex items-start gap-2 border-t border-[#E5EAF2] pt-3">
                  <span className="flex-shrink-0 text-[#64748B] text-[10px]">Delivery Fee</span>
                  <p className="text-[#172033] text-sm font-bold">{formatKES(deliveryFee)}</p>
                </div>
                {order.rider_quotation_kes !== null && order.rider_quotation_kes !== undefined && order.rider_quotation_kes > 0 && (
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-[#64748B] text-[10px]">Rider Quotation</span>
                    <p className="text-[#172033] text-sm">{formatKES(order.rider_quotation_kes)}</p>
                  </div>
                )}
                {order.coordination_fee_kes && order.coordination_fee_kes > 0 && (
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-[#64748B] text-[10px]">Coordination Fee</span>
                    <p className="text-[#172033] text-sm">{formatKES(order.coordination_fee_kes)}</p>
                  </div>
                )}
                {order.delivery_fee_override_kes !== null && order.delivery_fee_override_kes !== undefined && (
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-[#64748B] text-[10px]">Manual Override</span>
                    <p className="text-[#172033] text-sm font-bold text-[#B91C1C]">{formatKES(order.delivery_fee_override_kes)}</p>
                  </div>
                )}
                <div className="flex items-start gap-2">
                  <span className="flex-shrink-0 text-[#64748B] text-[10px]">Fee Confirmed</span>
                  <p className={`text-[#172033] text-sm font-bold ${order.delivery_fee_confirmed_by_customer ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                    {order.delivery_fee_confirmed_by_customer ? 'Yes — ' + formatNairobi(order.delivery_confirmed_at) : 'No'}
                  </p>
                </div>
                {order.delivery_status && (
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-[#64748B] text-[10px]">Delivery Status</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${order.delivery_status === 'delivered' ? 'bg-[#D1FAE5] text-[#15803D]' : order.delivery_status === 'dispatched' ? 'bg-[#DBEAFE] text-[#1E40AF]' : 'bg-[#F3F4F6] text-[#64748B]'} text-[10px] font-bold`}>
                      {order.delivery_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                )}
                {order.delivery_notes && (
                  <div className="flex items-start gap-2">
                    <span className="flex-shrink-0 text-[#64748B] text-[10px]">Delivery Notes</span>
                    <p className="text-[#172033] text-sm">{order.delivery_notes}</p>
                  </div>
                )}
              </div>
            </section>

            {/* Order Totals */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#1674E8]" /> Order Summary
              </h2>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-[#64748B]">Subtotal</span>
                  <span className="text-[#172033] font-semibold">{formatKES(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-[#64748B]">Discount</span>
                    <span className="text-[#172033] font-semibold">-{formatKES(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-[#64748B]">Delivery Fee</span>
                  <span className="text-[#172033] font-semibold">{formatKES(deliveryFee)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E5EAF2]">
                  <span className="text-[#172033] font-bold text-base">Total</span>
                  <span className="text-[#1674E8] font-bold text-lg">{formatKES(total)}</span>
                </div>
              </div>
            </section>

            {/* Invoice */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#1674E8]" /> Invoice
              </h2>
              {invoice ? (
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-[#64748B] text-sm">Invoice Number</span>
                    <span className="text-[#172033] text-sm font-bold">{invoice.invoice_number}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#64748B]">Issue Date</span>
                    <span className="text-[#172033]">{formatNairobi(invoice.issued_at)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#64748B]">Payment Status</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${invoice.payment_status === 'paid' ? 'bg-[#D1FAE5] text-[#15803D] border border-[#86EFAC]' : 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'}`}>
                      {invoice.payment_status.charAt(0).toUpperCase() + invoice.payment_status.slice(1)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-2 border-t border-[#E5EAF2]">
                    <span className="text-[#172033]">Total</span>
                    <span className="text-[#1674E8]">{formatKES(invoice.total)}</span>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => { setInvoiceModal(true) }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 py-2 text-xs font-bold text-[#172033] hover:bg-[#F5F7FB] transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Invoice
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadInvoice}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1674E8] bg-[#1674E8] px-3 py-2 text-xs font-bold text-white hover:bg-[#0F5FC4] transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" /> Download PDF
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-[#64748B]">
                  <FileText className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
                  <p className="text-sm">No invoice generated yet.</p>
                  <button
                    type="button"
                    onClick={handleGenerateInvoice}
                    disabled={saving}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#1674E8] bg-[#1674E8] px-3 py-2 text-xs font-bold text-white disabled:opacity-50 transition-colors"
                  >
                    {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} Generate Invoice
                  </button>
                </div>
              )}
            </section>

            {/* Returns & Refunds */}
            <section className="rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
                <RotateCcw className="h-3.5 w-3.5 text-[#1674E8]" /> Returns & Refunds
              </h2>
              {returnsList.length ? (
                <div className="space-y-3">
                  {returnsList.map((ret: any) => (
                    <div key={ret.id} className="border border-[#E5EAF2] rounded-lg p-3 bg-[#F5F7FB]">
                      <div className="flex justify-between mb-1">
                        <span className="text-[#64748B] text-[10px] font-bold uppercase tracking-wider">{ret.reference || 'Return'}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] text-[9px] font-bold`}>
                          {ret.status?.replace(/_/g, ' ') || '—'}
                        </span>
                      </div>
                      <p className="text-[#64748B] text-[10px]">{ret.reason_category || 'Return request'}</p>
                      <div className="mt-2 flex justify-between">
                        <span className="text-[#172033] text-sm font-bold">{formatNairobi(ret.created_at)}</span>
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/returns`)}
                          className="inline-flex items-center gap-1 rounded border border-[#E5EAF2] bg-white px-2 py-1 text-[10px] font-bold text-[#1674E8] hover:bg-[#F5F7FB] transition-colors"
                        >
                          <LinkIcon className="h-3 w-3" /> View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 text-[#64748B]">
                  <RotateCcw className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
                  <p className="text-sm">No return or refund requests for this order.</p>
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Order Action Bar */}
        <section className="mt-8 rounded-xl border border-[#E5EAF2] bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-[#172033] font-display text-sm font-bold flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-[#1674E8]" /> Order Actions
          </h2>
          <div className="grid gap-3 lg:grid-cols-4">
            {getPrimaryActions().map((action, idx) => (
              <button
                key={idx}
                type="button"
                onClick={action.onClick}
                disabled={saving}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border-2 px-3 py-2.5 text-xs font-bold transition-colors ${
                  action.variant === 'primary'
                    ? 'border-[#1674E8] bg-[#1674E8] text-white hover:bg-[#0F5FC4]'
                    : 'border-[#E5EAF2] bg-white text-[#172033] hover:bg-[#F5F7FB]'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {action.label === 'Verify Payment' && <ShieldCheck className="h-3.5 w-3.5" />}
                {action.label === 'Confirm Order' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {action.label === 'Mark Processing' && <Package className="h-3.5 w-3.5" />}
                {action.label === 'Ready for Delivery' && <Truck className="h-3.5 w-3.5" />}
                {action.label === 'Mark Dispatched' && <Truck className="h-3.5 w-3.5" />}
                {action.label === 'Mark Delivered' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {action.label}
              </button>
            ))}
            {getSecondaryActions().map((action, idx) => (
              <button
                key={idx}
                type="button"
                onClick={action.onClick}
                disabled={saving}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border-2 px-3 py-2.5 text-xs font-bold transition-colors ${
                  action.variant === 'destructive'
                    ? 'border-[#B91C1C] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]'
                    : 'border-[#E5EAF2] bg-white text-[#172033] hover:bg-[#F5F7FB]'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {action.label === 'Contact Customer' && <Phone className="h-3.5 w-3.5" />}
                {action.label === 'Cancel Order' && <ShieldAlert className="h-3.5 w-3.5" />}
                {action.label}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Payment Verification Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setPaymentModal(false)} />
          <div className="relative bg-white rounded-xl border border-[#E5EAF2] p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="mb-3 text-[#172033] font-display text-lg font-bold">Verify M-PESA Payment</h3>
            <p className="mb-4 text-[#64748B] text-sm">Enter the M-PESA transaction reference and amount to verify this order's payment.</p>
            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div>
                <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Transaction Reference</label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value.toUpperCase())}
                  placeholder="e.g. NLJ423RX91"
                  className="w-full rounded-lg border border-[#E5EAF2] bg-white px-3 py-2 text-sm outline-none focus:border-[#1674E8]"
                />
              </div>
              <div>
                <label className="block text-[#64748B] text-[10px] font-bold uppercase tracking-wider">Verified Amount (KSh)</label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  step="0.01"
                  className="w-full rounded-lg border border-[#E5EAF2] bg-white px-3 py-2 text-sm outline-none focus:border-[#1674E8]"
                />
              </div>
              <div className="flex gap-2 mt-6">
                <button type="button" onClick={() => setPaymentModal(false)} className="flex-1 rounded-lg border border-[#E5EAF2] bg-white px-3 py-2 text-xs font-bold text-[#64748B] hover:bg-[#F5F7FB] transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={saving || !paymentRef || !paymentAmount} className="flex-1 rounded-lg border-2 border-[#1674E8] bg-[#1674E8] px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50 transition-colors">
                  {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />} Confirm Verification
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setCancelModal(false)} />
          <div className="relative bg-white rounded-xl border border-[#E5EAF2] p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="mb-3 text-[#172033] font-display text-lg font-bold">Cancel Order</h3>
            <p className="mb-4 text-[#64748B] text-sm">Cancelling this order will change its status to cancelled. This cannot be undone.</p>
            <div className="flex gap-2 mt-6">
              <button type="button" onClick={() => setCancelModal(false)} className="flex-1 rounded-lg border border-[#E5EAF2] bg-white px-3 py-2 text-xs font-bold text-[#64748B] hover:bg-[#F5F7FB] transition-colors">
                Keep Order
              </button>
              <button type="button" onClick={handleCancelOrder} disabled={saving} className="flex-1 rounded-lg border-2 border-[#B91C1C] bg-[#FEE2E2] px-3 py-2.5 text-xs font-bold text-[#B91C1C] disabled:opacity-50 transition-colors">
                {saving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ShieldAlert className="h-3.5 w-3.5" />} Cancel Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Preview Modal */}
      {invoiceModal && invoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setInvoiceModal(false)} />
          <div className="relative bg-white rounded-xl border border-[#E5EAF2] p-6 max-w-3xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[#172033] font-display text-lg font-bold">Invoice #{invoice.invoice_number}</h3>
              <button type="button" onClick={() => setInvoiceModal(false)} className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F5F7FB] hover:text-[#172033] transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto max-h-[calc(100vh-140px)]">
              <InvoiceDocument view={buildInvoiceView()!} />
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}
