import { useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { triggerEmailOutbox } from '@/lib/emailTrigger'
import { useAuthStore } from '@/store/authStore'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { RefreshCw, RotateCcw, ShieldCheck, CheckCircle, XCircle, PackageCheck, Truck } from 'lucide-react'

interface Item { id: string; product_name: string; quantity: number; line_total: number }
interface Ev { id: string; status: string; note: string | null; created_at: string }
interface Insp { id: string; serial_number: string | null; decision: string | null; notes: string | null; created_at: string }
interface Evidence { id: string; url: string; media_type: string }
interface Refund { id: string; return_id: string | null; amount: number; status: string; reference: string | null; created_at: string }
interface Row {
  id: string; reference: string | null; order_id: string; status: string; reason_category: string | null; details: string | null;
  preferred_resolution: string | null; resolution: string | null; quantity: number; created_at: string;
  return_items: Item[]; return_events: Ev[]; return_inspections: Insp[]; return_evidence: Evidence[];
  orders: { order_number: string; guest_name: string; total: number } | null;
  customers: { full_name: string; email: string | null; phone: string | null } | null;
}
interface Warranty { id: string; reference: string | null; status: string; serial_number: string | null; description: string; created_at: string; orders: { order_number: string } | null }

const LABEL: Record<string, string> = {
  requested: 'Request submitted', under_review: 'Under review', awaiting_info: 'Awaiting info', approved: 'Approved',
  rejected: 'Rejected', awaiting_shipment: 'Awaiting shipment', received: 'Received', inspecting: 'Inspecting',
  resolution_approved: 'Resolution approved', refund_processing: 'Refund processing', replacement_preparing: 'Replacement preparing',
  completed: 'Completed', cancelled: 'Cancelled',
}
const TONE: Record<string, string> = {
  requested: 'bg-blue-50 text-primary', under_review: 'bg-blue-50 text-primary', awaiting_info: 'bg-amber-50 text-amber-700',
  approved: 'bg-emerald/10 text-emerald', rejected: 'bg-red-50 text-error', awaiting_shipment: 'bg-indigo-50 text-indigo-700',
  received: 'bg-indigo-50 text-indigo-700', inspecting: 'bg-indigo-50 text-indigo-700', resolution_approved: 'bg-emerald/10 text-emerald',
  refund_processing: 'bg-emerald/10 text-emerald', replacement_preparing: 'bg-emerald/10 text-emerald', completed: 'bg-emerald/10 text-emerald', cancelled: 'bg-slate-100 text-muted',
}
const lab = (s: string) => LABEL[s] || s.replace(/_/g, ' ')
const tone = (s: string) => TONE[s] || 'bg-slate-100 text-muted'

const FILTERS = ['all', 'requested', 'under_review', 'awaiting_info', 'approved', 'awaiting_shipment', 'received', 'inspecting', 'resolution_approved', 'refund_processing', 'replacement_preparing', 'completed', 'rejected', 'cancelled'] as const

export default function AdminReturns() {
  const { user } = useAuthStore()
  const [rows, setRows] = useState<Row[]>([])
  const [refunds, setRefunds] = useState<Refund[]>([])
  const [warranties, setWarranties] = useState<Warranty[]>([])
  const [filter, setFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [refundAmount, setRefundAmount] = useState('')
  const [inspSerial, setInspSerial] = useState('')
  const [inspDecision, setInspDecision] = useState('accept')
  const [inspNotes, setInspNotes] = useState('')

  const isOwnerManager = user?.role === 'owner' || user?.role === 'manager'

  const load = async () => {
    setLoading(true); setMsg('')
    const supabase = getSupabase(); if (!supabase) return
    const [r, f, w] = await Promise.all([
      supabase.from('returns').select('id, reference, order_id, status, reason_category, details, preferred_resolution, resolution, quantity, created_at, return_items(id, product_name, quantity, line_total), return_events(id, status, note, created_at), return_inspections(id, serial_number, decision, notes, created_at), return_evidence(id, url, media_type), orders(order_number, guest_name, total), customers(full_name, email, phone)').order('created_at', { ascending: false }),
      supabase.from('refunds').select('id, return_id, amount, status, reference, created_at').order('created_at', { ascending: false }),
      supabase.from('warranty_claims').select('id, reference, status, serial_number, description, created_at, orders(order_number)').order('created_at', { ascending: false }),
    ])
    if (r.data) setRows(r.data as unknown as Row[])
    if (f.data) setRefunds(f.data as unknown as Refund[])
    if (w.data) setWarranties(w.data as unknown as Warranty[])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length }
    for (const r of rows) c[r.status] = (c[r.status] || 0) + 1
    return c
  }, [rows])

  const visible = rows.filter((r) => (filter === 'all' || r.status === filter) && (!search.trim() || [r.reference, r.orders?.order_number, r.customers?.full_name, r.customers?.email].filter(Boolean).join(' ').toLowerCase().includes(search.trim().toLowerCase())))
  const current = rows.find((r) => r.id === selected) || null

  const act = async (fn: () => Promise<{ error: any }>, ok: string) => {
    setBusy(true); setMsg('')
    const { error } = await fn()
    setBusy(false)
    if (error) return setMsg(error.message)
    setMsg(ok); triggerEmailOutbox(); load()
  }

  const setStatus = (id: string, status: string) => act(async () => {
    const supabase = getSupabase(); if (!supabase) return { error: new Error('no db') }
    return supabase.rpc('staff_set_return_status', { p_return_id: id, p_status: status, p_note: `Status changed to ${lab(status)}` })
  }, 'Status updated.')

  const inspect = (id: string) => act(async () => {
    const supabase = getSupabase(); if (!supabase) return { error: new Error('no db') }
    return supabase.rpc('record_return_inspection', { p_return_id: id, p_payload: { serial_number: inspSerial, decision: inspDecision, notes: inspNotes, checklist: {} } })
  }, 'Inspection recorded.')

  const authorise = (id: string) => act(async () => {
    const supabase = getSupabase(); if (!supabase) return { error: new Error('no db') }
    const amt = Number(refundAmount)
    if (!(amt > 0)) return { error: new Error('Enter a refund amount') }
    return supabase.rpc('authorise_refund', { p_return_id: id, p_amount: amt, p_method: 'original', p_note: 'Authorised by staff' })
  }, 'Refund authorised (not yet paid).')

  const confirmRefund = (refundId: string) => {
    const ref = prompt('Enter the payment transaction reference to confirm this refund:')
    if (!ref) return
    act(async () => {
      const supabase = getSupabase(); if (!supabase) return { error: new Error('no db') }
      return supabase.rpc('confirm_refund', { p_refund_id: refundId, p_reference: ref })
    }, 'Refund marked completed.')
  }

  const replacement = (id: string) => act(async () => {
    const supabase = getSupabase(); if (!supabase) return { error: new Error('no db') }
    return supabase.rpc('create_replacement_order', { p_return_id: id })
  }, 'Replacement order created.')

  const evidenceUrl = async (path: string) => {
    const supabase = getSupabase(); if (!supabase) return ''
    const { data } = await supabase.storage.from('return-evidence').createSignedUrl(path, 3600)
    return data?.signedUrl || ''
  }

  return (
    <AdminLayout title="Returns & Refunds" subtitle="Manage returns, inspections, refunds, replacements and warranty claims"
      actions={<button type="button" onClick={load} className="btn btn-outline !h-9 px-3 text-xs font-bold"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>}>
      <div className="space-y-4">
        {msg && <div className="rounded-lg border border-line bg-card px-4 py-3 text-sm text-ink">{msg}</div>}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {[
            ['New', counts.requested || 0], ['Review', counts.under_review || 0], ['Awaiting item', counts.awaiting_shipment || 0],
            ['Inspecting', counts.inspecting || 0], ['Refund processing', counts.refund_processing || 0], ['Completed', counts.completed || 0], ['Warranty', warranties.length],
          ].map(([l, n]) => <div key={String(l)} className="rounded-xl border border-line bg-card p-3"><p className="text-xl font-extrabold text-ink">{n}</p><p className="text-[10px] font-semibold text-muted">{l}</p></div>)}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="input text-xs sm:max-w-xs" placeholder="Search reference, order or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {FILTERS.map((f) => <button key={f} type="button" onClick={() => setFilter(f)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${filter === f ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>{f === 'all' ? 'All' : lab(f)} {counts[f] ? `(${counts[f]})` : ''}</button>)}
          </div>
        </div>

        {loading ? <div className="rounded-xl border border-line bg-card p-10 text-center text-sm text-muted">Loading…</div> : visible.length === 0 ? (
          <div className="rounded-xl border border-line bg-card p-12 text-center"><RotateCcw className="mx-auto h-8 w-8 text-line" /><p className="mt-3 text-sm font-bold text-ink">No return requests</p></div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
            <ul className="space-y-2">
              {visible.map((r) => (
                <li key={r.id} className={`rounded-xl border bg-card p-3 ${selected === r.id ? 'border-primary' : 'border-line'}`}>
                  <button type="button" onClick={() => setSelected(r.id)} className="w-full text-left">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{r.reference || r.id.slice(0, 8)}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${tone(r.status)}`}>{lab(r.status)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">{r.orders?.order_number || '—'} · {r.customers?.full_name || r.orders?.guest_name || 'Customer'} · {formatNairobi(r.created_at)}</p>
                    <p className="text-[11px] text-muted">{r.quantity} item(s) · {r.reason_category || '—'}</p>
                  </button>
                </li>
              ))}
            </ul>

            <div className="h-fit rounded-xl border border-line bg-card p-4 lg:sticky lg:top-20">
              {!current ? <p className="text-xs text-muted">Select a request to review.</p> : (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between"><span className="font-mono font-bold text-ink">{current.reference}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${tone(current.status)}`}>{lab(current.status)}</span></div>
                  <p className="text-muted">{current.orders?.order_number} · {current.customers?.full_name} · {current.customers?.email || current.customers?.phone}</p>
                  <p className="text-muted">{current.reason_category}{current.preferred_resolution ? ` · wants ${current.preferred_resolution}` : ''}</p>
                  {current.details && <p className="text-ink/80">{current.details}</p>}
                  <div className="space-y-1">{current.return_items.map((it) => <div key={it.id} className="flex justify-between text-muted"><span>{it.product_name} × {it.quantity}</span><span className="font-semibold text-ink">{formatKES(it.line_total)}</span></div>)}</div>

                  {current.return_evidence.length > 0 && <div className="flex flex-wrap gap-2">{current.return_evidence.map((e) => <EvidenceThumb key={e.id} path={e.url} url={evidenceUrl} />)}</div>}

                  {current.return_events.length > 0 && <div className="space-y-1 border-t border-line pt-2">{current.return_events.map((ev) => <div key={ev.id} className="flex items-start gap-1.5 text-[11px]"><span className="font-semibold text-ink">{lab(ev.status)}</span><span className="text-muted">· {formatNairobi(ev.created_at)}</span></div>)}</div>}

                  {current.return_inspections.length > 0 && <div className="rounded-lg border border-line bg-slate-50 p-2">{current.return_inspections.map((i) => <p key={i.id} className="text-[11px] text-muted">Inspection: {i.decision || 'recorded'}{i.serial_number ? ` · SN ${i.serial_number}` : ''}{i.notes ? ` · ${i.notes}` : ''}</p>)}</div>}

                  {refunds.filter((f) => f.return_id === current.id).map((f) => (
                    <div key={f.id} className="flex items-center justify-between rounded-lg border border-line px-2 py-1.5">
                      <span className="text-[11px] capitalize text-muted">{f.status.replace(/_/g, ' ')} · {formatKES(f.amount)}</span>
                      {isOwnerManager && f.status !== 'completed' && <button type="button" onClick={() => confirmRefund(f.id)} className="text-[11px] font-bold text-primary hover:underline">Confirm paid</button>}
                    </div>
                  ))}

                  <div className="flex flex-wrap gap-1.5 border-t border-line pt-2">
                    {current.status === 'requested' && <><button type="button" disabled={busy} onClick={() => setStatus(current.id, 'under_review')} className="link-pill">Review</button><button type="button" disabled={busy} onClick={() => setStatus(current.id, 'approved')} className="link-pill">Approve</button><button type="button" disabled={busy} onClick={() => setStatus(current.id, 'rejected')} className="link-pill">Reject</button></>}
                    {current.status === 'approved' && <button type="button" disabled={busy} onClick={() => setStatus(current.id, 'awaiting_shipment')} className="link-pill">Await shipment</button>}
                    {current.status === 'awaiting_shipment' && <button type="button" disabled={busy} onClick={() => setStatus(current.id, 'received')} className="link-pill">Mark received</button>}
                    {current.status === 'received' && <button type="button" disabled={busy} onClick={() => setStatus(current.id, 'inspecting')} className="link-pill">Start inspection</button>}
                    {current.status === 'inspecting' && <button type="button" disabled={busy} onClick={() => setStatus(current.id, 'resolution_approved')} className="link-pill">Approve resolution</button>}
                    {current.status === 'resolution_approved' && <button type="button" disabled={busy} onClick={() => setStatus(current.id, 'refund_processing')} className="link-pill">Refund</button>}
                    {current.status === 'resolution_approved' && <button type="button" disabled={busy} onClick={() => setStatus(current.id, 'replacement_preparing')} className="link-pill">Replace</button>}

                    <input type="number" min={1} step="0.01" placeholder="Amount" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className="input !h-8 w-24 text-[11px]" />
                    {isOwnerManager && <button type="button" disabled={busy} onClick={() => authorise(current.id)} className="link-pill">Authorise refund</button>}
                    {isOwnerManager && <button type="button" disabled={busy} onClick={() => replacement(current.id)} className="link-pill">Create replacement</button>}
                  </div>

                  <div className="rounded-lg border border-line bg-slate-50 p-2">
                    <p className="mb-1 text-[11px] font-bold text-ink">Record inspection</p>
                    <input className="input !h-8 w-full text-[11px]" placeholder="Serial number" value={inspSerial} onChange={(e) => setInspSerial(e.target.value)} />
                    <select className="input mt-1 !h-8 w-full text-[11px]" value={inspDecision} onChange={(e) => setInspDecision(e.target.value)}>{['accept', 'reject', 'repair', 'replace', 'refund'].map((d) => <option key={d} value={d}>{d}</option>)}</select>
                    <textarea className="input mt-1 w-full text-[11px]" rows={2} placeholder="Notes / test results" value={inspNotes} onChange={(e) => setInspNotes(e.target.value)} />
                    <button type="button" disabled={busy} onClick={() => inspect(current.id)} className="link-pill mt-1">Save inspection</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {warranties.length > 0 && (
          <div className="rounded-xl border border-line bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck className="h-4 w-4 text-primary" /> Warranty claims ({warranties.length})</h2>
            <div className="mt-2 space-y-1">{warranties.map((w) => <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-2 py-1.5 text-[11px]"><span className="font-mono font-bold text-ink">{w.reference}</span><span className="text-muted">{w.orders?.order_number} · {w.serial_number || 'no serial'}</span><span className="capitalize text-muted">{w.status.replace(/_/g, ' ')}</span></div>)}</div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}

function EvidenceThumb({ path, url }: { path: string; url: (p: string) => Promise<string> }) {
  const [src, setSrc] = useState('')
  useEffect(() => { url(path).then(setSrc) }, [path])
  return src ? <a href={src} target="_blank" rel="noreferrer" className="h-14 w-14 overflow-hidden rounded border border-line bg-slate-50"><img src={src} alt="evidence" className="h-full w-full object-cover" /></a> : <span className="h-14 w-14 rounded border border-line bg-slate-50" />
}