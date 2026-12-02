import { formatKES } from '@/lib/commerce'

export interface InvoiceViewItem {
  name: string
  model?: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface InvoiceView {
  invoiceNumber: string
  issuedAt?: string | null
  orderNumber: string
  paymentStatus: 'pending' | 'paid' | 'refunded'
  currency?: string
  business: {
    name: string
    website: string
    email?: string
    phone?: string
    location?: string
    taxPin?: string | null
  }
  customer: {
    name: string
    email?: string | null
    phone?: string
    billingAddress?: string | null
    deliveryAddress?: string | null
  }
  items: InvoiceViewItem[]
  subtotal: number
  discount: number
  deliveryFee: number
  tax?: number
  total: number
  amountPaid?: number
  balance?: number
  payment: {
    method?: string
    reference?: string | null
    status?: string
    paidAt?: string | null
  }
  isProforma?: boolean
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function formatKenyanPhone(raw: string): string {
  const d = String(raw || '').replace(/\D/g, '')
  if (/^254\d{9}$/.test(d)) return `+254 ${d.slice(3, 6)} ${d.slice(6, 9)}`
  if (/^0\d{9}$/.test(d)) return `+254 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
  return raw
}

function dateLabel(value?: string | null): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(new Date(value))
}

function methodLabel(method?: string): string {
  if (method === 'mpesa_paybill') return 'M-PESA STK Push'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  return (method || '').replace(/_/g, ' ') || '—'
}

/** The single master OREMITECH invoice — used for preview, on-screen view and print. */
export default function InvoiceDocument({ view }: { view: InvoiceView }) {
  const paid = view.paymentStatus === 'paid'
  const balance = view.balance ?? Math.max(0, view.total - (view.amountPaid ?? 0))
  const isProforma = view.isProforma || view.paymentStatus === 'pending'

  const orderRef = isProforma && (!view.orderNumber || view.orderNumber === 'Pending order')
    ? 'Proforma: no order number yet'
    : view.orderNumber

  const customerName = toTitleCase(view.customer.name || 'Customer')
  const customerPhone = view.customer.phone ? formatKenyanPhone(view.customer.phone) : '—'

  return (
    <article className="invoice-doc mx-auto w-full max-w-[820px] bg-white text-[#101d38] shadow-sm print:max-w-none print:shadow-none">
      {/* Header band */}
      <header className="flex items-start justify-between gap-4 bg-[#101d38] px-8 py-7 text-white print:px-8 invoice-print-header">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center" style={{ width: 48, height: 48 }}>
            <svg viewBox="0 0 32 32" className="h-12 w-12" role="img" aria-label="OREMITECH">
              <rect width="32" height="32" rx="7" fill="#101820" />
              <path d="M10 22V10h4v12z" fill="#087BFF" />
              <path d="M18 10l6 12h-4.5L15 13z" fill="#00C8E8" />
            </svg>
          </div>
          <div>
            <p className="font-display text-xl font-black tracking-tight">{view.business.name}</p>
            <p className="text-[11px] text-slate-300">Technology. Quality. Smart Choices.</p>
            <p className="text-[10px] text-slate-400">{view.business.website}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-black tracking-wide invoice-print-title">INVOICE</p>
          <p className="text-[11px] text-slate-300">{view.invoiceNumber}</p>
        </div>
      </header>

      {/* Status badge + meta */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e5eeeb] px-8 py-4 invoice-print-info">
        <div className="flex items-center gap-3">
          <span className={`rounded px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white invoice-print-badge ${paid ? 'paid' : 'pending'}`}>
            {paid ? 'PAID' : view.paymentStatus === 'refunded' ? 'REFUNDED' : 'PENDING'}
          </span>
        </div>
        <div className="text-right text-xs">
          <p className="font-bold text-[#101d38]">Order reference: <span className="font-mono">{orderRef}</span></p>
          <p className="mt-1 text-[#58716a]">Invoice date: {dateLabel(view.issuedAt)}</p>
          {view.payment.paidAt && <p className="mt-1 text-[#58716a]">Payment date: {dateLabel(view.payment.paidAt)}</p>}
        </div>
      </div>

      {/* Customer / Delivery columns */}
      <div className="grid gap-6 border-b border-[#e5eeeb] px-8 py-5 text-xs sm:grid-cols-2 invoice-print-parties">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">BILL TO</p>
          <p className="mt-1 font-bold">{customerName}</p>
          {view.customer.email && <p className="text-[#58716a]">{view.customer.email}</p>}
          {view.customer.phone && <p className="text-[#58716a]">{customerPhone}</p>}
          {view.customer.billingAddress && <p className="mt-1 text-[#58716a]">{view.customer.billingAddress}</p>}
        </div>
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">DELIVER TO</p>
          <p className="mt-1 font-bold">{customerName}</p>
          {view.customer.deliveryAddress && <p className="text-[#58716a]">{view.customer.deliveryAddress}</p>}
        </div>
      </div>

      {/* Items table */}
      <div className="px-8 py-5 invoice-print-table">
        <table className="w-full border-collapse text-xs" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr className="bg-[#f5f7fa] text-[10px] uppercase tracking-wide text-[#58716a]">
              <th className="px-3 py-2 text-left font-bold" style={{ width: '45%' }}>PRODUCT</th>
              <th className="px-3 py-2 text-right font-bold" style={{ width: '10%' }}>QTY</th>
              <th className="px-3 py-2 text-right font-bold" style={{ width: '20%' }}>UNIT PRICE</th>
              <th className="px-3 py-2 text-right font-bold" style={{ width: '25%' }}>AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((it, i) => (
              <tr key={`${it.name}-${i}`} className={i % 2 ? 'bg-[#f5f7fa]' : ''}>
                <td className="border-b border-[#e5eeeb] px-3 py-2 font-semibold">
                  {it.name}{it.model ? <span className="text-[#58716a]"> ({it.model})</span> : null}
                </td>
                <td className="border-b border-[#e5eeeb] px-3 py-2 text-right">{it.quantity}</td>
                <td className="border-b border-[#e5eeeb] px-3 py-2 text-right invoice-print-money">{formatKES(it.unitPrice)}</td>
                <td className="border-b border-[#e5eeeb] px-3 py-2 text-right font-bold invoice-print-money">{formatKES(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Financial summary */}
        <div className="ml-auto mt-5 max-w-xs space-y-1.5 text-xs invoice-print-totals">
          <div className="flex justify-between"><span className="text-[#58716a]">Subtotal</span><span className="font-semibold">{formatKES(view.subtotal)}</span></div>
          {view.discount > 0 && <div className="flex justify-between"><span className="text-[#58716a]">Discount</span><span className="font-semibold text-[#b45309]">−{formatKES(view.discount)}</span></div>}
          <div className="flex justify-between"><span className="text-[#58716a]">Delivery</span><span className="font-semibold">{formatKES(view.deliveryFee)}</span></div>
          {(view.tax ?? 0) > 0 && <div className="flex justify-between"><span className="text-[#58716a]">Tax</span><span className="font-semibold">{formatKES(view.tax ?? 0)}</span></div>}
          <div className="flex justify-between border-t border-[#e5eeeb] pt-2 text-sm font-extrabold"><span>Grand total</span><span className="text-[#1674e8]">{formatKES(view.total)}</span></div>
          {paid && <div className="flex justify-between"><span className="text-[#58716a]">Amount paid</span><span className="font-semibold">{formatKES(view.amountPaid ?? view.total)}</span></div>}
          {paid && balance > 0 && <div className="flex justify-between"><span className="text-[#58716a]">Balance due</span><span className="font-semibold text-[#b45309]">{formatKES(balance)}</span></div>}
        </div>
      </div>

      {/* Payment information */}
      <div className="border-t border-[#e5eeeb] px-8 py-4 text-xs invoice-print-payment">
        <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">PAYMENT INFORMATION</p>
        <p className="mt-1">Method: {methodLabel(view.payment.method)} · Status: {paid ? 'Paid and confirmed' : 'Pending'}</p>
        {paid && view.payment.reference && <p className="text-[#58716a]">Transaction reference: {view.payment.reference}</p>}
        {view.business.taxPin && <p className="mt-1 text-[#58716a]">Tax PIN: {view.business.taxPin}</p>}
        {paid && view.payment.paidAt && <p className="mt-1 text-[#58716a]">Payment confirmed: {dateLabel(view.payment.paidAt)}</p>}
        {!paid && (
          <p className="mt-2 text-[11px] text-[#b45309] font-semibold">
            This is a payment-pending document, not proof of payment.
          </p>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-[#e5eeeb] bg-[#f5f7fa] px-8 py-4 text-[10px] text-[#58716a] invoice-print-footer">
        <p>{view.business.name}{view.business.location ? ` · ${view.business.location}` : ''}{view.business.email ? ` · ${view.business.email}` : ''}{view.business.phone ? ` · ${view.business.phone}` : ''}</p>
        <p className="mt-1">Computer-generated invoice. Tax details are shown only when verified and configured.</p>
      </footer>
    </article>
  )
}