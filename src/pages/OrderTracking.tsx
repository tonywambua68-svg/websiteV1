import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { orderStatusLabel, ORDER_STATUS_TONE } from '@/lib/orderStatus'
import { Package, Truck, CheckCircle, Clock, XCircle, MapPin, CreditCard, ImageOff, Download } from 'lucide-react'
import { requestInvoice, openInvoiceDownload } from '@/lib/invoice'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

interface OrderItem {
  product_id?: string | null
  name: string
  quantity: number
  unit_price: number
  line_total: number
  fulfilment: string
  image_url?: string | null
}

interface OrderHistory {
  status: string
  note: string | null
  created_at: string
}

interface PaymentRecord {
  status: string
  provider: string
  amount: number
  reference: string | null
  created_at: string
}

interface Shipment {
  status: string
  provider: string | null
  rider_name: string | null
  rider_phone: string | null
  waybill: string | null
  destination: string | null
  expected_delivery_at: string | null
  delivered_at: string | null
  delivery_confirmed_at: string | null
  proof_of_delivery_ref: string | null
  delivery_attempts: number | null
}

interface TrackResult {
  found: boolean
  reason?: string
  order_id?: string
  order_number?: string
  status?: string
  total?: number
  subtotal?: number
  discount?: number
  delivery_fee?: number
  currency?: string
  coupon_code?: string | null
  payment_method?: string | null
  requires_supplier_confirmation?: boolean
  delivery_location?: string
  delivery_instructions?: string | null
  delivery_method?: string | null
  delivery_zone_name?: string | null
  created_at?: string
  items?: OrderItem[]
  history?: OrderHistory[]
  payments?: PaymentRecord[]
  shipment?: Shipment | null
  payment_status?: string
}

function StatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'pending': return <Clock className="h-5 w-5 text-yellow-600" />
    case 'confirmed': return <CheckCircle className="h-5 w-5 text-blue-600" />
    case 'processing': return <Package className="h-5 w-5 text-purple-600" />
    case 'ready_for_delivery': return <Package className="h-5 w-5 text-indigo-600" />
    case 'dispatched': return <Truck className="h-5 w-5 text-indigo-600" />
    case 'delivered': return <CheckCircle className="h-5 w-5 text-green-600" />
    case 'cancelled': return <XCircle className="h-5 w-5 text-red-600" />
    default: return <Clock className="h-5 w-5 text-gray-600" />
  }
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <div className="mt-0.5 text-sm font-semibold text-ink">{value || '—'}</div>
    </div>
  )
}

export default function OrderTracking() {
  const [searchParams] = useSearchParams()
  const { isAuthenticated } = useAuthStore()
  const orderId = searchParams.get('id')

  const [searchOrderNumber, setSearchOrderNumber] = useState(searchParams.get('number') || '')
  const [searchPhone, setSearchPhone] = useState('')
  const [order, setOrder] = useState<TrackResult | null>(null)
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated || !orderId) return
    let active = true
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        const supabase = getSupabase()
        if (!supabase) throw new Error('Supabase client not available')
        const { data, error: rpcError } = await supabase.rpc('get_my_order', { p_order_id: orderId })
        if (rpcError) throw rpcError
        if (!active) return
        const result = data as TrackResult
        if (!result.found) {
          setOrder(null)
          setError(result.reason === 'forbidden' ? 'You do not have permission to view this order.' : 'We could not find that order.')
        } else {
          setOrder(result)
        }
        setSearched(true)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load order.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [isAuthenticated, orderId])

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setOrder(null)
    setSearched(false)

    if (!searchOrderNumber.trim() || !searchPhone.trim()) {
      setError('Please enter both your order number and phone number.')
      return
    }

    setLoading(true)
    try {
      const supabase = getSupabase()
      if (!supabase) throw new Error('Supabase client not available')
      const { data, error: rpcError } = await supabase.rpc('track_order', {
        p_number: searchOrderNumber.trim(),
        p_phone: searchPhone.trim(),
      })
      if (rpcError) throw rpcError
      const result = data as TrackResult
      setOrder(result.found ? result : null)
      setSearched(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to track order. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="wrap py-8">
      <div className="mb-8 flex items-center gap-2">
        <Package className="h-6 w-6 text-primary" />
        <h1 className="font-display text-3xl font-bold text-ink">Track Your Order</h1>
      </div>

      {!isAuthenticated && (
        <>
          <p className="mb-8 text-muted">
            Enter your order number and the phone number you used at checkout to see your order status and delivery details.
          </p>
          <form onSubmit={handleSearch} className="mb-8 max-w-xl space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-bold text-ink">Order Number</label>
                <input type="text" value={searchOrderNumber} onChange={(e) => setSearchOrderNumber(e.target.value)} placeholder="e.g., ORM-2026-0001" className="input !h-11 text-sm" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-bold text-ink">Phone Number</label>
                <input type="tel" value={searchPhone} onChange={(e) => setSearchPhone(e.target.value)} placeholder="e.g., 0712345678" className="input !h-11 text-sm" />
              </div>
            </div>
            <button type="submit" disabled={loading} className={`w-full rounded-lg py-3 font-bold text-white transition-colors ${loading ? 'cursor-not-allowed bg-muted' : 'bg-primary shadow-md hover:bg-primary-hover'}`}>
              {loading ? 'Looking up order…' : 'Track Order'}
            </button>
          </form>
        </>
      )}

      {isAuthenticated && !orderId && (
        <p className="mb-6 rounded-lg border border-line bg-blue-50 px-4 py-3 text-sm text-primary">
          Open an order from <span className="font-bold">My account → My orders</span> to view its live timeline, or use the guest lookup below.
        </p>
      )}

      {error && (
        <div className="mb-8 max-w-xl rounded-lg border border-error/20 bg-error/10 p-4 text-error">
          <XCircle className="mr-2 inline h-4 w-4" /> {error}
        </div>
      )}

      {searched && !loading && order && (
        <div className="max-w-3xl space-y-6">
          <div className="rounded-xl border border-line bg-card p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-ink">Order {order.order_number}</h2>
                <p className="text-sm text-muted">Placed on {formatNairobi(order.created_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                {order.payment_status === 'confirmed' && searchPhone && (
                  <button type="button" onClick={async () => { try { const r = await requestInvoice({ order_number: order.order_number, phone: searchPhone }); openInvoiceDownload(r) } catch (err) { setError((err as Error).message || 'Invoice unavailable.') } }} className="btn btn-primary !h-9 text-xs font-bold"><Download className="mr-1.5 h-4 w-4" />Invoice</button>
                )}
                <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${ORDER_STATUS_TONE[order.status || 'pending'] || 'bg-gray-100 text-gray-800'}`}>
                  <StatusIcon status={order.status || 'pending'} />
                  <span>{orderStatusLabel(order.status)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="Total" value={formatKES(order.total ?? 0)} />
              <Field label="Delivery" value={order.delivery_location} />
              <Field label="Payment" value={order.payment_method || order.payment_status || '—'} />
            </div>

            {order.requires_supplier_confirmation && (
              <div className="mt-3 rounded-lg border border-warning/20 bg-warning/10 p-3 text-sm font-medium text-warning">
                This order requires supplier confirmation before fulfilment begins.
              </div>
            )}
          </div>

          {(order.items && order.items.length > 0) && (
            <div>
              <h3 className="mb-3 text-lg font-bold text-ink">Order Items</h3>
              <div className="space-y-3">
                {order.items.map((item, i) => (
                  <div key={i} className="flex items-center gap-4 rounded-lg border border-line p-3">
                    <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name} loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
                      ) : (
                        <div className="grid h-full w-full place-items-center text-muted"><ImageOff className="h-5 w-5" /></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-ink">{item.name}</p>
                      <p className="text-xs text-muted">Qty: {item.quantity} · {formatKES(item.unit_price)} each</p>
                    </div>
                    <p className="text-sm font-bold text-ink">{formatKES(item.line_total)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-line bg-card p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink"><CreditCard className="h-4 w-4 text-primary" /> Payment breakdown</h3>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-muted"><span>Subtotal</span><span className="font-semibold text-ink">{formatKES(order.subtotal ?? 0)}</span></div>
              {(order.discount ?? 0) > 0 && <div className="flex justify-between text-muted"><span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</span><span className="font-semibold text-success">-{formatKES(order.discount ?? 0)}</span></div>}
              <div className="flex justify-between text-muted"><span>Delivery</span><span className="font-semibold text-ink">{formatKES(order.delivery_fee ?? 0)}</span></div>
              <div className="mt-1 flex justify-between border-t border-line pt-1 font-bold text-ink"><span>Total</span><span>{formatKES(order.total ?? 0)}</span></div>
            </div>
            {order.payments && order.payments.length > 0 && (
              <div className="mt-3 space-y-1 border-t border-line pt-3">
                {order.payments.map((p, i) => (
                  <div key={i} className="flex items-center justify-between text-xs text-muted">
                    <span className="capitalize">{p.provider} · {p.status}{p.reference ? ` · ${p.reference}` : ''}</span>
                    <span className="font-semibold text-ink">{formatKES(p.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-line bg-card p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-ink"><MapPin className="h-4 w-4 text-primary" /> Delivery details</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Location" value={order.delivery_location} />
              <Field label="Method" value={order.delivery_method} />
              <Field label="Zone" value={order.delivery_zone_name} />
              <Field label="Instructions" value={order.delivery_instructions} />
            </div>
            {order.shipment && (
              <div className="mt-3 rounded-lg border border-line bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">Shipment</p>
                <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <p className="text-muted">Status: <span className="font-semibold capitalize text-ink">{order.shipment.status.replace(/_/g, ' ')}</span></p>
                  {order.shipment.waybill && <p className="text-muted">Waybill: <span className="font-semibold text-ink">{order.shipment.waybill}</span></p>}
                  {order.shipment.rider_name && <p className="text-muted">Courier: <span className="font-semibold text-ink">{order.shipment.rider_name}{order.shipment.rider_phone ? ` · ${order.shipment.rider_phone}` : ''}</span></p>}
                  {order.shipment.expected_delivery_at && <p className="text-muted">Expected: <span className="font-semibold text-ink">{formatNairobi(order.shipment.expected_delivery_at)}</span></p>}
                  {order.shipment.delivered_at && <p className="text-muted">Delivered: <span className="font-semibold text-ink">{formatNairobi(order.shipment.delivered_at)}</span></p>}
                  {order.shipment.proof_of_delivery_ref && <p className="text-muted">POD ref: <span className="font-semibold text-ink">{order.shipment.proof_of_delivery_ref}</span></p>}
                </div>
              </div>
            )}
          </div>

          {(order.history && order.history.length > 0) && (
            <div>
              <h3 className="mb-3 text-lg font-bold text-ink">Status History</h3>
              <div className="space-y-3">
                {order.history.map((h, i) => (
                  <div key={i} className="flex items-start gap-3 rounded-lg border border-line p-3">
                    <div className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-full text-xs font-bold ${ORDER_STATUS_TONE[h.status] || 'bg-gray-100 text-gray-800'}`}>
                      {h.status.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-ink">{orderStatusLabel(h.status)}</p>
                      {h.note && <p className="text-xs text-muted">{h.note}</p>}
                    </div>
                    <div className="text-xs text-muted">{formatNairobi(h.created_at)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {searched && !loading && !order && error === null && (
        <div className="max-w-xl py-12 text-center">
          <Package className="mx-auto mb-4 h-16 w-16 text-gray-400" />
          <h3 className="mb-2 text-xl font-bold text-ink">No Orders Found</h3>
          <p className="text-muted">We couldn&rsquo;t find an order matching that order number and phone number.</p>
        </div>
      )}
    </div>
  )
}