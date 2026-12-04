import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import {
  RotateCcw, Clock, RefreshCw, Search, User, Mail, Phone, CheckCircle2, XCircle, AlertTriangle, ChevronRight
} from 'lucide-react'

interface CancellationRow {
  id: string
  order_id: string
  customer_id: string | null
  requested_by: string | null
  processed_by: string | null
  reason: string
  reason_category: string
  status: string
  refund_amount: number | null
  refund_status: string | null
  refund_reference: string | null
  notes: string | null
  requested_at: string
  processed_at: string | null
  created_at: string
  updated_at: string
  orders?: { order_number: string; customer_id: string | null; guest_name: string; guest_email: string | null; guest_phone: string | null; total: number; status: string } | null
  customers?: { full_name: string | null; email: string | null; phone: string | null } | null
  profiles?: { full_name: string | null } | null
}

const CATEGORY_LABELS: Record<string, string> = {
  duplicate_order: 'Duplicate Order',
  found_better_price: 'Found Better Price',
  delivery_delay: 'Delivery Delay',
  changed_mind: 'Changed Mind',
  stock_unavailable: 'Stock Unavailable',
  payment_issue: 'Payment Issue',
  other: 'Other',
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-amber/10 text-amber-700' },
  approved: { label: 'Approved', color: 'bg-blue/10 text-blue-700' },
  rejected: { label: 'Rejected', color: 'bg-red/10 text-red-700' },
  completed: { label: 'Completed', color: 'bg-emerald/10 text-emerald-700' },
}

export default function AdminCancellations() {
  const [rows, setRows] = useState<CancellationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [processing, setProcessing] = useState<string | null>(null)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'completed'>('all')

  const loadRows = async () => {
    const supabase = getSupabase()
    if (!supabase) { setError('Database not configured'); setLoading(false); return }
    setLoading(true)
    try {
      const { data, error: err } = await supabase
        .from('order_cancellations')
        .select('*, orders(order_number, customer_id, guest_name, guest_email, guest_phone, total, status), customers(full_name, email, phone), profiles(full_name)')
        .order('requested_at', { ascending: false })
        .limit(500)
      if (err) throw err
      setRows((data || []) as CancellationRow[])
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadRows() }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      const catMatch = statusFilter === 'all' || r.status === statusFilter
      const textMatch = !q ||
        (r.orders?.order_number || '').toLowerCase().includes(q) ||
        (r.orders?.guest_name || '').toLowerCase().includes(q) ||
        (r.orders?.guest_email || '').toLowerCase().includes(q) ||
        (r.customers?.full_name || '').toLowerCase().includes(q) ||
        (r.customers?.email || '').toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
      return catMatch && textMatch
    })
  }, [rows, search, statusFilter])

  const processCancellation = async (id: string, action: 'approved' | 'rejected' | 'completed', refundAmount: number | null = null) => {
    const supabase = getSupabase()
    if (!supabase) return
    setProcessing(id)
    try {
      const { error: err } = await supabase.rpc('process_order_cancellation', {
        p_cancellation_id: id,
        p_action: action,
        p_processed_by: null,
        p_refund_amount: refundAmount,
        p_refund_status: action === 'completed' ? 'completed' : null,
        p_refund_reference: null,
        p_notes: null,
      })
      if (err) throw err
      setMessage(`Cancellation ${action}.`)
      setError(null)
      setProcessing(null)
      void loadRows()
    } catch (err: any) {
      setError(err.message)
      setProcessing(null)
    }
  }

  const pendingCount = filtered.filter((r) => r.status === 'pending').length
  const totalRefunded = filtered
    .filter((r) => r.status === 'completed')
    .reduce((s, r) => s + Number(r.refund_amount || 0), 0)

  if (loading) {
    return (
      <AdminLayout title="Order Cancellation Centre" subtitle="Manage cancellation requests and refunds">
        <div className="p-8 text-center text-muted">Loading cancellations…</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout
      title="Order Cancellation Centre"
      subtitle={`${pendingCount} pending · ${formatKES(totalRefunded)} total refunded`}
      actions={
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-primary"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="completed">Completed</option>
          </select>
          <button
            type="button"
            onClick={() => navigate('/admin/orders')}
            className="btn btn-outline !h-9 px-3 text-xs font-bold"
          >
            <ChevronRight className="h-3.5 w-3.5" /> Orders
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm font-bold text-red-400">
          Error: {error}
        </div>
      )}
      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">✕</button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order number, customer, or reason"
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary sm:w-96"
          />
        </div>
        <span className="text-xs font-bold text-muted">{filtered.length} request(s)</span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-line bg-card p-12 text-center">
          <RotateCcw className="mx-auto h-10 w-10 text-line" />
          <p className="mt-3 text-sm font-bold text-ink">No cancellation requests.</p>
          <p className="text-xs text-muted">Customers request cancellations from their account or support.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="border-b border-line bg-mist p-3">
            <h2 className="font-display text-sm font-bold text-ink">Cancellation Requests</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-right">Order Total</th>
                  <th className="px-3 py-2.5">Reason</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Refund</th>
                  <th className="px-3 py-2.5">Requested</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => {
                  const cfg = STATUS_CONFIG[r.status] || { label: r.status, color: 'bg-mist text-slate-500' }
                  const isPending = r.status === 'pending'
                  const isProcessing = processing === r.id
                  return (
                    <tr key={r.id} className="hover:bg-mist/40">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-ink">#{r.orders?.order_number || r.order_id.slice(-8)}</div>
                        <div className="text-[10px] text-muted">{r.orders?.guest_name || r.customers?.full_name || 'Guest'}</div>
                        <div className="text-[10px] text-muted">{r.orders?.guest_email || r.customers?.email || r.orders?.guest_phone || r.customers?.phone || '—'}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-bold text-ink">{r.customers?.full_name || r.orders?.guest_name || '—'}</div>
                        <div className="text-[10px] text-muted">{r.customers?.email || r.orders?.guest_email || '—'}</div>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-ink">{formatKES(Number(r.orders?.total || 0))}</td>
                      <td className="px-3 py-3">
                        <div className="text-sm font-bold text-ink truncate max-w-xs">{r.reason}</div>
                        <div className="text-[10px] text-muted">{CATEGORY_LABELS[r.reason_category] || r.reason_category}</div>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cfg.color}`}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        {r.refund_amount != null ? formatKES(Number(r.refund_amount)) : '—'}
                        {r.refund_status && (
                          <div className="text-[10px] text-muted">{r.refund_status.replace(/_/g, ' ')}</div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-muted">{formatNairobi(r.requested_at)}</td>
                      <td className="px-3 py-3 text-right">
                        {isPending && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => processCancellation(r.id, 'approved')}
                              className="rounded border border-line bg-white px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-50 transition-colors"
                              title="Approve"
                            >
                              {isProcessing ? <Clock className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                            </button>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => processCancellation(r.id, 'rejected')}
                              className="ml-1 rounded border border-line bg-white px-2 py-1 text-[10px] font-bold text-red-700 hover:bg-red-50 transition-colors"
                              title="Reject"
                            >
                              <XCircle className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        {!isPending && (
                          <span className="text-[10px] text-muted">{cfg.label}</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted"><AlertTriangle className="h-3.5 w-3.5" />Completing a cancellation marks the order as cancelled and logs a customer activity.</p>
    </AdminLayout>
  )
}
