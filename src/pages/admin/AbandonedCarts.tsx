import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import {
  ShoppingCart, Clock, RefreshCw, Mail, Send, User, Search, CheckCircle2, AlertTriangle, ChevronRight
} from 'lucide-react'

interface AbandonedCartRow {
  id: string
  cart_id: string
  customer_id: string | null
  session_id: string
  subtotal: number
  item_count: number
  status: string
  recovered_at: string | null
  recovery_email_sent: boolean
  recovery_email_sent_at: string | null
  created_at: string
  updated_at: string
  customers?: { full_name: string | null; email: string | null; phone: string | null } | null
}

export default function AdminAbandonedCarts() {
  const [rows, setRows] = useState<AbandonedCartRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [detecting, setDetecting] = useState(false)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const loadRows = async () => {
    const supabase = getSupabase()
    if (!supabase) { setError('Database not configured'); setLoading(false); return }
    setLoading(true)
    try {
      const { data, error: err } = await supabase
        .from('abandoned_carts')
        .select('*, customers(full_name, email, phone)')
        .order('created_at', { ascending: false })
        .limit(500)
      if (err) throw err
      setRows((data || []) as AbandonedCartRow[])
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
    if (!q) return rows
    return rows.filter((r) =>
      (r.customers?.full_name || '').toLowerCase().includes(q) ||
      (r.customers?.email || '').toLowerCase().includes(q) ||
      (r.customers?.phone || '').toLowerCase().includes(q) ||
      r.session_id.toLowerCase().includes(q)
    )
  }, [rows, search])

  const runDetection = async () => {
    const supabase = getSupabase()
    if (!supabase) return
    setDetecting(true)
    try {
      const { data, error: err } = await supabase.rpc('detect_abandoned_carts', { p_threshold_hours: 24 })
      if (err) throw err
      setMessage(`Detected ${data ?? 0} new abandoned cart(s).`)
      setError(null)
      void loadRows()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setDetecting(false)
    }
  }

  const markRecovered = async (id: string) => {
    const supabase = getSupabase()
    if (!supabase) return
    try {
      const { error: err } = await supabase
        .from('abandoned_carts')
        .update({ status: 'recovered', recovered_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', id)
      if (err) throw err
      setMessage('Marked as recovered.')
      setError(null)
      void loadRows()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const sendRecoveryEmail = async (row: AbandonedCartRow) => {
    const supabase = getSupabase()
    if (!supabase) return
    try {
      // Queue recovery emails for all pending abandoned carts via Edge Function.
      await supabase.functions.invoke('send-cart-recovery-emails', { body: {} })
      setMessage('Recovery email(s) queued.')
      setError(null)
      void loadRows()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const totalPotential = filtered.reduce((s, r) => s + Number(r.subtotal || 0), 0)
  const activeCount = filtered.filter((r) => r.status === 'active').length

  if (loading) {
    return (
      <AdminLayout title="Abandoned Carts" subtitle="Carts with items that have not converted to orders">
        <div className="p-8 text-center text-muted">Loading abandoned carts…</div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout
      title="Abandoned Carts"
      subtitle={`${activeCount} active · ${formatKES(totalPotential)} potential recovery`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runDetection}
            disabled={detecting}
            className="btn btn-outline !h-9 px-3 text-xs font-bold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${detecting ? 'animate-spin' : ''}`} /> Detect
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/customers')}
            className="btn btn-outline !h-9 px-3 text-xs font-bold"
          >
            <User className="h-3.5 w-3.5" /> Customers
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
            placeholder="Search customer, email, phone or session"
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary sm:w-96"
          />
        </div>
        <span className="text-xs font-bold text-muted">{filtered.length} cart(s)</span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-line bg-card p-12 text-center">
          <ShoppingCart className="mx-auto h-10 w-10 text-line" />
          <p className="mt-3 text-sm font-bold text-ink">No abandoned carts.</p>
          <p className="text-xs text-muted">Carts idle for 24+ hours with items appear here.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          <div className="border-b border-line bg-mist p-3">
            <h2 className="font-display text-sm font-bold text-ink">Active Abandoned Carts</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-center">Items</th>
                  <th className="px-3 py-2.5 text-right">Subtotal</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Recovery Email</th>
                  <th className="px-3 py-2.5">Detected</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-mist/40">
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink">{r.customers?.full_name || 'Guest'}</div>
                      <div className="text-[10px] text-muted">{r.customers?.email || r.customers?.phone || '—'}</div>
                      <div className="text-[10px] text-muted font-mono">{r.session_id.slice(-8)}</div>
                    </td>
                    <td className="px-3 py-3 text-center font-bold">{r.item_count}</td>
                    <td className="px-3 py-3 text-right font-extrabold text-ink">{formatKES(r.subtotal)}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        r.status === 'active' ? 'bg-amber/10 text-amber-700' : 'bg-emerald/10 text-emerald'
                      }`}>
                        {r.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        r.recovery_email_sent ? 'bg-emerald/10 text-emerald' : 'bg-mist text-slate-500'
                      }`}>
                        {r.recovery_email_sent ? 'Sent' : 'Pending'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted">{formatNairobi(r.created_at)}</td>
                    <td className="px-3 py-3 text-right">
                      {r.status === 'active' && (
                        <>
                          <button
                            type="button"
                            onClick={() => sendRecoveryEmail(r)}
                            className="mr-2 inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-1 text-[10px] font-bold text-ink hover:bg-mist transition-colors"
                            title="Send recovery email"
                          >
                            <Mail className="h-3 w-3" /> Email
                          </button>
                          <button
                            type="button"
                            onClick={() => markRecovered(r.id)}
                            className="inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-1 text-[10px] font-bold text-ink hover:bg-mist transition-colors"
                            title="Mark recovered"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Recovered
                          </button>
                        </>
                      )}
                      {r.status !== 'active' && (
                        <span className="text-[10px] text-muted">{r.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted"><AlertTriangle className="h-3.5 w-3.5" />Recovery emails are queued via the outbox processor and sent on the next cycle.</p>
    </AdminLayout>
  )
}
