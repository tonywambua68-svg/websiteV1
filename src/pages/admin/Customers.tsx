import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, Users, ShoppingBag, MessageSquare, Mail, Phone, Calendar } from 'lucide-react'
import AdminLayout from '@/pages/admin/AdminLayout'
import { getSupabase } from '@/lib/supabase'
import { formatKES } from '@/lib/commerce'

interface CustomerRow {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  created_at: string
}
interface OrderRow {
  id: string
  order_number: string
  customer_id: string | null
  guest_email: string | null
  guest_phone: string | null
  status: string
  total: number
  created_at: string
}
interface InquiryRow {
  id: string
  name: string
  email: string | null
  phone: string | null
  message: string
  status: string
  created_at: string
}

const norm = (v: string | null | undefined) => (v || '').trim().toLowerCase()
const digits = (v: string | null | undefined) => (v || '').replace(/\D/g, '')

export default function AdminCustomers() {
  const [customers, setCustomers] = useState<CustomerRow[]>([])
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [inquiries, setInquiries] = useState<InquiryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) { setLoading(false); return }
    Promise.all([
      supabase.from('customers').select('id, full_name, email, phone, created_at').order('created_at', { ascending: false }),
      supabase.from('orders').select('id, order_number, customer_id, guest_email, guest_phone, status, total, created_at').order('created_at', { ascending: false }),
      supabase.from('customer_inquiries').select('id, name, email, phone, message, status, created_at').order('created_at', { ascending: false }),
    ]).then(([c, o, i]) => {
      setCustomers((c.data || []) as CustomerRow[])
      setOrders((o.data || []) as OrderRow[])
      setInquiries((i.data || []) as InquiryRow[])
      setLoading(false)
    })
  }, [])

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return customers
      .map((cust) => {
        const custOrders = orders.filter((o) =>
          (o.customer_id && o.customer_id === cust.id) ||
          (cust.email && norm(o.guest_email) === norm(cust.email)) ||
          (cust.phone && digits(o.guest_phone) === digits(cust.phone)),
        )
        const custInq = inquiries.filter((i) =>
          (cust.email && norm(i.email) === norm(cust.email)) ||
          (cust.phone && digits(i.phone) === digits(cust.phone)),
        )
        const totalSpent = custOrders.reduce((s, o) => s + Number(o.total || 0), 0)
        return { cust, orders: custOrders, inquiries: custInq, totalSpent }
      })
      .filter((r) => !q || norm(r.cust.full_name).includes(q) || norm(r.cust.email).includes(q) || norm(r.cust.phone).includes(q))
  }, [customers, orders, inquiries, search])

  const active = rows.find((r) => r.cust.id === activeId) || null

  return (
    <AdminLayout title="Customers" subtitle="Registered customers, order history, enquiries and support activity">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email or phone"
            className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary sm:w-80"
          />
        </div>
        <span className="text-xs font-bold text-muted">{rows.length} customer(s)</span>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading customers…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-line bg-card p-6 text-sm text-muted">No customers found.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full text-left text-xs">
              <thead className="bg-mist text-[10px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Contact</th>
                  <th className="px-3 py-2.5 text-center">Orders</th>
                  <th className="px-3 py-2.5 text-center">Enquiries</th>
                  <th className="px-3 py-2.5 text-right">Total spent</th>
                  <th className="px-3 py-2.5">Registered</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.cust.id}
                    onClick={() => navigate(`/admin/customers/${r.cust.id}`)}
                    className={`cursor-pointer border-t border-line hover:bg-blue-50/50 ${activeId === r.cust.id ? 'bg-blue-50/60' : ''}`}
                  >
                    <td className="px-4 py-2.5 font-bold text-ink">{r.cust.full_name}</td>
                    <td className="px-3 py-2.5 text-muted">
                      <span className="block">{r.cust.email || '—'}</span>
                      <span className="block text-[10px]">{r.cust.phone || ''}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold">{r.orders.length}</td>
                    <td className="px-3 py-2.5 text-center font-bold">{r.inquiries.length}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-ink">{formatKES(r.totalSpent)}</td>
                    <td className="px-3 py-2.5 text-muted">{new Date(r.cust.created_at).toLocaleDateString('en-KE')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <aside className="rounded-xl border border-line bg-card p-4">
            {!active ? (
              <p className="text-sm text-muted">Select a customer to view order history, enquiries and support activity.</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">{active.cust.full_name}</h2>
                  <div className="mt-1 space-y-0.5 text-xs text-muted">
                    <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{active.cust.email || 'No email'}</p>
                    <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{active.cust.phone || 'No phone'}</p>
                    <p className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />Registered {new Date(active.cust.created_at).toLocaleDateString('en-KE')}</p>
                  </div>
                </div>

                <div>
                  <h3 className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-muted"><ShoppingBag className="h-3.5 w-3.5" />Order history ({active.orders.length})</h3>
                  {active.orders.length === 0 ? (
                    <p className="mt-1 text-xs text-muted">No orders.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {active.orders.map((o) => (
                        <li key={o.id} className="rounded border border-line px-2.5 py-1.5 text-xs">
                          <div className="flex justify-between font-bold text-ink"><span>{o.order_number}</span><span>{formatKES(o.total)}</span></div>
                          <div className="text-[10px] text-muted">{o.status} · {new Date(o.created_at).toLocaleDateString('en-KE')}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-muted"><MessageSquare className="h-3.5 w-3.5" />Enquiries & support ({active.inquiries.length})</h3>
                  {active.inquiries.length === 0 ? (
                    <p className="mt-1 text-xs text-muted">No enquiries.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {active.inquiries.map((i) => (
                        <li key={i.id} className="rounded border border-line px-2.5 py-1.5 text-xs">
                          <div className="flex justify-between font-bold text-ink"><span className="truncate">{i.message.slice(0, 60)}</span><span className="ml-2 shrink-0 rounded bg-mist px-1.5 text-[10px] uppercase text-muted">{i.status}</span></div>
                          <div className="text-[10px] text-muted">{new Date(i.created_at).toLocaleDateString('en-KE')}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <Link to="/admin/support" className="btn btn-outline !h-9 w-full text-xs font-bold">Open Customer Support</Link>
              </div>
            )}
          </aside>
        </div>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted"><Users className="h-3.5 w-3.5" />Only authorised administrators can view this private customer data.</p>
    </AdminLayout>
  )
}