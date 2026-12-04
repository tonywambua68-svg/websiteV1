import { formatKES } from '@/lib/commerce'
import { OREMITECH_LOGO_DATA_URI } from './logo.svg'

const LOGO_URL = OREMITECH_LOGO_DATA_URI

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
  if (method === 'mpesa_paybill') return 'M-PESA PayBill'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  return (method || '').replace(/_/g, ' ') || '—'
}

function badgeColor(status: 'pending' | 'paid' | 'refunded') {
  if (status === 'paid') return 'bg-[#16a34a] text-white'
  if (status === 'refunded') return 'bg-[#6b7280] text-white'
  return 'bg-[#f59e0b] text-[#0A192F]'
}

function badgeText(status: 'pending' | 'paid' | 'refunded', isProforma: boolean) {
  if (status === 'paid') return 'PAID'
  if (status === 'refunded') return 'REFUNDED'
  return isProforma ? 'PROFORMA INVOICE' : 'TAX INVOICE'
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
  const customerAddress = view.customer.deliveryAddress || view.customer.billingAddress || '—'

  const paymentStatusLabel = paid ? 'PAID' : 'PENDING'
  const amountPaid = paid ? (view.amountPaid ?? view.total) : 0
  const balanceDue = paid ? 0 : view.total

  const docTitle = isProforma ? 'PROFORMA INVOICE' : 'TAX INVOICE / RECEIPT'

  return (
    <article className="invoice-print-root mx-auto w-full max-w-[820px] bg-white text-[#0A192F] shadow-sm print:max-w-none print:shadow-none print:border-0" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* ============ HEADER BANNER ============ */}
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#0A192F] px-8 py-7 text-white print:px-8 invoice-print-header page-break-inside-avoid">
        <div className="flex items-center gap-4">
          <img
            src={LOGO_URL}
            alt="OREMITECH KENYA"
            className="h-12 w-12"
            style={{ width: 48, height: 48 }}
            loading="eager"
            decoding="sync"
          />
          <div>
            <p className="font-display text-xl font-black tracking-tight leading-none">{view.business.name}</p>
            <p className="text-[10px] leading-tight text-[#94a3b8]">
              {view.business.website}<br />
              {view.business.email}<br />
              {view.business.phone} · {view.business.location}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-black tracking-wide leading-tight invoice-print-title">{docTitle}</p>
          <p className="text-xs font-bold text-[#94a3b8] tracking-wider uppercase">INVOICE #{view.invoiceNumber}</p>
          <p className="text-xs font-bold text-[#94a3b8] tracking-wider uppercase">Invoice date: {dateLabel(view.issuedAt)}</p>
          <span className={`mt-2 inline-block px-3 py-1 rounded text-[10px] font-bold ${badgeColor(view.paymentStatus)}`}>
            {badgeText(view.paymentStatus, isProforma)}
          </span>
        </div>
      </header>

      {/* ============ BILLING & ORDER META GRID ============ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-8 py-5 border-b border-[#e5eeeb] invoice-print-parties page-break-inside-avoid">
        <div className="space-y-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1674e8]">BILLED TO</p>
          <p className="text-base font-bold text-[#0A192F]">{customerName}</p>
          {view.customer.email && <p className="text-sm text-[#58716a]">{view.customer.email}</p>}
          {view.customer.phone && <p className="text-sm text-[#58716a]">{customerPhone}</p>}
          <p className="text-sm text-[#58716a]">{customerAddress}</p>
        </div>
        <div className="space-y-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1674e8]">ORDER DETAILS</p>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between border-b border-[#e5eeeb] pb-1">
              <span className="text-[#58716a]">Order ID</span>
              <span className="font-semibold text-[#0A192F]">{orderRef}</span>
            </div>
            <div className="flex justify-between border-b border-[#e5eeeb] pb-1">
              <span className="text-[#58716a]">Payment method</span>
              <span className="font-semibold text-[#0A192F]">{methodLabel(view.payment.method)}</span>
            </div>
            <div className="flex justify-between border-b border-[#e5eeeb] pb-1">
              <span className="text-[#58716a]">Payment status</span>
              <span className={`font-semibold ${paid ? 'text-[#16a34a]' : 'text-[#f59e0b]'}`}>{paymentStatusLabel}</span>
            </div>
            {view.payment.reference && (
              <div className="flex justify-between border-b border-[#e5eeeb] pb-1">
                <span className="text-[#58716a]">Transaction ref</span>
                <span className="font-semibold text-[#0A192F]">{view.payment.reference}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============ LINE ITEMS TABLE ============ */}
      <div className="px-8 py-5 invoice-print-table page-break-inside-avoid">
        <table className="w-full border-collapse text-sm" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr className="bg-[#f5f7fa] text-[#58716a]">
              <th className="px-3 py-3 text-left font-bold text-[10px] uppercase" style={{ width: '4%' }}>#</th>
              <th className="px-3 py-3 text-left font-bold text-[10px] uppercase" style={{ width: '41%' }}>ITEM DESCRIPTION</th>
              <th className="px-3 py-3 text-right font-bold text-[10px] uppercase" style={{ width: '8%' }}>QTY</th>
              <th className="px-3 py-3 text-right font-bold text-[10px] uppercase" style={{ width: '20%' }}>UNIT PRICE</th>
              <th className="px-3 py-3 text-right font-bold text-[10px] uppercase" style={{ width: '27%' }}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((it, i) => (
              <tr key={`${it.name}-${i}`} className={`border-b border-[#e5eeeb] ${i % 2 === 1 ? 'bg-[#f8fafc]' : ''} page-break-inside-avoid`}>
                <td className="px-3 py-3 text-center text-[#58716a] font-semibold">{i + 1}</td>
                <td className="px-3 py-3 font-semibold text-[#0A192F]">
                  {it.name}{it.model ? <span className="text-[#58716a] text-xs block mt-0.5">({it.model})</span> : null}
                </td>
                <td className="px-3 py-3 text-right text-[#0A192F]">{it.quantity}</td>
                <td className="px-3 py-3 text-right invoice-print-money">{formatKES(it.unitPrice)}</td>
                <td className="px-3 py-3 text-right font-bold text-[#0A192F] invoice-print-money">{formatKES(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ============ TOTALS & PAYMENT SUMMARY ============ */}
      <div className="px-8 py-5 border-t border-[#e5eeeb] invoice-print-totals page-break-inside-avoid">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#58716a]">Subtotal</span>
              <span className="font-semibold text-[#0A192F]">{formatKES(view.subtotal)}</span>
            </div>
            {Number(view.discount) > 0 && (
              <div className="flex justify-between">
                <span className="text-[#58716a]">Discount</span>
                <span className="font-semibold text-[#0A192F]">−{formatKES(view.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#58716a]">Delivery fee</span>
              <span className="font-semibold text-[#0A192F]">{formatKES(view.deliveryFee)}</span>
            </div>
          </div>
          <div className="w-full md:w-96 border border-[#e5eeeb] rounded-xl p-5 bg-[#f8fafc] shadow-sm">
            <div className="flex justify-between border-b border-[#e5eeeb] pb-3 mb-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#58716a]">GRAND TOTAL</span>
              <span className="text-xl font-black text-[#0A192F]">{formatKES(view.total)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[#58716a]">Amount paid</span>
              <span className={`font-semibold ${paid ? 'text-[#16a34a]' : 'text-[#0A192F]'}`}>{formatKES(amountPaid)}</span>
            </div>
            <div className="flex justify-between text-sm mt-2">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#58716a]">Balance due</span>
              <span className={`font-bold ${balanceDue > 0 ? 'text-[#b45309]' : 'text-[#16a34a]'}`}>{formatKES(balanceDue)}</span>
            </div>
            {paid && view.payment.reference && (
              <div className="mt-3 pt-3 border-t border-[#e5eeeb] text-xs text-[#58716a]">
                Transaction reference: {view.payment.reference}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============ FOOTER ============ */}
      <footer className="border-t border-[#e5eeeb] bg-[#f5f7fa] px-8 py-5 text-[10px] text-[#58716a] invoice-print-footer page-break-inside-avoid">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
          <div className="space-y-1">
            <p className="font-bold text-[#0A192F]">Thank you for choosing OREMITECH KENYA.</p>
            <p className="text-sm">
              Items purchased are covered by our standard return and warranty policy.
              For returns, warranty claims, or delivery support, contact us within 7 days of delivery.
            </p>
          </div>
          <div className="text-right">
            <p className="font-semibold text-[#0A192F]">{view.business.name}</p>
            <p>{view.business.location}</p>
            <p>{view.business.email} · {view.business.phone}</p>
            <p>{view.business.website}</p>
          </div>
        </div>
      </footer>
    </article>
  )
}
