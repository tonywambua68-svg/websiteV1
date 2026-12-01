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
}

function dateLabel(value?: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(new Date(value))
}

function methodLabel(method?: string) {
  if (method === 'mpesa_paybill') return 'M-PESA'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  return (method || '').replace(/_/g, ' ') || '—'
}

/** The single master OREMITECH invoice — used for preview, on-screen view and print. */
export default function InvoiceDocument({ view }: { view: InvoiceView }) {
  const paid = view.paymentStatus === 'paid'
  const balance = view.balance ?? Math.max(0, view.total - (view.amountPaid ?? 0))
  return (
    <article className="invoice-doc mx-auto w-full max-w-[820px] bg-white text-[#101d38] shadow-sm print:max-w-none print:shadow-none">
      <header className="flex items-start justify-between gap-4 bg-[#101d38] px-8 py-6 text-white print:px-8">
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="" className="h-12 w-12 print:hidden" />
          <div>
            <p className="font-display text-xl font-black tracking-tight">{view.business.name}</p>
            <p className="text-[11px] text-slate-300">{view.business.website}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-black tracking-wide">INVOICE</p>
          <p className="text-[11px] text-slate-300">{view.invoiceNumber}</p>
        </div>
      </header>

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5eeeb] px-8 py-4">
        <div className="text-xs">
          <p><span className="text-[#58716a]">Order reference:</span> <strong>{view.orderNumber}</strong></p>
          <p className="mt-1"><span className="text-[#58716a]">Invoice date:</span> {dateLabel(view.issuedAt)}</p>
          {view.payment.paidAt && <p className="mt-1"><span className="text-[#58716a]">Payment date:</span> {dateLabel(view.payment.paidAt)}</p>}
        </div>
        <span className={`rounded px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white ${paid ? 'bg-[#0f9d58]' : 'bg-[#b45309]'}`}>
          {paid ? 'Paid' : view.paymentStatus === 'refunded' ? 'Refunded' : 'Pending'}
        </span>
      </div>

      <div className="grid gap-6 border-b border-[#e5eeeb] px-8 py-5 text-xs sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">Bill to</p>
          <p className="mt-1 font-bold">{view.customer.name}</p>
          {view.customer.email && <p className="text-[#58716a]">{view.customer.email}</p>}
          {view.customer.phone && <p className="text-[#58716a]">{view.customer.phone}</p>}
          {view.customer.billingAddress && <p className="mt-1 text-[#58716a]">{view.customer.billingAddress}</p>}
        </div>
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">Deliver to</p>
          <p className="mt-1 font-bold">{view.customer.name}</p>
          {view.customer.deliveryAddress && <p className="text-[#58716a]">{view.customer.deliveryAddress}</p>}
        </div>
      </div>

      <div className="px-8 py-5">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-[#f5f7fa] text-[10px] uppercase tracking-wide text-[#58716a]">
              <th className="px-3 py-2 text-left font-bold">Product</th>
              <th className="px-3 py-2 text-right font-bold">Qty</th>
              <th className="px-3 py-2 text-right font-bold">Unit price</th>
              <th className="px-3 py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {view.items.map((it, i) => (
              <tr key={`${it.name}-${i}`} className={i % 2 ? 'bg-[#f5f7fa]' : ''}>
                <td className="border-b border-[#e5eeeb] px-3 py-2 font-semibold">
                  {it.name}{it.model ? <span className="text-[#58716a]"> ({it.model})</span> : null}
                </td>
                <td className="border-b border-[#e5eeeb] px-3 py-2 text-right">{it.quantity}</td>
                <td className="border-b border-[#e5eeeb] px-3 py-2 text-right">{formatKES(it.unitPrice)}</td>
                <td className="border-b border-[#e5eeeb] px-3 py-2 text-right font-bold">{formatKES(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-5 max-w-xs space-y-1.5 text-xs">
          <div className="flex justify-between"><span className="text-[#58716a]">Subtotal</span><span className="font-semibold">{formatKES(view.subtotal)}</span></div>
          {view.discount > 0 && <div className="flex justify-between"><span className="text-[#58716a]">Discount</span><span className="font-semibold">−{formatKES(view.discount)}</span></div>}
          <div className="flex justify-between"><span className="text-[#58716a]">Delivery</span><span className="font-semibold">{formatKES(view.deliveryFee)}</span></div>
          {(view.tax ?? 0) > 0 && <div className="flex justify-between"><span className="text-[#58716a]">Tax</span><span className="font-semibold">{formatKES(view.tax ?? 0)}</span></div>}
          <div className="flex justify-between border-t border-[#e5eeeb] pt-2 text-sm font-extrabold"><span>Grand total</span><span className="text-[#1674e8]">{formatKES(view.total)}</span></div>
          {paid && <div className="flex justify-between"><span className="text-[#58716a]">Amount paid</span><span className="font-semibold">{formatKES(view.amountPaid ?? view.total)}</span></div>}
          {paid && balance > 0 && <div className="flex justify-between"><span className="text-[#58716a]">Balance due</span><span className="font-semibold">{formatKES(balance)}</span></div>}
        </div>
      </div>

      <div className="border-t border-[#e5eeeb] px-8 py-4 text-xs">
        <p className="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">Payment information</p>
        <p className="mt-1">Method: {methodLabel(view.payment.method)} · Status: {paid ? 'Paid and confirmed' : 'Pending'}</p>
        {view.payment.reference && <p className="text-[#58716a]">Transaction reference: {view.payment.reference}</p>}
        {view.business.taxPin && <p className="mt-1 text-[#58716a]">Tax PIN: {view.business.taxPin}</p>}
      </div>

      <footer className="border-t border-[#e5eeeb] bg-[#f5f7fa] px-8 py-4 text-[10px] text-[#58716a]">
        <p>{view.business.name}{view.business.location ? ` · ${view.business.location}` : ''}{view.business.email ? ` · ${view.business.email}` : ''}{view.business.phone ? ` · ${view.business.phone}` : ''}</p>
        <p className="mt-1">Computer-generated invoice. Tax details are shown only when verified and configured.</p>
      </footer>
    </article>
  )
}