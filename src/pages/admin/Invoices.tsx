import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Eye, Search, FileText } from 'lucide-react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { requestInvoice, openInvoiceDownload } from '@/lib/invoice'
import InvoiceDocument, { type InvoiceView } from '@/components/invoice/InvoiceDocument'

interface InvoiceRow {
  id: string
  invoice_number: string
  order_id: string
  order_number?: string
  guest_name: string
  guest_email: string | null
  status: string
  payment_status: string
  currency: string
  total: number
  amount_paid: number
  balance: number
  issued_at: string
  paid_at: string | null
  snapshot: any
}

function toView(row: InvoiceRow): InvoiceView {
  const s = row.snapshot || {}
  return {
    invoiceNumber: row.invoice_number,
    issuedAt: row.issued_at,
    orderNumber: s.order_number || row.order_number || '',
    paymentStatus: (row.payment_status as any) || 'pending',
    currency: row.currency,
    business: s.business || { name: 'OREMITECH SOLUTIONS', website: 'https://oremitech.co.ke' },
    customer: s.customer || { name: row.guest_name, email: row.guest_email },
    items: (s.items || []).map((i: any) => ({ name: i.product_name, model: i.model, quantity: i.quantity, unitPrice: i.unit_price, lineTotal: i.line_total })),
    subtotal: Number(s.subtotal ?? row.total),
    discount: Number(s.discount ?? 0),
    deliveryFee: Number(s.delivery_fee ?? 0),
    tax: Number(s.tax ?? 0),
    total: Number(row.total),
    amountPaid: Number(row.amount_paid),
    balance: Number(row.balance),
    payment: s.payment || { status: row.payment_status },
  }
}

export default function Invoices() {
  const [rows, setRows] = useState<InvoiceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'paid' | 'pending'>('all')
  const [viewing, setViewing] = useState<InvoiceRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) { setLoading(false); return }
    ;(async () => {
      const { data, error } = await supabase
        .from('invoices')
        .select('id, invoice_number, order_id, guest_name, guest_email, status, payment_status, currency, total, amount_paid, balance, issued_at, paid_at, snapshot, orders!inner(order_number)')
        .order('issued_at', { ascending: false })
      if (!error && data) setRows(data as any)
      setLoading(false)
    })()
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      const okFilter = filter === 'all' || r.payment_status === filter
      const okSearch = !q || [r.invoice_number, r.guest_name, r.guest_email, (r as any).orders?.order_number].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
      return okFilter && okSearch
    })
  }, [rows, search, filter])

  const download = async (row: InvoiceRow) => {
    setBusy(row.id); setMessage('')
    try {
      const res = await requestInvoice({ orderId: row.order_id })
      openInvoiceDownload(res)
    } catch (err) {
      setMessage((err as Error).message || 'Invoice download failed.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <AdminLayout title="Invoices" subtitle="Immutable, reusable invoices for every order">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input w-full pl-9 text-xs" placeholder="Search invoice, customer or order" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1.5">
          {(['all', 'paid', 'pending'] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${filter === f ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
      </div>

      {message && <p className="mt-3 rounded-lg border border-line bg-blue-50 px-3 py-2 text-xs font-semibold text-primary">{message}</p>}

      {loading ? <p className="mt-6 text-xs text-muted">Loading…</p> : filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-line bg-card p-8 text-center text-sm text-muted"><FileText className="mx-auto mb-2 h-8 w-8" />No invoices yet. Invoices are generated automatically after verified payment.</div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-xs">
            <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2 text-left font-bold">Invoice</th>
                <th className="px-3 py-2 text-left font-bold">Customer</th>
                <th className="px-3 py-2 text-left font-bold">Order</th>
                <th className="px-3 py-2 text-left font-bold">Issued</th>
                <th className="px-3 py-2 text-right font-bold">Total</th>
                <th className="px-3 py-2 text-left font-bold">Status</th>
                <th className="px-3 py-2 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="px-3 py-2 font-mono font-bold text-ink">{r.invoice_number}</td>
                  <td className="px-3 py-2"><p className="font-semibold text-ink">{r.guest_name}</p>{r.guest_email && <p className="text-[10px] text-muted">{r.guest_email}</p>}</td>
                  <td className="px-3 py-2"><Link to={`/admin/orders`} className="font-semibold text-primary hover:underline">{(r as any).orders?.order_number || r.order_id.slice(0, 8)}</Link></td>
                  <td className="px-3 py-2 text-muted">{formatNairobi(r.issued_at)}</td>
                  <td className="px-3 py-2 text-right font-bold text-ink">{formatKES(r.total)}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${r.payment_status === 'paid' ? 'bg-success/10 text-success' : 'bg-amber/10 text-amberdeep'}`}>{r.payment_status === 'paid' ? 'Paid' : 'Pending'}</span></td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setViewing(r)} className="text-primary hover:underline" title="View"><Eye className="h-4 w-4" /></button>
                      <button type="button" disabled={busy === r.id} onClick={() => download(r)} className="text-primary hover:underline disabled:opacity-50" title="Download PDF"><Download className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4 print:static print:bg-white print:p-0">
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 flex items-center justify-between gap-3 print:hidden">
              <h2 className="font-display text-lg font-bold text-white print:text-ink">{viewing.invoice_number}</h2>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="btn btn-outline !h-9 text-xs font-bold">Print</button>
                <button type="button" disabled={busy === viewing.id} onClick={() => download(viewing)} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50"><Download className="mr-1.5 h-4 w-4" />Download PDF</button>
                <button type="button" onClick={() => setViewing(null)} className="btn btn-emerald !h-9 text-xs font-bold">Close</button>
              </div>
            </div>
            <InvoiceDocument view={toView(viewing)} />
          </div>
        </div>
      )}
    </AdminLayout>
  )
}