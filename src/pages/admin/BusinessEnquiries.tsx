import { useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { useSettingsStore } from '@/store/settingsStore'
import { formatKES } from '@/lib/commerce'
import { Search, Printer, Save, RefreshCw, Building2, Mail, Phone, MapPin } from 'lucide-react'

interface Enquiry {
  id: string
  reference: string
  organisation_name: string
  contact_name: string
  business_email: string | null
  phone: string | null
  organisation_type: string | null
  delivery_location: string | null
  expected_timeline: string | null
  budget: string | null
  additional_requirements: string | null
  status: string
  internal_notes: string | null
  quoted_amount: number | null
  quote_valid_until: string | null
  quote_date: string | null
  response_sent: string | null
  quote_terms: string | null
  created_at: string
}

interface Item {
  id: string
  product: string
  specification: string | null
  quantity: number
  unit_price: number | null
  sort_order: number
}

const STATUSES = [
  'new', 'reviewing', 'preparing_quote', 'quote_sent', 'negotiation',
  'accepted', 'converted_to_order', 'lost', 'cancelled',
]

const STATUS_LABELS: Record<string, string> = {
  new: 'New', reviewing: 'Reviewing', preparing_quote: 'Preparing Quote',
  quote_sent: 'Quote Sent', negotiation: 'Negotiation', accepted: 'Accepted',
  converted_to_order: 'Converted to Order', lost: 'Lost', cancelled: 'Cancelled',
}

const STATUS_STYLES: Record<string, string> = {
  new: 'bg-blue-100 text-blue-700',
  reviewing: 'bg-amber-100 text-amber-700',
  preparing_quote: 'bg-purple-100 text-purple-700',
  quote_sent: 'bg-indigo-100 text-indigo-700',
  negotiation: 'bg-cyan-100 text-cyan-700',
  accepted: 'bg-green-100 text-green-700',
  converted_to_order: 'bg-emerald-100 text-emerald-700',
  lost: 'bg-slate-200 text-slate-600',
  cancelled: 'bg-red-100 text-red-700',
}

function esc(s: string | null | undefined): string {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export default function AdminBusinessEnquiries() {
  const settings = useSettingsStore((s) => s.settings)
  const [enquiries, setEnquiries] = useState<Enquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortNewest, setSortNewest] = useState(true)

  const [selected, setSelected] = useState<Enquiry | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [detail, setDetail] = useState({
    status: 'new', internal_notes: '', quoted_amount: '', quote_valid_until: '',
    quote_date: '', response_sent: '', quote_terms: '',
  })
  const [saving, setSaving] = useState(false)
  const [emailing, setEmailing] = useState(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    const supabase = getSupabase()
    const { data, error } = await supabase
      .from('bulk_enquiries')
      .select('*')
      .order('created_at', { ascending: !sortNewest })
    if (error) { setError(error.message); setEnquiries([]) }
    else setEnquiries((data as Enquiry[]) || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [sortNewest])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return enquiries.filter((e) => {
      if (statusFilter && e.status !== statusFilter) return false
      if (!q) return true
      return [e.reference, e.organisation_name, e.contact_name, e.business_email, e.phone]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    })
  }, [enquiries, search, statusFilter])

  const loadItems = async (enquiryId: string) => {
    const supabase = getSupabase()
    const { data } = await supabase.from('bulk_enquiry_items').select('*').eq('enquiry_id', enquiryId).order('sort_order')
    setItems((data as Item[]) || [])
  }

  const selectEnquiry = (e: Enquiry) => {
    setSelected(e)
    setDetail({
      status: e.status,
      internal_notes: e.internal_notes || '',
      quoted_amount: e.quoted_amount == null ? '' : String(e.quoted_amount),
      quote_valid_until: e.quote_valid_until || '',
      quote_date: e.quote_date || '',
      response_sent: e.response_sent || '',
      quote_terms: e.quote_terms || '',
    })
    loadItems(e.id)
  }

  const total = useMemo(
    () => items.reduce((sum, it) => sum + (Number(it.unit_price) || 0) * it.quantity, 0),
    [items],
  )

  const updateItemPrice = (id: string, value: string) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, unit_price: value === '' ? null : Number(value) } : it)))

  const save = async () => {
    if (!selected) return
    setSaving(true)
    setError(null); setMessage(null)
    const supabase = getSupabase()
    const { error: upErr } = await supabase.from('bulk_enquiries').update({
      status: detail.status,
      internal_notes: detail.internal_notes.trim() || null,
      quoted_amount: detail.quoted_amount === '' ? null : Number(detail.quoted_amount),
      quote_valid_until: detail.quote_valid_until || null,
      quote_date: detail.quote_date || null,
      response_sent: detail.response_sent.trim() || null,
      quote_terms: detail.quote_terms.trim() || null,
    }).eq('id', selected.id)
    if (upErr) { setError(upErr.message); setSaving(false); return }

    for (const it of items) {
      const { error: itErr } = await supabase.from('bulk_enquiry_items')
        .update({ unit_price: it.unit_price }).eq('id', it.id)
      if (itErr) { setError(itErr.message); setSaving(false); return }
    }
    setMessage('Enquiry updated.')
    setSaving(false)
    load()
  }

  const emailQuotation = async () => {
    if (!selected) return
    setEmailing(true)
    setError(null); setMessage(null)
    const supabase = getSupabase()
    const { data, error: fnErr } = await supabase.functions.invoke('send-quote-email', { body: { reference: selected.reference } })
    if (fnErr) { setError(fnErr.message || 'Email failed.'); setEmailing(false); return }
    if (data?.error) { setError(data.error); setEmailing(false); return }
    if (data?.sent === false) { setError(data.reason === 'no_email' ? 'This enquiry has no customer email address.' : 'Email was not sent.'); setEmailing(false); return }
    setMessage(`Quotation emailed to ${selected.business_email}.`)
    setEmailing(false)
  }

  const printQuotation = () => {
    if (!selected) return
    const w = window.open('', '_blank', 'width=900,height=1000')
    if (!w) { setError('Allow pop-ups to print the quotation.'); return }
    const rows = items.map((it) => `
      <tr>
        <td>${esc(it.product)}${it.specification ? `<br/><span class="muted">${esc(it.specification)}</span>` : ''}</td>
        <td class="num">${it.quantity}</td>
        <td class="num">${it.unit_price == null ? '—' : formatKES(it.unit_price)}</td>
        <td class="num">${it.unit_price == null ? '—' : formatKES(it.unit_price * it.quantity)}</td>
      </tr>`).join('')
    const quoted = detail.quoted_amount !== '' ? Number(detail.quoted_amount) : total
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Quotation ${esc(selected.reference)}</title>
      <style>
        *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#101820;margin:0;padding:40px;font-size:13px}
        .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #087BFF;padding-bottom:16px}
        .brand{font-size:22px;font-weight:800;color:#101820}.tag{color:#087BFF;font-weight:700;margin-top:2px}
        .muted{color:#64748B}.num{text-align:right}.ref{text-align:right}
        h2{font-size:15px;margin:22px 0 6px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #E2E8F0;padding:8px;text-align:left}
        th{background:#F4F6F8;font-size:11px;text-transform:uppercase;color:#64748B}
        .totals{margin-top:14px;margin-left:auto;width:100%;max-width:280px}.totals 
div{display:flex;justify-content:space-between;padding:5px 0}
        .grand{font-weight:800;font-size:15px;border-top:2px solid #101820;margin-top:4px;padding-top:8px}
        .foot{margin-top:28px;border-top:1px solid #E2E8F0;padding-top:12px;font-size:11px;color:#64748B}
        @media print{body{padding:0}}
      </style></head><body>
      <div class="head">
        <div><div class="brand">OREMITECH SOLUTIONS</div><div class="tag">Technology. Quality. Smart Choices.</div></div>
        <div class="ref"><div class="muted">Quotation</div><div style="font-weight:800">${esc(selected.reference)}</div>
          <div class="muted">${selected.quote_date ? new Date(selected.quote_date).toLocaleDateString() : new Date().toLocaleDateString()}</div></div>
      </div>
      <h2>Prepared for</h2>
      <div class="grid">
        <div><div style="font-weight:800">${esc(selected.organisation_name)}</div>
          <div class="muted">Attn: ${esc(selected.contact_name)}</div>
          ${selected.business_email ? `<div class="muted">${esc(selected.business_email)}</div>` : ''}
          ${selected.phone ? `<div class="muted">${esc(selected.phone)}</div>` : ''}</div>
        <div>${selected.delivery_location ? `<div class="muted">Delivery: ${esc(selected.delivery_location)}</div>` : ''}
          ${selected.expected_timeline ? `<div class="muted">Timeline: ${esc(selected.expected_timeline)}</div>` : ''}</div>
      </div>
      <table><thead><tr><th>Product</th><th class="num">Qty</th><th class="num">Unit Price</th><th class="num">Line Total</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" class="muted">No line items.</td></tr>'}</tbody></table>
      <div class="totals">
        <div><span>Subtotal</span><span>${formatKES(total)}</span></div>
        <div class="grand"><span>Total</span><span>${formatKES(quoted || 0)}</span></div>
      </div>
      ${detail.quote_valid_until ? `<p class="muted" style="margin-top:14px">Valid until ${new Date(detail.quote_valid_until).toLocaleDateString()}</p>` : ''}
      ${detail.quote_terms ? `<h2>Terms &amp; Notes</h2><p style="white-space:pre-wrap">${esc(detail.quote_terms)}</p>` : ''}
      <div class="foot">
        ${settings.store_email ? `Email: ${esc(settings.store_email)} &nbsp; ` : ''}${settings.whatsapp_e164 ? `Tel: ${esc(settings.whatsapp_e164)} &nbsp; ` : ''}${settings.store_location ? esc(settings.store_location) : ''}
        <div style="margin-top:6px">This quotation is an offer based on the requirements provided. Prices and availability are confirmed on order.</div>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`)
    w.document.close()
  }

  return (
    <AdminLayout title="Business & Bulk Enquiries" subtitle="Manage institutional and bulk quotation requests">
      {message && <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep">{message}</div>}
      {error && <div className="mb-4 rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-bold text-error">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* List */}
        <div className="rounded-xl border border-line bg-card shadow-xs">
          <div className="space-y-2 border-b border-line p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reference, organisation, contact…" className="input !h-9 w-full pl-9 text-xs" />
            </div>
            <div className="flex gap-2">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input !h-8 flex-1 text-xs">
                <option value="">All statuses</option>
                {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
              <button type="button" onClick={() => setSortNewest((v) => !v)} className="btn btn-outline !h-8 shrink-0 text-[11px] font-bold">
                <RefreshCw className="h-3 w-3" /> {sortNewest ? 'Newest' : 'Oldest'}
              </button>
            </div>
          </div>
          <div className="max-h-[70vh] divide-y divide-line overflow-y-auto">
            {loading ? (
              <p className="p-4 text-xs text-muted">Loading…</p>
            ) : filtered.length === 0 ? (
              <p className="p-4 text-xs text-muted">No enquiries found.</p>
            ) : filtered.map((e) => (
              <button key={e.id} type="button" onClick={() => selectEnquiry(e)}
                className={`block w-full p-3 text-left transition hover:bg-mist/50 ${selected?.id === e.id ? 'bg-mist' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-primary">{e.reference}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${STATUS_STYLES[e.status] || 'bg-mist text-muted'}`}>{STATUS_LABELS[e.status] || e.status}</span>
                </div>
                <p className="mt-1 truncate text-xs font-bold text-ink">{e.organisation_name}</p>
                <p className="truncate text-[11px] text-muted">{e.contact_name} · {new Date(e.created_at).toLocaleDateString()}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Detail */}
        <div className="rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5">
          {!selected ? (
            <div className="grid h-full min-h-[300px] place-items-center text-sm text-muted">Select an enquiry to view and manage it.</div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <p className="font-mono text-xs font-bold text-primary">{selected.reference}</p>
                  <h2 className="font-display text-lg font-extrabold text-ink">{selected.organisation_name}</h2>
                  <p className="text-xs text-muted">Received {new Date(selected.created_at).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={printQuotation} className="btn btn-outline !h-9 text-xs font-bold"><Printer className="h-4 w-4" /> Print / Save PDF</button>
                  <button type="button" onClick={emailQuotation} disabled={emailing || !selected.business_email} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50">
                    <Mail className="h-4 w-4" /> {emailing ? 'Sending…' : 'Email quotation'}
                  </button>
                </div>
              </div>

              {/* Customer */}
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-primary" /><span><span className="muted">Contact: </span><span className="font-bold text-ink">{selected.contact_name}</span></span></div>
                {selected.business_email && <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary" /><a href={`mailto:${selected.business_email}`} className="font-bold text-ink hover:text-primary">{selected.business_email}</a></div>}
                {selected.phone && <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-primary" /><span className="font-bold text-ink">{selected.phone}</span></div>}
                {selected.delivery_location && <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /><span className="font-bold text-ink">{selected.delivery_location}</span></div>}
                {selected.organisation_type && <div><span className="muted">Type: </span><span className="font-bold text-ink">{selected.organisation_type}</span></div>}
                {selected.expected_timeline && <div><span className="muted">Timeline: </span><span className="font-bold text-ink">{selected.expected_timeline}</span></div>}
                {selected.budget && <div><span className="muted">Budget: </span><span className="font-bold text-ink">{selected.budget}</span></div>}
              </div>

              {selected.additional_requirements && (
                <div className="rounded-lg border border-line bg-page p-3 text-xs text-ink">
                  <p className="text-[10px] font-extrabold uppercase text-muted">Additional requirements</p>
                  <p className="mt-1 whitespace-pre-wrap">{selected.additional_requirements}</p>
                </div>
              )}

              {/* Items + pricing */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-muted">Requested products</h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-line text-[10px] uppercase text-muted">
                      <tr><th className="py-2">Product</th><th className="py-2">Specification</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit price (KSh)</th><th className="py-2 text-right">Line total</th></tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {items.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 font-bold text-ink">{it.product}</td>
                          <td className="py-2 text-muted">{it.specification || '—'}</td>
                          <td className="py-2 text-right font-mono">{it.quantity}</td>
                          <td className="py-2 text-right">
                            <input type="number" min={0} value={it.unit_price ?? ''} onChange={(e) => updateItemPrice(it.id, e.target.value)} placeholder="0" className="input !h-8 w-24 text-right text-xs" />
                          </td>
                          <td className="py-2 text-right font-bold text-ink">{it.unit_price == null ? '—' : formatKES(it.unit_price * it.quantity)}</td>
                        </tr>
                      ))}
                      {items.length === 0 && <tr><td colSpan={5} className="py-2 text-muted">No line items.</td></tr>}
                    </tbody>
                  </table>
                </div>
                <div className="mt-2 flex justify-end"><span className="text-xs font-bold text-muted">Calculated total: </span><span className="ml-2 font-display text-base font-extrabold text-ink">{formatKES(total)}</span></div>
              </div>

              {/* Management fields */}
              <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <label><span className="text-[11px] font-bold uppercase text-muted">Status</span>
                  <select value={detail.status} onChange={(e) => setDetail({ ...detail, status: e.target.value })} className="input mt-1 w-full text-xs">
                    {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                  </select>
                </label>
                <label><span className="text-[11px] font-bold uppercase text-muted">Quoted amount (KSh)</span>
                  <input type="number" min={0} value={detail.quoted_amount} onChange={(e) => setDetail({ ...detail, quoted_amount: e.target.value })} placeholder={String(total)} className="input mt-1 w-full text-xs" />
                </label>
                <label><span className="text-[11px] font-bold uppercase text-muted">Quotation date</span>
                  <input type="date" value={detail.quote_date} onChange={(e) => setDetail({ ...detail, quote_date: e.target.value })} className="input mt-1 w-full text-xs" />
                </label>
                <label><span className="text-[11px] font-bold uppercase text-muted">Valid until</span>
                  <input type="date" value={detail.quote_valid_until} onChange={(e) => setDetail({ ...detail, quote_valid_until: e.target.value })} className="input mt-1 w-full text-xs" />
                </label>
                <label className="sm:col-span-2"><span className="text-[11px] font-bold uppercase text-muted">Response sent</span>
                  <input value={detail.response_sent} onChange={(e) => setDetail({ ...detail, response_sent: e.target.value })} placeholder="e.g. Emailed quotation PDF on 12 Nov" className="input mt-1 w-full text-xs" />
                </label>
                <label className="sm:col-span-2"><span className="text-[11px] font-bold uppercase text-muted">Terms &amp; notes (shown on PDF)</span>
                  <textarea rows={2} value={detail.quote_terms} onChange={(e) => setDetail({ ...detail, quote_terms: e.target.value })} placeholder="Payment terms, delivery, warranty…" className="input mt-1 w-full text-xs" />
                </label>
                <label className="sm:col-span-2"><span className="text-[11px] font-bold uppercase text-muted">Internal notes (not shown to customer)</span>
                  <textarea rows={2} value={detail.internal_notes} onChange={(e) => setDetail({ ...detail, internal_notes: e.target.value })} className="input mt-1 w-full text-xs" />
                </label>
              </div>

              <button type="button" onClick={save} disabled={saving} className="btn btn-primary !h-10 w-full text-xs font-bold disabled:opacity-50">
                <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  )
}