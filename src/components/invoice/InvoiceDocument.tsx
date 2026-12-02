import { formatKES } from '@/lib/commerce'

const LOGO_URL = 'https://nhhghvtaithxtklaumbq.supabase.co/storage/v1/object/public/invoices/logo.png'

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
  if (method === 'mpesa_paybill') return 'M-PESA'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  return (method || '').replace(/_/g, ' ') || '—'
}

/** The single master OREMITECH invoice — used for preview, on-screen view and print. */
export default function InvoiceDocument({ view }: { view: InvoiceView }) {
  const paid = view.paymentStatus === 'paid'
  const isProforma = view.isProforma || view.paymentStatus === 'pending'

  const orderRef = isProforma && (!view.orderNumber || view.orderNumber === 'Pending order')
    ? 'Proforma: no order number yet'
    : view.orderNumber

  const customerName = toTitleCase(view.customer.name || 'Customer')
  const customerPhone = view.customer.phone ? formatKenyanPhone(view.customer.phone) : '—'

  // Use delivery address if available, otherwise billing address, as the single customer address
  const customerAddress = view.customer.deliveryAddress || view.customer.billingAddress || '—'

  // Payment status display: PAID only when verified server-side, otherwise PENDING
  const paymentStatusLabel = paid ? 'PAID' : 'PENDING'
  const amountPaid = paid ? (view.amountPaid ?? view.total) : 0
  const balanceDue = paid ? 0 : view.total

  return (
    <article className="invoice-doc mx-auto w-full max-w-[820px] bg-white text-[#101d38] shadow-sm print:max-w-none print:shadow-none" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Header band - navy with logo, company, website, INVOICE (always), number */}
      <header className="flex items-start justify-between gap-4 bg-[#101d38] px-8 py-7 text-white print:px-8 invoice-print-header">
        <div className="flex items-center gap-3">
          <img 
            src={LOGO_URL} 
            alt="OREMITECH" 
            className="h-12 w-12" 
            style={{ width: 48, height: 48 }}
            onError={(e) => { e.currentTarget.src = '/images/products/laptop-placeholder.svg' }}
          />
          <div>
            <p className="font-display text-xl font-black tracking-tight">{view.business.name}</p>
            <p className="text-[10px] text-slate-300">{view.business.website}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-black tracking-wide invoice-print-title">INVOICE</p>
          <p className="text-[11px] text-slate-300">{view.invoiceNumber}</p>
        </div>
      </header>

      {/* Invoice date */}
      <div className="border-b border-[#e5eeeb] px-8 py-3 invoice-print-date">
        <p className="text-sm font-semibold text-[#101d38]">Invoice date: {dateLabel(view.issuedAt)}</p>
      </div>

      {/* Single customer block */}
      <div className="border-b border-[#e5eeeb] px-8 py-5 invoice-print-parties">
        <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">CUSTOMER</p>
        <p className="mt-1 font-bold">{customerName}</p>
        {view.customer.email && <p className="text-[#58716a]">{view.customer.email}</p>}
        {view.customer.phone && <p className="text-[#58716a]">{customerPhone}</p>}
        <p className="mt-1 text-[#58716a]">{customerAddress}</p>
      </div>

      {/* Items table */}
      <div className="px-8 py-5 invoice-print-table">
        <table className="w-full border-collapse text-sm" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr className="bg-[#101d38] text-white">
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

        {/* Financial summary - Subtotal, Delivery, Grand Total */}
        <div className="ml-auto mt-5 max-w-xs space-y-1.5 text-sm invoice-print-totals">
          <div className="flex justify-between"><span className="text-[#58716a]">Subtotal</span><span className="font-semibold">{formatKES(view.subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-[#58716a]">Delivery</span><span className="font-semibold">{formatKES(view.deliveryFee)}</span></div>
          <div className="flex justify-between border-t border-[#e5eeeb] pt-2 text-base font-extrabold"><span>Grand total</span><span className="text-[#1674e8]">{formatKES(view.total)}</span></div>
        </div>
      </div>

      {/* Payment information - clear status, amount paid, balance due */}
      <div className="border-t border-[#e5eeeb] px-8 py-4 text-sm invoice-print-payment">
        <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">PAYMENT</p>
        <p className="mt-1">
          Method: {methodLabel(view.payment.method)} · Status: {paymentStatusLabel}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-[#58716a]">Amount paid</p>
            <p className="font-semibold">{formatKES(amountPaid)}</p>
          </div>
          <div>
            <p className="text-[#58716a]">Balance due</p>
            <p className="font-semibold {balanceDue > 0 ? 'text-[#b45309]' : 'text-[#16a34a]'}">{formatKES(balanceDue)}</p>
          </div>
        </div>
        {paid && view.payment.reference && <p className="mt-1 text-[#58716a]">Transaction reference: {view.payment.reference}</p>}
      </div>

      {/* Footer - business name, location, email, phone */}
      <footer className="border-t border-[#e5eeeb] bg-[#f5f7fa] px-8 py-4 text-[10px] text-[#58716a] invoice-print-footer">
        <p>{view.business.name}{view.business.location ? ` · ${view.business.location}` : ''}{view.business.email ? ` · ${view.business.email}` : ''}{view.business.phone ? ` · ${view.business.phone}` : ''}</p>
      </footer>
    </article>
  )
}