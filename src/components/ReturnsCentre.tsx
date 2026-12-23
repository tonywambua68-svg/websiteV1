import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import posthog from 'posthog-js'
import { getSupabase } from '@/lib/supabase'
import { triggerEmailOutbox } from '@/lib/emailTrigger'
import { useAuthStore } from '@/store/authStore'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { RotateCcw, ShieldCheck, Upload, PackageCheck, Truck, XCircle, Clock } from 'lucide-react'

type Resolution = 'refund' | 'replacement' | 'repair'

interface OrderItem { id: string; product_id: string | null; product_name: string; quantity: number; unit_price: number }
interface Order { id: string; order_number: string; status: string; total: number; created_at: string; order_items: OrderItem[] }
interface ReturnItem { id: string; product_name: string; quantity: number; line_total: number }
interface ReturnEvent { id: string; status: string; note: string | null; created_at: string }
interface ReturnRow {
  id: string; reference: string | null; order_id: string; status: string; reason_category: string | null;
  details: string | null; preferred_resolution: string | null; resolution: string | null; quantity: number;
  created_at: string; return_items: ReturnItem[]; return_events: ReturnEvent[]
}
interface RefundRow { id: string; return_id: string | null; amount: number; status: string; reference: string | null; created_at: string }
interface WarrantyRow { id: string; reference: string | null; status: string; serial_number: string | null; description: string; created_at: string }

const REASONS = [
  ['defective', 'Defective product'],
  ['damaged', 'Damaged during delivery'],
  ['wrong', 'Wrong product delivered'],
  ['not_described', 'Product not as described'],
  ['missing_accessories', 'Missing accessories'],
  ['change_of_mind', 'Change of mind'],
  ['warranty', 'Warranty issue'],
  ['other', 'Other'],
] as const

const STATUS_LABEL: Record<string, string> = {
  requested: 'Request submitted', under_review: 'Under review', awaiting_info: 'Awaiting your information',
  approved: 'Approved', rejected: 'Rejected', awaiting_shipment: 'Awaiting return shipment',
  received: 'Item received', inspecting: 'Inspection in progress', resolution_approved: 'Resolution approved',
  refund_processing: 'Refund processing', replacement_preparing: 'Replacement being prepared',
  completed: 'Completed', cancelled: 'Cancelled',
}
const STATUS_TONE: Record<string, string> = {
  requested: 'bg-blue-50 text-primary', under_review: 'bg-blue-50 text-primary', awaiting_info: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald/10 text-emerald', rejected: 'bg-red-50 text-error', awaiting_shipment: 'bg-indigo-50 text-indigo-700',
  received: 'bg-indigo-50 text-indigo-700', inspecting: 'bg-indigo-50 text-indigo-700', resolution_approved: 'bg-emerald/10 text-emerald',
  refund_processing: 'bg-emerald/10 text-emerald', replacement_preparing: 'bg-emerald/10 text-emerald',
  completed: 'bg-emerald/10 text-emerald', cancelled: 'bg-slate-100 text-muted',
}
const label = (s: string) => STATUS_LABEL[s] || s.replace(/_/g, ' ')
const tone = (s: string) => STATUS_TONE[s] || 'bg-slate-100 text-muted'

export default function ReturnsCentre() {
  const { user } = useAuthStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [returns, setReturns] = useState<ReturnRow[]>([])
  const [refunds, setRefunds] = useState<RefundRow[]>([])
  const [warranties, setWarranties] = useState<WarrantyRow[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const [orderId, setOrderId] = useState('')
  const [selected, setSelected] = useState<Record<string, number>>({})
  const [reason, setReason] = useState<string>('defective')
  const [details, setDetails] = useState('')
  const [resolution, setResolution] = useState<Resolution>('refund')

  const [warrantyOrder, setWarrantyOrder] = useState('')
  const [wSerial, setWSerial] = useState('')
  const [wType, setWType] = useState('')
  const [wDesc, setWDesc] = useState('')

  const load = async () => {
    setLoading(true); setMsg('')
    const supabase = getSupabase()
    if (!supabase || !user) { setLoading(false); return }
    const [o, r, f, w] = await Promise.all([
      supabase.from('orders').select('id, order_number, status, total, created_at, order_items(id, product_id, product_name, quantity, unit_price)').order('created_at', { ascending: false }),
      supabase.from('returns').select('id, reference, order_id, status, reason_category, details, preferred_resolution, resolution, quantity, created_at, return_items(id, product_name, quantity, line_total), return_events(id, status, note, created_at)').order('created_at', { ascending: false }),
      supabase.from('refunds').select('id, return_id, amount, status, reference, created_at').order('created_at', { ascending: false }),
      supabase.from('warranty_claims').select('id, reference, status, serial_number, description, created_at').order('created_at', { ascending: false }),
    ])
    if (o.data) setOrders((o.data as unknown as Order[]).filter((x) => x.status === 'delivered'))
    if (r.data) setReturns(r.data as unknown as ReturnRow[])
    if (f.data) setRefunds(f.data as unknown as RefundRow[])
    if (w.data) setWarranties(w.data as unknown as WarrantyRow[])
    setLoading(false)
  }
  useEffect(() => { load() }, [user])

  const activeOrder = useMemo(() => orders.find((o) => o.id === orderId), [orders, orderId])
  const selectedCount = Object.values(selected).filter((q) => q > 0).length

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg('')
    const supabase = getSupabase(); if (!supabase) return
    const items = Object.entries(selected).filter(([, q]) => q > 0).map(([id, q]) => ({ order_item_id: id, quantity: q }))
    if (items.length === 0) return setMsg('Select at least one item.')
    setBusy(true)
    const { data, error } = await supabase.rpc('submit_return', { p_order_id: orderId, p_items: items, p_reason: reason, p_details: details, p_resolution: resolution })
    setBusy(false)
    if (error) return setMsg(error.message)
    posthog.capture('return_request_submitted', { order_id: orderId, item_count: items.length, reason, resolution })
    setMsg(`Request ${(data as any).reference} submitted.`)
    setOrderId(''); setSelected({}); setDetails('')
    triggerEmailOutbox()
    load()
  }

  const uploadEvidence = async (returnId: string, file: File) => {
    const supabase = getSupabase(); if (!supabase || !user) return
    setMsg('')
    const path = `${user.id}/${returnId}/${Date.now()}_${file.name}`
    const { error: upErr } = await supabase.storage.from('return-evidence').upload(path, file, { upsert: false })
    if (upErr) return setMsg(upErr.message)
    const { error } = await supabase.from('return_evidence').insert({ return_id: returnId, url: path, media_type: file.type.startsWith('video') ? 'video' : 'image', uploaded_by: user.id })
    if (error) return setMsg(error.message)
    setMsg('Evidence uploaded.')
    load()
  }

  const submitWarranty = async (e: FormEvent) => {
    e.preventDefault(); setMsg('')
    const supabase = getSupabase(); if (!supabase) return
    setBusy(true)
    const { error } = await supabase.rpc('submit_warranty_claim', { p_order_id: warrantyOrder, p_payload: { serial_number: wSerial, warranty_type: wType, description: wDesc } })
    setBusy(false)
    if (error) return setMsg(error.message)
    setMsg('Warranty claim submitted.')
    setWarrantyOrder(''); setWSerial(''); setWType(''); setWDesc('')
    load()
  }

  const refundFor = (returnId: string) => refunds.filter((r) => r.return_id === returnId)

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-line bg-blue-50/60 p-4 text-xs text-ink">
        <p className="flex items-center gap-2 font-bold"><ShieldCheck className="h-4 w-4 text-primary" /> OremiTech Returns Policy</p>
        <p className="mt-1 text-muted">Change-of-mind requests are accepted within 7 calendar days of delivery, subject to eligibility. Opening packaging for inspection does not automatically disqualify a return. Defective, wrong or damaged items are handled under the Kenya Consumer Protection Act, 2012 and the product warranty. Refund estimates are 5–10 business days after authorisation and depend on your payment provider. This policy does not replace your statutory rights.</p>
      </div>

      {msg && <p className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-primary">{msg}</p>}

      <form onSubmit={submit} className="rounded-xl border border-line bg-card p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink"><RotateCcw className="h-4 w-4 text-primary" /> Start a return request</h2>
        <select className="input mt-3 w-full text-xs" required value={orderId} onChange={(e) => { setOrderId(e.target.value); setSelected({}) }}>
          <option value="">Select a delivered order</option>
          {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number} — {formatNairobi(o.created_at)}</option>)}
        </select>

        {activeOrder && (
          <div className="mt-3 space-y-2">
            {activeOrder.order_items.map((it) => (
              <label key={it.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2 text-xs">
                <input type="checkbox" checked={(selected[it.id] || 0) > 0} onChange={(e) => setSelected((s) => ({ ...s, [it.id]: e.target.checked ? 1 : 0 }))} />
                <span className="flex-1 text-ink">{it.product_name}</span>
                <span className="text-muted">Purchased {it.quantity}</span>
                {(selected[it.id] || 0) > 0 && (
                  <input type="number" min={1} max={it.quantity} value={selected[it.id]} onChange={(e) => setSelected((s) => ({ ...s, [it.id]: Math.max(1, Math.min(it.quantity, Number(e.target.value) || 1)) }))} className="input !h-8 w-16 text-xs" />
                )}
              </label>
            ))}
          </div>
        )}

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select className="input text-xs" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select className="input text-xs" value={resolution} onChange={(e) => setResolution(e.target.value as Resolution)}>
            <option value="refund">Refund</option><option value="replacement">Replacement</option><option value="repair">Repair</option>
          </select>
        </div>
        <textarea className="input mt-2 w-full text-xs" rows={3} placeholder="Explain the issue (required for defects/warranty)" value={details} onChange={(e) => setDetails(e.target.value)} />
        <button className="btn btn-primary mt-3 !h-10 w-full text-xs font-bold" disabled={busy || selectedCount === 0}>{busy ? 'Submitting…' : `Submit request${selectedCount ? ` (${selectedCount} item${selectedCount > 1 ? 's' : ''})` : ''}`}</button>
      </form>

      <div>
        <h2 className="mb-3 font-display text-base font-bold text-ink">My requests</h2>
        {loading ? <p className="text-xs text-muted">Loading…</p> : returns.length === 0 ? (
          <div className="rounded-xl border border-line bg-card p-8 text-center text-sm text-muted">No return requests yet.</div>
        ) : (
          <div className="space-y-3">
            {returns.map((r) => (
              <div key={r.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-ink">{r.reference || r.id.slice(0, 8)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${tone(r.status)}`}>{label(r.status)}</span>
                </div>
                <p className="mt-1 text-muted">{REASONS.find(([v]) => v === r.reason_category)?.[1] || r.reason_category || 'Return'} · {r.quantity} item(s) · {formatNairobi(r.created_at)}</p>
                {r.details && <p className="mt-1 text-ink/80">{r.details}</p>}
                <div className="mt-2 space-y-1">{r.return_items.map((it) => <div key={it.id} className="flex justify-between text-muted"><span>{it.product_name} × {it.quantity}</span><span className="font-semibold text-ink">{formatKES(it.line_total)}</span></div>)}</div>

                {refundFor(r.id).length > 0 && (
                  <div className="mt-2 rounded-lg border border-line bg-slate-50 p-2">
                    {refundFor(r.id).map((f) => <div key={f.id} className="flex justify-between text-[11px]"><span className="capitalize text-muted">{f.status.replace(/_/g, ' ')}{f.reference ? ` · ${f.reference}` : ''}</span><span className="font-bold text-ink">{formatKES(f.amount)}</span></div>)}
                  </div>
                )}

                {r.return_events.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-line pt-2">
                    {r.return_events.map((ev) => (
                      <div key={ev.id} className="flex items-start gap-2 text-[11px]">
                        {ev.status === 'rejected' ? <XCircle className="mt-0.5 h-3.5 w-3.5 text-error" /> : ev.status === 'completed' ? <PackageCheck className="mt-0.5 h-3.5 w-3.5 text-success" /> : ev.status === 'awaiting_shipment' ? <Truck className="mt-0.5 h-3.5 w-3.5 text-primary" /> : <Clock className="mt-0.5 h-3.5 w-3.5 text-muted" />}
                        <div><span className="font-semibold text-ink">{label(ev.status)}</span>{ev.note && <span className="text-muted"> — {ev.note}</span>}<span className="ml-1 text-muted">({formatNairobi(ev.created_at)})</span></div>
                      </div>
                    ))}
                  </div>
                )}

                {['approved', 'awaiting_shipment', 'received', 'inspecting', 'resolution_approved'].includes(r.status) && (
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 font-bold text-primary">
                    <Upload className="h-3.5 w-3.5" /> Upload evidence
                    <input type="file" className="hidden" accept="image/*,video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadEvidence(r.id, f) }} />
                  </label>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={submitWarranty} className="rounded-xl border border-line bg-card p-5 shadow-xs">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink"><ShieldCheck className="h-4 w-4 text-primary" /> Warranty claim</h2>
        <select className="input mt-3 w-full text-xs" required value={warrantyOrder} onChange={(e) => setWarrantyOrder(e.target.value)}>
          <option value="">Select an order</option>
          {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}
        </select>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <input className="input text-xs" placeholder="Serial number" value={wSerial} onChange={(e) => setWSerial(e.target.value)} />
          <input className="input text-xs" placeholder="Warranty type / provider" value={wType} onChange={(e) => setWType(e.target.value)} />
        </div>
        <textarea className="input mt-2 w-full text-xs" rows={2} placeholder="Describe the fault" value={wDesc} onChange={(e) => setWDesc(e.target.value)} />
        <button className="btn btn-outline mt-3 !h-10 w-full text-xs font-bold" disabled={busy}>Submit warranty claim</button>
        {warranties.length > 0 && <div className="mt-3 space-y-1">{warranties.map((w) => <div key={w.id} className="flex justify-between text-[11px]"><span className="font-mono text-ink">{w.reference || w.id.slice(0, 8)}</span><span className="capitalize text-muted">{w.status.replace(/_/g, ' ')}</span></div>)}</div>}
      </form>

      <p className="text-center text-xs text-muted">Need help? <Link to="/contact" className="font-bold text-primary hover:underline">Contact OremiTech support</Link></p>
    </div>
  )
}