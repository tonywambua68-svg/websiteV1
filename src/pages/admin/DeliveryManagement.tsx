import { FormEvent, useEffect, useMemo, useState } from 'react'
import AdminLayout from './AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { triggerEmailOutbox } from '@/lib/emailTrigger'
import { Truck, ChevronRight, Edit, Save, X, AlertCircle, CheckCircle2, Phone, MapPin, DollarSign } from 'lucide-react'

type DeliveryOrder = {
  id: string
  order_number: string
  guest_name: string
  guest_phone: string | null
  guest_email: string | null
  delivery_location: string | null
  delivery_zone_name: string | null
  status: string
  delivery_status: string | null
  delivery_fee: number
  rider_quotation_kes: number | null
  coordination_fee_kes: number
  delivery_fee_override_kes: number | null
  delivery_fee_confirmed_by_customer: boolean
  delivery_confirmed_at: string | null
  delivery_notes: string | null
  is_outside_nairobi: boolean
  created_at: string
  total: number
}

type SettingsState = {
  coordination_fee_enabled: boolean
  coordination_fee_default_kes: number
  outside_nairobi_manual_only: boolean
}

export default function AdminDeliveryManagement() {
  const [orders, setOrders] = useState<DeliveryOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState<SettingsState>({
    coordination_fee_enabled: true,
    coordination_fee_default_kes: 50,
    outside_nairobi_manual_only: true,
  })
  const [settingsLoading, setSettingsLoading] = useState(true)
  const [saving, setSaving] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState<string | null>(null)
  const [messageType, setMessageType] = useState<'success' | 'error'>('success')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_fee' | 'fee_confirmed' | 'outside_nairobi'>('all')
  const [editedOrderId, setEditedOrderId] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, { rider_quotation: string; override: string | null; delivery_status: string | null; delivery_notes: string }>>({})

  const loadOrders = async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setMessage('Orders cannot be loaded because the store database is not configured.')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('id, order_number, guest_name, guest_phone, guest_email, delivery_location, delivery_zone_name, status, delivery_status, delivery_fee, rider_quotation_kes, coordination_fee_kes, delivery_fee_override_kes, delivery_fee_confirmed_by_customer, delivery_confirmed_at, delivery_notes, is_outside_nairobi, created_at, total')
        .order('created_at', { ascending: false })

      if (error) throw error
      const rows = (data ?? []) as DeliveryOrder[]
      setOrders(rows)
      // Initialize drafts for orders that don't have them
      const newDrafts: Record<string, { rider_quotation: string; override: string | null; delivery_status: string | null; delivery_notes: string }> = {}
      for (const row of rows) {
        if (!drafts[row.id]) {
          newDrafts[row.id] = {
            rider_quotation: String(row.rider_quotation_kes ?? ''),
            override: row.delivery_fee_override_kes !== null ? String(row.delivery_fee_override_kes) : null,
            delivery_status: row.delivery_status ?? null,
            delivery_notes: row.delivery_notes ?? '',
          }
        }
      }
      setDrafts({ ...drafts, ...newDrafts })
    } catch (err: any) {
      setMessage(`Could not load orders: ${err.message || 'check the database connection.'}`)
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  const loadSettings = async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setSettingsLoading(false)
      return
    }
    setSettingsLoading(true)
    try {
      const { data, error } = await supabase
        .from('business_settings')
        .select('key, value')
        .in('key', ['delivery_coordination_fee_enabled', 'delivery_coordination_fee_default_kes', 'delivery_outside_nairobi_manual_only'])

      if (error) throw error
      const kv = Object.fromEntries((data ?? []).map((row: any) => [row.key, row.value]))
      setSettings({
        coordination_fee_enabled: kv.delivery_coordination_fee_enabled !== 'false',
        coordination_fee_default_kes: Number(kv.delivery_coordination_fee_default_kes) || 50,
        outside_nairobi_manual_only: kv.delivery_outside_nairobi_manual_only !== 'false',
      })
    } catch (err: any) {
      setMessage(`Could not load delivery settings: ${err.message || 'check the database connection.'}`)
      setMessageType('error')
    } finally {
      setSettingsLoading(false)
    }
  }

  useEffect(() => {
    loadOrders()
    loadSettings()
  }, [])

  const saveSettings = async () => {
    const supabase = getSupabase()
    if (!supabase) return
    try {
      await supabase.from('business_settings').upsert([
        { key: 'delivery_coordination_fee_enabled', value: String(settings.coordination_fee_enabled) },
        { key: 'delivery_coordination_fee_default_kes', value: String(settings.coordination_fee_default_kes) },
        { key: 'delivery_outside_nairobi_manual_only', value: String(settings.outside_nairobi_manual_only) },
      ], { onConflict: 'key' })
      setMessage('Delivery settings saved.')
      setMessageType('success')
    } catch (err: any) {
      setMessage(`Failed to save settings: ${err.message || 'check the database connection.'}`)
      setMessageType('error')
    }
  }

  const calcFinalFee = (order: DeliveryOrder, draft: { rider_quotation: string; override: string | null; delivery_status: string | null; delivery_notes: string }): { base: number; coordination: number; override: number | null; final: number } => {
    const rider = Number(draft.rider_quotation) || 0
    const coordination = settings.coordination_fee_enabled ? settings.coordination_fee_default_kes : 0
    const base = order.rider_quotation_kes ?? rider
    const override = draft.override !== null && draft.override !== '' ? Number(draft.override) : null
    const final = override !== null ? override : base + coordination
    return { base, coordination, override, final: Math.max(0, final) }
  }

  const handleOrderSave = async (order: DeliveryOrder) => {
    const draft = drafts[order.id]
    if (!draft) return

    const supabase = getSupabase()
    if (!supabase) return

    setSaving((prev) => new Set(prev).add(order.id))
    try {
      const rider = Number(draft.rider_quotation) || 0
      const coordination = settings.coordination_fee_enabled ? settings.coordination_fee_default_kes : 0
      const override = draft.override !== null && draft.override !== '' ? Number(draft.override) : null
      const finalFee = override !== null ? override : rider + coordination

      const updates: Record<string, any> = {}
      if (draft.rider_quotation !== '' && draft.rider_quotation !== String(order.rider_quotation_kes ?? '')) {
        updates.rider_quotation_kes = rider
      }
      if (override !== null) {
        updates.delivery_fee_override_kes = override
        updates.delivery_fee = finalFee
      } else if (updates.rider_quotation_kes !== undefined) {
        updates.delivery_fee = rider + coordination
      }
      if (draft.delivery_status !== null && draft.delivery_status !== order.delivery_status) {
        updates.delivery_status = draft.delivery_status
      }
      if (draft.delivery_notes !== (order.delivery_notes ?? '')) {
        updates.delivery_notes = draft.delivery_notes || null
      }
      if (updates.delivery_fee !== undefined && !order.delivery_fee_confirmed_by_customer) {
        // Fee changed but not yet confirmed by customer - reset confirmation
        updates.delivery_fee_confirmed_by_customer = false
      }

      const keys = Object.keys(updates)
      if (keys.length === 0) {
        setMessage('No changes to save.')
        return
      }

      const { error } = await supabase.from('orders').update(updates).eq('id', order.id)
      if (error) throw error

      // Clear edit mode
      setEditedOrderId(null)
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[order.id]
        return next
      })
      await loadOrders()
      void triggerEmailOutbox()
      setMessage(`Order ${order.order_number} delivery details updated.`)
      setMessageType('success')
    } catch (err: any) {
      setMessage(`Failed to update order: ${err.message || 'check the database connection.'}`)
      setMessageType('error')
    } finally {
      setSaving((prev) => {
        const next = new Set(prev)
        next.delete(order.id)
        return next
      })
    }
  }

  const handleConfirmFee = async (order: DeliveryOrder) => {
    const supabase = getSupabase()
    if (!supabase) return

    setSaving((prev) => new Set(prev).add(order.id))
    try {
      const { error } = await supabase.from('orders').update({
        delivery_fee_confirmed_by_customer: true,
        delivery_confirmed_at: new Date().toISOString(),
      }).eq('id', order.id)
      if (error) throw error

      await loadOrders()
      void triggerEmailOutbox()
      setMessage(`Order ${order.order_number} delivery fee confirmed by customer.`)
      setMessageType('success')
    } catch (err: any) {
      setMessage(`Failed to confirm fee: ${err.message || 'check the database connection.'}`)
      setMessageType('error')
    } finally {
      setSaving((prev) => {
        const next = new Set(prev)
        next.delete(order.id)
        return next
      })
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesSearch = search === '' ||
        order.order_number.toLowerCase().includes(search.toLowerCase()) ||
        order.guest_name.toLowerCase().includes(search.toLowerCase()) ||
        (order.guest_phone && order.guest_phone.includes(search)) ||
        (order.delivery_location && order.delivery_location.toLowerCase().includes(search.toLowerCase()))

      const matchesFilter = () => {
        switch (statusFilter) {
          case 'pending_fee':
            return !order.delivery_fee_confirmed_by_customer
          case 'fee_confirmed':
            return order.delivery_fee_confirmed_by_customer
          case 'outside_nairobi':
            return order.is_outside_nairobi
          default:
            return true
        }
      }

      return matchesSearch && matchesFilter()
    })
  }, [orders, search, statusFilter])

  const hasChanges = (order: DeliveryOrder) => {
    const draft = drafts[order.id]
    if (!draft) return false
    const riderChanged = draft.rider_quotation !== '' && draft.rider_quotation !== String(order.rider_quotation_kes ?? '')
    const overrideChanged = draft.override !== null && draft.override !== (order.delivery_fee_override_kes !== null ? String(order.delivery_fee_override_kes) : '')
    const statusChanged = draft.delivery_status !== null && draft.delivery_status !== order.delivery_status
    const notesChanged = draft.delivery_notes !== (order.delivery_notes ?? '')
    return riderChanged || overrideChanged || statusChanged || notesChanged
  }

  if (!settingsLoading && !loading) {
    return null
  }

  return (
    <AdminLayout title="Delivery Management" subtitle="Rider quotation, coordination fee, and delivery confirmation">
      {message && (
        <div className={`mb-4 rounded-lg border p-3 text-xs font-bold ${messageType === 'success' ? 'border-teal/30 bg-mint/50 text-tealdeep' : 'border-error/30 bg-error/50 text-errordeep'}`}>
          {message}
        </div>
      )}

      {/* Coordination Fee Settings */}
      <div className="mb-6 overflow-hidden rounded-xl border border-line bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-line bg-mist px-5 py-3">
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-tealdeep" />
            <h2 className="font-display text-sm font-bold text-ink">Coordination Fee Settings</h2>
          </div>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.coordination_fee_enabled}
                onChange={(e) => setSettings((s) => ({ ...s, coordination_fee_enabled: e.target.checked }))}
                className="rounded border-input bg-background text-emerald focus:ring-emerald"
              />
              <label className="text-sm font-bold text-muted cursor-pointer">Enable coordination fee</label>
              <span className="text-[10px] text-muted ml-2">{settings.coordination_fee_enabled ? 'ON' : 'OFF'}</span>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-muted mb-1">Default coordination fee (KSh)</label>
              <input
                type="number"
                min="0"
                step="1"
                disabled={!settings.coordination_fee_enabled}
                value={settings.coordination_fee_default_kes}
                onChange={(e) => setSettings((s) => ({ ...s, coordination_fee_default_kes: Number(e.target.value) || 0 }))}
                placeholder="50"
                className={`input mt-1 w-full text-xs ${!settings.coordination_fee_enabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={saveSettings}
                disabled={settingsLoading}
                className="btn btn-emerald !h-10 text-xs font-bold shadow-xs disabled:opacity-50"
              >
                <Save className="h-4 w-4" /> Save Settings
              </button>
            </div>
          </div>
          <div className="p-3 bg-muted/10 rounded-lg text-xs text-muted">
            <p className="font-bold">How it works:</p>
            <p className="mt-1">Customer delivery fee = Rider quotation + Coordination fee. The admin enters the rider quotation per order; the coordination fee is added automatically unless a manual override is set. Changing the coordination fee does not affect historical orders.</p>
          </div>
        </div>
      </div>

      {/* Orders List */}
      <div className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-line bg-mist px-5 py-3">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-tealdeep" />
            <h2 className="font-display text-sm font-bold text-ink">Orders Requiring Delivery Management</h2>
          </div>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="input text-xs border border-line bg-white"
            >
              <option value="all">All orders</option>
              <option value="pending_fee">Fee pending confirmation</option>
              <option value="fee_confirmed">Fee confirmed</option>
              <option value="outside_nairobi">Outside Nairobi</option>
            </select>
            <input
              type="text"
              placeholder="Search order, customer, phone, location…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input text-xs w-64 border border-line bg-white"
            />
          </div>
        </div>

        {loading && <p className="border-b border-line px-5 py-2 text-xs text-muted">Loading delivery orders…</p>}

        <table className="w-full text-left text-xs">
          <thead className="border-b border-line text-[10px] font-extrabold uppercase text-muted">
            <tr>
              <th className="px-5 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Order Total</th>
              <th className="px-4 py-3 text-right">Rider Quotation</th>
              <th className="px-4 py-3 text-right">Coordination</th>
              <th className="px-4 py-3 text-right">Final Fee</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredOrders.length === 0 && (
              <tr>
                <td colSpan={9} className="px-5 py-8 text-center text-muted text-[12px]">
                  No orders match the current filters.
                </td>
              </tr>
            )}
            {filteredOrders.map((order) => {
              const draft = drafts[order.id] ?? {
                rider_quotation: String(order.rider_quotation_kes ?? ''),
                override: order.delivery_fee_override_kes !== null ? String(order.delivery_fee_override_kes) : null,
                delivery_status: order.delivery_status ?? null,
                delivery_notes: order.delivery_notes ?? '',
              }
              const calc = calcFinalFee(order, draft)
              const isEditing = editedOrderId === order.id
              const isOutside = order.is_outside_nairobi

              return (
                <tr
                  key={order.id}
                  className={`hover:bg-mist/40 transition-colors ${isOutside ? 'bg-amber/5' : ''} ${isEditing ? 'bg-emerald/10 border-l-2 border-emerald' : ''}`}
                >
                  <td className="px-5 py-3">
                    <p className="font-bold text-ink">{order.order_number}</p>
                    <p className="text-[10px] text-muted">{formatNairobi(order.created_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink">{order.guest_name}</p>
                    <p className="text-[10px] text-muted">{order.guest_phone || '—'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[10px] font-bold text-ink">{order.delivery_location || '—'}</p>
                    {order.delivery_zone_name && <p className="text-[9px] text-muted">{order.delivery_zone_name}</p>}
                    {isOutside && (
                      <span className="inline-flex items-center gap-1 mt-1 rounded-full px-2 py-0.5 text-[9px] font-bold bg-amber/10 text-amberdeep">
                        <AlertCircle className="h-3 w-3" /> Outside Nairobi
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-ink">
                    {formatKES(order.total)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isEditing ? (
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={draft.rider_quotation}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [order.id]: { ...prev[order.id], rider_quotation: e.target.value } }))}
                        className="input text-right w-16 text-xs font-mono font-bold"
                      />
                    ) : (
                      <span className={order.rider_quotation_kes === null ? 'text-muted italic' : 'font-bold text-ink'}>
                        {order.rider_quotation_kes === null ? '—' : formatKES(order.rider_quotation_kes)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold">
                    {settings.coordination_fee_enabled ? formatKES(calc.coordination) : formatKES(0)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-ink">
                    {isEditing ? (
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={draft.override ?? ''}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [order.id]: { ...prev[order.id], override: e.target.value || null } }))}
                        className="input text-right w-20 text-xs font-mono font-bold"
                        placeholder="override"
                      />
                    ) : (
                      <span className={calc.override !== null ? 'text-error' : 'text-ink'}>
                        {calc.override !== null ? 'Override: ' : ''}{formatKES(calc.final)}
                      </span>
                    )}
                    {calc.override !== null && (
                      <span className="text-[9px] text-error block">manual override</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                        order.delivery_fee_confirmed_by_customer
                          ? 'bg-mint text-tealdeep'
                          : order.delivery_status === 'dispatched'
                          ? 'bg-emerald text-emeralddeep'
                          : order.delivery_status === 'delivered'
                          ? 'bg-emerald text-emeralddeep'
                          : 'bg-mist text-muted'
                      }`}
                    >
                      {order.delivery_fee_confirmed_by_customer ? 'Fee Confirmed' : order.delivery_status || 'Pending'}
                    </span>
                    {!order.delivery_fee_confirmed_by_customer && !isOutside && (
                      <span className="text-[9px] text-error block mt-0.5">Awaiting customer confirmation</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isEditing ? (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleOrderSave(order)}
                          disabled={saving.has(order.id) || !hasChanges(order)}
                          className="btn btn-emerald !h-8 text-[10px] font-bold shadow-xs disabled:opacity-50"
                        >
                          <Save className="h-3 w-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditedOrderId(null)}
                          className="btn btn-outline !h-8 text-[10px] font-bold"
                        >
                          <X className="h-3 w-3" /> Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setEditedOrderId(order.id)}
                          className="text-muted hover:text-teal"
                          aria-label="Edit delivery details"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        {!order.delivery_fee_confirmed_by_customer && !isOutside && (
                          <button
                            type="button"
                            onClick={() => handleConfirmFee(order)}
                            disabled={saving.has(order.id)}
                            className="text-teal hover:text-tealdeep font-bold text-[10px]"
                            aria-label="Mark fee as confirmed by customer"
                          >
                            Confirm Fee <ChevronRight className="h-3 w-3 ml-1" />
                          </button>
                        )}
                        {order.delivery_fee_confirmed_by_customer && (
                          <span className="text-[10px] text-muted">Confirmed</span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Edit Panel (expanded row) */}
        {editedOrderId && (
          <tr className="bg-emerald/5">
            <td colSpan={9} className="px-5 py-4">
              <div className="rounded-lg border border-emerald/20 bg-emerald/10 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Edit className="h-4 w-4 text-emerald" />
                  <h3 className="font-bold text-emeralddeep text-sm">Edit Delivery Details</h3>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-muted mb-1">Rider Quotation (KSh)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={drafts[editedOrderId]?.rider_quotation ?? ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [editedOrderId]: { ...prev[editedOrderId], rider_quotation: e.target.value } }))}
                      className="input w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-muted mb-1">Manual Override (KSh)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={drafts[editedOrderId]?.override ?? ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [editedOrderId]: { ...prev[editedOrderId], override: e.target.value || null } }))}
                      placeholder="optional"
                      className="input w-full text-xs"
                    />
                    <p className="text-[9px] text-muted mt-1">Leave empty to use rider quotation + coordination fee.</p>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-muted mb-1">Delivery Status</label>
                    <select
                      value={drafts[editedOrderId]?.delivery_status ?? ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [editedOrderId]: { ...prev[editedOrderId], delivery_status: e.target.value || null } }))}
                      className="input w-full text-xs"
                    >
                      <option value="">Same as order status</option>
                      <option value="rider_assigned">Rider Assigned</option>
                      <option value="out_for_delivery">Out for Delivery</option>
                      <option value="dispatched">Dispatched</option>
                      <option value="delivered">Delivered</option>
                      <option value="failed">Failed Attempt</option>
                    </select>
                  </div>
                  <div className="col-span-4">
                    <label className="block text-[10px] font-bold text-muted mb-1">Delivery Notes</label>
                    <textarea
                      rows={2}
                      value={drafts[editedOrderId]?.delivery_notes ?? ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [editedOrderId]: { ...prev[editedOrderId], delivery_notes: e.target.value } }))}
                      placeholder="e.g. Call upon arrival, leave at reception…"
                      className="input w-full text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-emerald/20">
                  <button
                    type="button"
                    onClick={() => setEditedOrderId(null)}
                    className="btn btn-outline !h-9 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const order = orders.find((o) => o.id === editedOrderId)
                      if (order) handleOrderSave(order)
                    }}
                    disabled={saving.has(editedOrderId) || !hasChanges(orders.find((o) => o.id === editedOrderId)!)}
                    className="btn btn-emerald !h-9 text-xs font-bold shadow-xs disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" /> Save Changes
                  </button>
                </div>
              </div>
            </td>
          </tr>
        )}
      </div>

      <div className="mt-4 p-3 bg-primary/5 border border-primary/20 rounded-lg text-xs text-primary flex items-start gap-2">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-bold">Delivery fee confirmation workflow:</p>
          <p className="mt-1">1. Admin enters the rider quotation per order. 2. Coordination fee is added automatically (or manual override). 3. Customer confirms the final fee before dispatch. 4. Fee confirmation triggers email outbox for dispatch notification.</p>
        </div>
      </div>
    </AdminLayout>
  )
}