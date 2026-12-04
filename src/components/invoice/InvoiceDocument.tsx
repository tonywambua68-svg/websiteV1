import { formatKES } from '@/lib/commerce'
import { OREMITECH_LOGO_DATA_URI } from './logo.svg'

const LOGO_URL = OREMITECH_LOGO_DATA_URI

export interface InvoiceViewItem {
  name: string
  model?: string | null
  imageUrl?: string | null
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
  if (method === 'mpesa_paybill') return 'M-Pesa'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  if (method === 'card') return 'Card'
  return (method || '').replace(/_/g, ' ') || '—'
}

function badgeFor(status: 'pending' | 'paid' | 'refunded', isProforma: boolean) {
  if (status === 'paid') return { label: 'PAID', color: 'bg-[#16a34a] text-white' }
  if (status === 'refunded') return { label: 'REFUNDED', color: 'bg-[#6b7280] text-white' }
  return isProforma ? { label: 'PENDING', color: 'bg-[#f59e0b] text-[#0A192F]' } : { label: 'PENDING', color: 'bg-[#f59e0b] text-[#0A192F]' }
}

function titleFor(status: 'pending' | 'paid' | 'refunded', isProforma: boolean) {
  if (status === 'paid') return 'TAX INVOICE / RECEIPT'
  return 'PROFORMA INVOICE'
}

/** Single master OREMITECH invoice — used for preview modal, Print / Save PDF, and email PDF attachment. */
export default function InvoiceDocument({ view }: { view: InvoiceView }) {
  const paid = view.paymentStatus === 'paid'
  const isProforma = view.isProforma || view.paymentStatus === 'pending'

  const docTitle = titleFor(view.paymentStatus, isProforma)
  const { label: statusLabel, color: statusColor } = badgeFor(view.paymentStatus, isProforma)

  const orderRef = view.orderNumber || '—'
  const invoiceDate = dateLabel(view.issuedAt)
  const invoiceNumber = view.invoiceNumber

  const customerName = view.customer.name || 'Customer'
  const customerEmail = view.customer.email || '—'
  const customerPhone = view.customer.phone ? formatKenyanPhone(view.customer.phone) : '—'
  const customerAddress = view.customer.deliveryAddress || view.customer.billingAddress || '—'

  const paymentMethod = methodLabel(view.payment.method)
  const deliveryMethod = 'Door Delivery'
  const paymentStatusText = paid ? 'PAID' : 'PENDING'

  const amountPaid = paid ? (view.amountPaid ?? view.total) : 0
  const balanceDue = paid ? 0 : (view.balance ?? view.total)

  const businessName = view.business.name || 'OREMITECH'
  const businessWebsite = view.business.website || 'oremitech.co.ke'
  const businessEmail = view.business.email || 'support@oremitech.co.ke'
  const businessPhone = view.business.phone || '+254 143 198 930'
  const businessLocation = view.business.location || 'Nairobi, Kenya'

  const headerBg = isProforma ? '#FFFFFF' : '#0A192F'
  const headerColor = isProforma ? '#111827' : '#FFFFFF'
  const contactColor = isProforma ? '#4B5563' : '#94a3b8'
  const borderColor = isProforma ? '#D1D5DB' : '#1674E8'

  return (
    <article className="invoice-print-root mx-auto w-full max-w-[820px] bg-white text-[#111827] print:max-w-none print:shadow-none print:border-0" style={{ fontFamily: 'Inter, Roboto, system-ui, -apple-system, sans-serif', color: '#111827' }}>
      {/* ============ SPLIT TOP HEADER ============ */}
      <header className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 px-8 py-8 print:px-8 invoice-print-header page-break-inside-avoid"
              style={{ background: headerBg, color: headerColor, borderBottom: `3px solid ${borderColor}` }}>
        {/* Left Column: Logo + company details */}
        <div className="flex items-start gap-4">
          <div className="flex items-center gap-3">
            <img
              src={LOGO_URL}
              alt="OREMITECH"
              className="h-12 w-12"
              style={{ width: 48, height: 48 }}
              loading="eager"
              decoding="sync"
            />
            <div className="flex flex-col">
              <p className="font-display text-xl font-black tracking-tight leading-none">{businessName}</p>
              <div className="space-y-1 text-[10px]">
                <p className={isProforma ? 'text-[#4B5563]' : 'text-[#94a3b8]'}>{businessWebsite}</p>
                <p className={isProforma ? 'text-[#4B5563]' : 'text-[#94a3b8]'}>{businessEmail}</p>
                <p className={isProforma ? 'text-[#4B5563]' : 'text-[#94a3b8]'}>{businessPhone}</p>
                <p className={isProforma ? 'text-[#4B5563]' : 'text-[#94a3b8]'}>{businessLocation}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Title + status badge + invoice meta */}
        <div className={`text-right ${isProforma ? 'flex-1' : ''} page-break-inside-avoid`}>
          <p className="font-display text-2xl font-black tracking-wide leading-tight invoice-print-title"
             style={{ color: headerColor }}>
            {docTitle}
          </p>
          <span className={`mt-1.5 inline-block px-3 py-1 rounded text-[10px] font-bold uppercase ${statusColor}`}>
            {statusLabel}
          </span>
          <div className="mt-3 space-y-1 text-right">
            <p className={`text-xs font-bold ${isProforma ? 'text-[#4B5563]' : 'text-[#94a3b8]'}`}>Invoice #: {invoiceNumber}</p>
            <p className={`text-xs font-bold ${isProforma ? 'text-[#4B5563]' : 'text-[#94a3b8]'}`}>Invoice Date: {invoiceDate}</p>
          </div>
        </div>
      </header>

      {/* ============ CUSTOMER & ORDER METADATA GRID ============ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-8 py-6 border-b border-[#D1D5DB] invoice-print-parties page-break-inside-avoid">
        <div className="space-y-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1674E8]">BILLED TO</p>
          <div className="space-y-2 text-sm">
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Customer Name:</span>
              <span className="font-semibold text-[#111827]">{customerName}</span>
            </div>
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Email:</span>
              <span className="text-[#4B5563]">{customerEmail}</span>
            </div>
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Phone:</span>
              <span className="text-[#4B5563]">{customerPhone}</span>
            </div>
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Delivery Address:</span>
              <span className="text-[#4B5563]">{customerAddress}</span>
            </div>
          </div>
        </div>
        <div className="space-y-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#1674E8]">ORDER DETAILS</p>
          <div className="space-y-2 text-sm">
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Order ID:</span>
              <span className="font-semibold text-[#111827]">{orderRef}</span>
            </div>
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Payment Method:</span>
              <span className="text-[#4B5563]">{paymentMethod}</span>
            </div>
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Delivery Method:</span>
              <span className="text-[#4B5563]">{deliveryMethod}</span>
            </div>
            <div className="flex">
              <span className="w-20 text-[#4B5563] font-semibold text-xs">Payment Status:</span>
              <span className={`font-bold ${paid ? 'text-[#16a34a]' : 'text-[#f59e0b]'}`}>{paymentStatusText}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ============ LINE ITEMS TABLE ============ */}
      <div className="px-8 py-6 invoice-print-table page-break-inside-avoid">
        <table className="w-full border-collapse text-sm" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr className="bg-[#0A192F] text-white page-break-inside-avoid">
              <th className="px-4 py-4 text-left font-bold text-[10px] uppercase" style={{ width: '44%' }}>ITEM</th>
              <th className="px-4 py-4 text-center font-bold text-[10px] uppercase" style={{ width: '8%' }}>QTY</th>
              <th className="px-4 py-4 text-right font-bold text-[10px] uppercase" style={{ width: '20%' }}>UNIT PRICE</th>
              <th className="px-4 py-4 text-right font-bold text-[10px] uppercase" style={{ width: '28%' }}>TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((it, i) => (
              <tr key={`${it.name}-${i}`} className={`border-b border-[#D1D5DB] ${i % 2 === 1 ? 'bg-[#F8FAFC]' : ''} page-break-inside-avoid`}>
                <td className="px-4 py-4 flex items-start gap-3">
                  {it.imageUrl ? (
                    <img src={it.imageUrl} alt={it.name} className="w-10 h-10 object-cover rounded border border-[#D1D5DB]" style={{ width: 40, height: 40 }} />
                  ) : (
                    <div className="w-10 h-10 rounded bg-[#F1F5F9] border border-[#D1D5DB] flex items-center justify-center text-[10px] font-bold text-[#4B5563]">
                      {it.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex flex-col">
                    <span className="font-semibold text-[#111827] block">{it.name}</span>
                    {it.model && <span className="text-xs text-[#4B5563] mt-0.5">{it.model}</span>}
                  </div>
                </td>
                <td className="px-4 py-4 text-center text-[#11182F]">{it.quantity}</td>
                <td className="px-4 py-4 text-right font-semibold text-[#111827] invoice-print-money">{formatKES(it.unitPrice)}</td>
                <td className="px-4 py-4 text-right font-bold text-[#111827] invoice-print-money">{formatKES(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ============ RIGHT-ALIGNED TOTALS BLOCK ============ */}
      <div className="px-8 py-6 border-t border-[#D1D5DB] invoice-print-totals page-break-inside-avoid">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div className="hidden md:block" />
          <div className="w-full md:w-80 border border-[#D1D5DB] rounded-lg p-5 bg-[#F8FAFC] shadow-sm">
            <div className="flex justify-between border-b border-[#D1D5DB] pb-3 mb-3">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#4B5563]">GRAND TOTAL</span>
              <span className="text-xl font-black text-[#0A192F]">{formatKES(view.total)}</span>
            </div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-[#4B5563]">Subtotal:</span>
              <span className="font-semibold text-[#111827]">{formatKES(view.subtotal)}</span>
            </div>
            {Number(view.discount) > 0 && (
              <div className="flex justify-between text-sm mb-1">
                <span className="text-[#4B5563]">Discount:</span>
                <span className="font-semibold text-[#111827]">−{formatKES(view.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm mb-3">
              <span className="text-[#4B5563]">Delivery Fee:</span>
              <span className="font-semibold text-[#111827]">{formatKES(view.deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-[#4B5563]">Amount Paid:</span>
              <span className={`font-semibold ${paid ? 'text-[#16a34a]' : 'text-[#111827]'}`}>{formatKES(amountPaid)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#4B5563]">Balance Due:</span>
              <span className={`font-bold ${balanceDue > 0 ? 'text-[#b45309]' : 'text-[#16a34a]'}`}>{formatKES(balanceDue)}</span>
            </div>
            {paid && view.payment.reference && (
              <div className="mt-3 pt-3 border-t border-[#D1D5DB] text-xs text-[#4B5563]">
                Transaction reference: {view.payment.reference}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============ FOOTER POLICY BOX & CONTACT BAR ============ */}
      <footer className="border-t border-[#D1D5DB] px-8 py-6 invoice-print-footer page-break-inside-avoid">
        <div className="bg-[#F1F5F9] rounded-lg p-5 mb-6">
          <p className="text-[10px] text-[#4B5563] leading-relaxed">
            Thank you for your purchase. This OREMITECH invoice represents our commitment to quality. For your convenience,
            returns are accepted within 30 days with the original receipt. Warranty covers defects in materials and workmanship
            for 1 year. Please retain this document for your records. For support, contact us at the details below.
          </p>
        </div>
        <div className="flex justify-between items-center gap-4 text-[10px] text-[#4B5563] border-t border-[#D1D5DB] pt-4 flex-wrap">
          <div className="space-y-1">
            <span>{businessWebsite}</span>
            <span>{businessEmail}</span>
          </div>
          <div className="space-y-1">
            <span>{businessPhone}</span>
            <span>{businessLocation}</span>
          </div>
        </div>
      </footer>
    </article>
  )
}
