import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import { orderStatusLabel } from '@/lib/orderStatus'
import { KENYA_COUNTIES } from '@/lib/kenyaCounties'
import type { CatalogueProduct } from '@/lib/domain'
import {
  User, Package, LogOut, Shield, MapPin, CheckCircle, Heart, Star, Bell, Lock,
  LayoutDashboard, Trash2, Plus, Eye, RotateCcw, Search, Pencil, X,
} from 'lucide-react'

const RECENT_KEY = 'oremitech_recently_viewed'
const PLACEHOLDER = '/images/products/laptop-placeholder.svg'
const PAGE_SIZE = 8

type Tab = 'overview' | 'profile' | 'orders' | 'addresses' | 'wishlist' | 'recent' | 'reviews' | 'returns' | 'notifications' | 'security'
type OrderFilter = 'all' | 'pending' | 'processing' | 'dispatched' | 'delivered' | 'cancelled'

const TABS: Array<{ id: Tab; label: string; icon: any }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Personal info', icon: User },
  { id: 'orders', label: 'My orders', icon: Package },
  { id: 'addresses', label: 'Saved addresses', icon: MapPin },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'recent', label: 'Recently viewed', icon: Eye },
  { id: 'reviews', label: 'My reviews', icon: Star },
  { id: 'returns', label: 'Returns & refunds', icon: RotateCcw },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Password & security', icon: Lock },
]

const ORDER_FILTERS: Array<{ id: OrderFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'processing', label: 'Processing' },
  { id: 'dispatched', label: 'Dispatched' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
]

const emptyAddr = { label: 'Home', recipient_name: '', phone: '', county: 'Nairobi', town: '', estate: '', street: '', house: '', instructions: '' }

export default function Account() {
  const { user, isAuthenticated, logout, refreshProfile } = useAuthStore()
  const settings = useSettingsStore((s) => s.settings)
  const allProducts = useProductStore((s) => s.allProducts)
  const addItem = useCartStore((s) => s.addItem)
  const wishlistIds = useWishlistStore((s) => s.ids)
  const toggleWishlist = useWishlistStore((s) => s.toggle)
  const navigate = useNavigate()

  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const [orders, setOrders] = useState<any[]>([])
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [addresses, setAddresses] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [returns, setReturns] = useState<any[]>([])
  const [refunds, setRefunds] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [recent, setRecent] = useState<CatalogueProduct[]>([])

  const [profileForm, setProfileForm] = useState({ full_name: user?.full_name || '', phone: user?.phone || '' })
  const [savingProfile, setSavingProfile] = useState(false)

  const [addrForm, setAddrForm] = useState(emptyAddr)
  const [editingAddr, setEditingAddr] = useState<string | null>(null)
  const [addrBusy, setAddrBusy] = useState(false)

  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all')
  const [orderSearch, setOrderSearch] = useState('')
  const [page, setPage] = useState(1)

  const [editReview, setEditReview] = useState<string | null>(null)
  const [editReviewBody, setEditReviewBody] = useState('')

  const [returnForm, setReturnForm] = useState({ order_id: '', product_id: '', reason: 'Damaged item', details: '' })
  const [returnBusy, setReturnBusy] = useState(false)

  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  useEffect(() => { setProfileForm({ full_name: user?.full_name || '', phone: user?.phone || '' }) }, [user?.full_name, user?.phone])

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return }
    const supabase = getSupabase()
    if (!supabase || !user?.id) return
    setLoading(true)
    ;(async () => {
      const [ord, cust, rev, ret, ref, notif] = await Promise.all([
        supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
        supabase.from('customers').select('id').eq('user_id', user.id).maybeSingle(),
        supabase.from('product_reviews').select('id, product_id, rating, body, status, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('returns').select('id, order_id, product_id, reason, status, created_at').order('created_at', { ascending: false }),
        supabase.from('refunds').select('id, order_id, amount, status, created_at').order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
      ])
      if (!ord.error && ord.data) setOrders(ord.data)
      const cid = cust?.data?.id ?? null
      setCustomerId(cid)
      if (cid) {
        const { data: addr } = await supabase.from('customer_addresses').select('*').eq('customer_id', cid).order('is_default', { ascending: false })
        if (addr) setAddresses(addr)
      }
      if (!rev.error && rev.data) setReviews(rev.data)
      if (!ret.error && ret.data) setReturns(ret.data)
      if (!ref.error && ref.data) setRefunds(ref.data)
      if (!notif.error && notif.data) setNotifications(notif.data)
      try {
        const ids: string[] = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
        setRecent(ids.map((id) => allProducts.find((p) => p.id === id || p.slug === id)).filter((p): p is CatalogueProduct => Boolean(p)).slice(0, 8))
      } catch { /* ignore */ }
      setLoading(false)
    })()
  }, [isAuthenticated, user, navigate, allProducts])

  if (!user) return null

  const orderNumber = (o: any) => o?.order_number || o?.orderNumber || o?.id || ''
  const productOf = (id: string) => allProducts.find((p) => p.id === id)
  const unread = notifications.filter((n) => !n.read_at).length
  const pendingCount = orders.filter((o) => ['pending', 'processing', 'ready_for_dispatch'].includes(o.status)).length
  const completedCount = orders.filter((o) => ['delivered', 'completed'].includes(o.status)).length
  const wishlistProducts = wishlistIds.map((id) => allProducts.find((p) => p.id === id || p.slug === id)).filter((p): p is CatalogueProduct => Boolean(p))

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault(); setMessage('')
    const supabase = getSupabase(); if (!supabase || !user.id) return
    setSavingProfile(true)
    const r = await supabase.from('profiles').update({ full_name: profileForm.full_name.trim(), phone: profileForm.phone.trim() || null }).eq('id', user.id)
    if (r.error) { setMessage(r.error.message); setSavingProfile(false); return }
    await supabase.from('customers').update({ full_name: profileForm.full_name.trim(), phone: profileForm.phone.trim() || null }).eq('user_id', user.id)
    await refreshProfile(); setSavingProfile(false); setMessage('Your contact details have been updated.')
  }

  const saveAddress = async (e: FormEvent) => {
    e.preventDefault(); setMessage('')
    const supabase = getSupabase(); if (!supabase || !customerId) return
    setAddrBusy(true)
    const location = `${addrForm.county}, ${addrForm.town.trim()}${addrForm.estate.trim() ? `, ${addrForm.estate.trim()}` : ''} - ${addrForm.street.trim() || ''} ${addrForm.house.trim() || ''}`.trim()
    const payload = {
      label: addrForm.label.trim() || 'Delivery',
      recipient_name: addrForm.recipient_name.trim(),
      phone: addrForm.phone.trim(),
      county: addrForm.county,
      town: addrForm.town.trim(),
      estate: addrForm.estate.trim() || null,
      street: addrForm.street.trim() || null,
      house: addrForm.house.trim() || null,
      location,
      instructions: addrForm.instructions.trim() || null,
    }
    const res = editingAddr
      ? await supabase.from('customer_addresses').update(payload).eq('id', editingAddr)
      : await supabase.from('customer_addresses').insert({ customer_id: customerId, ...payload, is_default: addresses.length === 0 })
    setAddrBusy(false)
    if (res.error) return setMessage(res.error.message)
    const { data } = await supabase.from('customer_addresses').select('*').eq('customer_id', customerId).order('is_default', { ascending: false })
    setAddresses(data || []); setEditingAddr(null); setAddrForm(emptyAddr); setMessage('Address saved.')
  }

  const removeAddress = async (id: string) => {
    const supabase = getSupabase(); if (!supabase) return
    await supabase.from('customer_addresses').delete().eq('id', id)
    setAddresses((a) => a.filter((x) => x.id !== id))
  }

  const makeDefault = async (id: string) => {
    const supabase = getSupabase(); if (!supabase || !customerId) return
    await supabase.from('customer_addresses').update({ is_default: false }).eq('customer_id', customerId)
    await supabase.from('customer_addresses').update({ is_default: true }).eq('id', id)
    const { data } = await supabase.from('customer_addresses').select('*').eq('customer_id', customerId).order('is_default', { ascending: false })
    setAddresses(data || [])
  }

  const clearRecent = () => { localStorage.removeItem(RECENT_KEY); setRecent([]) }

  const markRead = async (id: string) => {
    const supabase = getSupabase(); if (!supabase) return
    const now = new Date().toISOString()
    await supabase.from('notifications').update({ read_at: now }).eq('id', id)
    setNotifications((n) => n.map((x) => (x.id === id ? { ...x, read_at: now } : x)))
  }
  const markAllRead = async () => {
    const supabase = getSupabase(); if (!supabase || !user) return
    const now = new Date().toISOString()
    await supabase.from('notifications').update({ read_at: now }).eq('user_id', user.id).is('read_at', null)
    setNotifications((n) => n.map((x) => ({ ...x, read_at: x.read_at || now })))
  }

  const saveReview = async (id: string) => {
    const supabase = getSupabase(); if (!supabase) return
    const { error } = await supabase.from('product_reviews').update({ body: editReviewBody.trim() }).eq('id', id)
    if (error) return setMessage(error.message)
    setReviews((r) => r.map((x) => (x.id === id ? { ...x, body: editReviewBody.trim() } : x)))
    setEditReview(null); setMessage('Review updated and pending re-approval.')
  }
  const deleteReview = async (id: string) => {
    const supabase = getSupabase(); if (!supabase) return
    await supabase.from('product_reviews').delete().eq('id', id)
    setReviews((r) => r.filter((x) => x.id !== id))
  }

  const submitReturn = async (e: FormEvent) => {
    e.preventDefault(); setMessage('')
    const supabase = getSupabase(); if (!supabase || !user) return
    if (!returnForm.order_id) return setMessage('Select an order.')
    setReturnBusy(true)
    const reason = returnForm.details.trim() ? `${returnForm.reason} — ${returnForm.details.trim()}` : returnForm.reason
    const { error } = await supabase.from('returns').insert({ order_id: returnForm.order_id, product_id: returnForm.product_id || null, reason, created_by: user.id })
    setReturnBusy(false)
    if (error) return setMessage(error.message)
    const { data } = await supabase.from('returns').select('id, order_id, product_id, reason, status, created_at').order('created_at', { ascending: false })
    setReturns(data || []); setReturnForm({ order_id: '', product_id: '', reason: 'Damaged item', details: '' }); setMessage('Return request submitted. Our team will review it.')
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault(); setPwMsg('')
    if (pw.length < 6) return setPwMsg('Password must be at least 6 characters.')
    if (pw !== pw2) return setPwMsg('Passwords do not match.')
    const supabase = getSupabase(); if (!supabase) return
    setPwBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setPwBusy(false)
    if (error) return setPwMsg(error.message)
    setPw(''); setPw2(''); setPwMsg('Password updated successfully.')
  }

  const filteredOrders = orders.filter((o) => {
    const okFilter = orderFilter === 'all' || (orderFilter === 'processing' ? ['processing', 'preparing', 'ready_for_dispatch'].includes(o.status) : o.status === orderFilter)
    const okSearch = !orderSearch.trim() || String(orderNumber(o)).toLowerCase().includes(orderSearch.trim().toLowerCase())
    return okFilter && okSearch
  })
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE))
  const pageOrders = filteredOrders.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const Empty = ({ text }: { text: string }) => <div className="rounded-xl border border-line bg-card p-8 text-center text-sm text-muted">{text}</div>

  return (
    <div className="wrap py-8">
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 font-display text-xl font-bold text-primary">{user.full_name?.charAt(0) || user.email?.charAt(0) || 'U'}</div>
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">Welcome, {user.full_name?.split(' ')[0] || 'Customer'}</h1>
            <p className="text-xs text-muted">{user.email} · <span className="font-bold uppercase text-primary">{user.role}</span></p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {(user.role === 'owner' || user.role === 'manager') && <Link to="/admin" className="btn btn-primary !h-10 text-xs font-bold"><Shield className="h-4 w-4" /> Admin Portal</Link>}
          {['product_researcher', 'inventory_assistant', 'sales_assistant'].includes(user.role) && <Link to="/employee" className="btn btn-primary !h-10 text-xs font-bold"><Shield className="h-4 w-4" /> Employee Portal</Link>}
          <button type="button" onClick={() => logout().then(() => navigate('/'))} className="btn btn-dark !h-10 text-xs font-bold"><LogOut className="h-4 w-4" /> Log out</button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[220px_1fr] lg:items-start">
        <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:sticky lg:top-20 lg:flex-col">
          {TABS.map((t) => {
            const Icon = t.icon
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-3.5 py-3 text-left text-sm font-bold transition-colors lg:w-full ${tab === t.id ? 'bg-blue-50 text-primary' : 'text-muted hover:bg-slate-100 hover:text-ink'}`}>
                <Icon className="h-5 w-5" />{t.label}
                {t.id === 'notifications' && unread > 0 && <span className="ml-auto rounded-full bg-error px-1.5 text-[10px] font-bold text-white">{unread}</span>}
              </button>
            )
          })}
        </nav>

        <div className="min-w-0">
          {message && <p className="mb-4 rounded-lg border border-line bg-blue-50 px-3 py-2 text-xs font-semibold text-primary">{message}</p>}

          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Total orders', value: orders.length },
                  { label: 'Pending', value: pendingCount },
                  { label: 'Completed', value: completedCount },
                  { label: 'Wishlist', value: wishlistProducts.length },
                ].map((s) => <div key={s.label} className="rounded-xl border border-line bg-card p-4 shadow-xs"><p className="text-2xl font-extrabold text-ink">{s.value}</p><p className="text-[11px] font-semibold text-muted">{s.label}</p></div>)}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setTab('orders')} className="link-pill">View orders</button>
                <Link to="/order-tracking" className="link-pill">Track an order</Link>
                <button type="button" onClick={() => setTab('addresses')} className="link-pill">Manage addresses</button>
                <button type="button" onClick={() => setTab('wishlist')} className="link-pill">Open wishlist</button>
                <button type="button" onClick={() => setTab('profile')} className="link-pill">Edit profile</button>
              </div>
              <div className="rounded-xl border border-line bg-card p-5 shadow-xs">
                <h2 className="font-display text-base font-bold text-ink">Recent orders</h2>
                {orders.length === 0 ? <p className="mt-2 text-xs text-muted">You haven’t placed an order yet.</p> : <div className="mt-3 space-y-2">{orders.slice(0, 4).map((o) => <Link key={o.id} to={`/order-tracking?number=${encodeURIComponent(orderNumber(o))}&id=${o.id}`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs hover:border-primary"><span className="font-mono font-bold text-ink">#{orderNumber(o)}</span><span className="text-muted">{formatNairobi(o.created_at)}</span><span className="font-bold text-primary">{formatKES(o.total)}</span></Link>)}</div>}
              </div>
              <div className="rounded-xl border border-line bg-card p-5 shadow-xs">
                <h2 className="font-display text-base font-bold text-ink">Recent notifications</h2>
                {notifications.length === 0 ? <p className="mt-2 text-xs text-muted">You’re all caught up!</p> : <div className="mt-3 space-y-2">{notifications.slice(0, 4).map((n) => <button key={n.id} type="button" onClick={() => markRead(n.id)} className="flex w-full items-center justify-between rounded-lg border border-line px-3 py-2 text-left text-xs hover:border-primary"><span className="line-clamp-1 text-ink">{n.title}</span>{!n.read_at && <span className="ml-2 h-2 w-2 shrink-0 rounded-full bg-error" />}</button>)}</div>}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={saveProfile} className="max-w-lg rounded-xl border border-line bg-card p-6 shadow-xs">
              <h2 className="font-display text-base font-bold text-ink">Personal information</h2>
              <label className="mt-4 block text-xs font-bold text-muted">Full name</label>
              <input className="input mt-1 w-full text-xs" required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} />
              <label className="mt-3 block text-xs font-bold text-muted">Email (read-only)</label>
              <input className="input mt-1 w-full text-xs opacity-60" value={user.email || ''} readOnly />
              <label className="mt-3 block text-xs font-bold text-muted">Phone</label>
              <input className="input mt-1 w-full text-xs" type="tel" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="07… or +254…" />
              <button className="btn btn-primary mt-4 !h-10 text-xs font-bold" type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save details'}</button>
            </form>
          )}

          {tab === 'orders' && (
            <div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input className="input w-full pl-9 text-xs" placeholder="Search order number" value={orderSearch} onChange={(e) => { setOrderSearch(e.target.value); setPage(1) }} />
                </div>
              </div>
              <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar">
                {ORDER_FILTERS.map((f) => <button key={f.id} type="button" onClick={() => { setOrderFilter(f.id); setPage(1) }} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${orderFilter === f.id ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>{f.label}</button>)}
              </div>
              {loading ? <p className="mt-4 text-xs text-muted">Loading…</p> : pageOrders.length === 0 ? <div className="mt-4"><Empty text="No orders match this view." /></div> : (
                <div className="mt-4 space-y-4">
                  {pageOrders.map((o) => (
                    <div key={o.id} className="rounded-xl border border-line bg-card p-5 shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                        <div><span className="font-mono text-xs font-bold text-ink">#{orderNumber(o)}</span><span className="ml-2 text-[11px] text-muted">{formatNairobi(o.created_at)}</span></div>
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold text-primary">{orderStatusLabel(o.status)}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {(o.order_items || []).slice(0, 4).map((it: any) => { const p = productOf(it.product_id); return <img key={it.id} src={p?.image_url || PLACEHOLDER} alt="" loading="lazy" className="h-12 w-12 rounded border border-line object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} /> })}
                      </div>
                      <div className="mt-3 space-y-1 text-xs">{(o.order_items || []).map((it: any) => <div key={it.id} className="flex justify-between text-muted"><span>{productOf(it.product_id)?.name || it.product_name || 'Item'} × {it.quantity}</span><span className="font-semibold text-ink">{formatKES(it.line_total)}</span></div>)}</div>
                      <div className="mt-3 flex items-center justify-between text-xs"><span className="text-muted">Total: <span className="font-extrabold text-ink">{formatKES(o.total)}</span></span><Link to={`/order-tracking?number=${encodeURIComponent(orderNumber(o))}&id=${o.id}`} className="font-bold text-primary hover:underline">Details & tracking →</Link></div>
                    </div>
                  ))}
                </div>
              )}
              {pageCount > 1 && <div className="mt-4 flex items-center justify-center gap-2 text-xs"><button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="link-pill disabled:opacity-40">Prev</button><span className="text-muted">{page} / {pageCount}</span><button type="button" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)} className="link-pill disabled:opacity-40">Next</button></div>}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <div className="space-y-3">
                {addresses.length === 0 ? <Empty text="No saved addresses yet." /> : addresses.map((a) => (
                  <div key={a.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs">
                    <div className="flex items-center justify-between"><span className="font-bold text-ink">{a.label}{a.is_default && <span className="ml-2 rounded bg-success/10 px-1.5 text-[10px] font-bold text-success">Default</span>}</span><div className="flex gap-2"><button type="button" onClick={() => { setEditingAddr(a.id); setAddrForm({ label: a.label || 'Home', recipient_name: a.recipient_name || '', phone: a.phone || '', county: a.county || 'Nairobi', town: a.town || '', estate: a.estate || '', street: a.street || '', house: a.house || '', instructions: a.instructions || '' }) }} className="text-primary" aria-label="Edit"><Pencil className="h-4 w-4" /></button><button type="button" onClick={() => removeAddress(a.id)} className="text-muted hover:text-error" aria-label="Delete"><Trash2 className="h-4 w-4" /></button></div></div>
                    <p className="mt-1 font-semibold text-ink">{a.recipient_name} · {a.phone}</p>
                    <p className="text-muted">{[a.county, a.town, a.estate, a.street, a.house].filter(Boolean).join(', ')}</p>
                    {a.instructions && <p className="mt-1 text-muted">{a.instructions}</p>}
                    {!a.is_default && <button type="button" onClick={() => makeDefault(a.id)} className="mt-2 text-[11px] font-bold text-primary hover:underline">Set as default</button>}
                  </div>
                ))}
              </div>
              <form onSubmit={saveAddress} className="h-fit rounded-xl border border-line bg-card p-5 shadow-xs">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink">{editingAddr ? <Pencil className="h-4 w-4 text-primary" /> : <Plus className="h-4 w-4 text-primary" />}{editingAddr ? 'Edit address' : 'Add address'}</h3>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <input className="input text-xs" placeholder="Label" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
                  <input className="input text-xs" required placeholder="Recipient" value={addrForm.recipient_name} onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })} />
                  <input className="input text-xs" required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} />
                  <select className="input text-xs" value={addrForm.county} onChange={(e) => setAddrForm({ ...addrForm, county: e.target.value })}>{KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
                  <input className="input text-xs" placeholder="Town" value={addrForm.town} onChange={(e) => setAddrForm({ ...addrForm, town: e.target.value })} />
                  <input className="input text-xs" placeholder="Estate / area" value={addrForm.estate} onChange={(e) => setAddrForm({ ...addrForm, estate: e.target.value })} />
                  <input className="input text-xs" placeholder="Street / building" value={addrForm.street} onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })} />
                  <input className="input text-xs" placeholder="House / apt no." value={addrForm.house} onChange={(e) => setAddrForm({ ...addrForm, house: e.target.value })} />
                </div>
                <textarea className="input mt-2 w-full text-xs" rows={2} placeholder="Delivery instructions" value={addrForm.instructions} onChange={(e) => setAddrForm({ ...addrForm, instructions: e.target.value })} />
                <div className="mt-3 flex gap-2">
                  <button className="btn btn-primary !h-10 flex-1 text-xs font-bold" disabled={addrBusy}>{addrBusy ? 'Saving…' : editingAddr ? 'Update address' : 'Save address'}</button>
                  {editingAddr && <button type="button" onClick={() => { setEditingAddr(null); setAddrForm(emptyAddr) }} className="btn btn-outline !h-10 text-xs font-bold">Cancel</button>}
                </div>
              </form>
            </div>
          )}

          {tab === 'wishlist' && (wishlistProducts.length === 0 ? <Empty text="Your wishlist is empty. Discover laptops and electronics you love." /> : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{wishlistProducts.map((p) => {
              const avail = (p.owned_available || 0) + (p.supplier_available || 0) > 0
              return <div key={p.id} className="overflow-hidden rounded-xl border border-line bg-card shadow-xs"><Link to={`/product/${p.slug}`} className="block aspect-square bg-slate-50 p-2"><img src={p.image_url || PLACEHOLDER} alt={p.name} loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} /></Link><div className="p-2.5"><Link to={`/product/${p.slug}`} className="line-clamp-2 text-xs font-semibold text-ink hover:text-primary">{p.name}</Link><p className="mt-1 text-sm font-extrabold text-ink">{formatKES(p.selling_price)}</p><p className={`text-[10px] font-bold ${avail ? 'text-success' : 'text-error'}`}>{avail ? 'In stock' : 'Out of stock'}</p><div className="mt-2 flex gap-1.5"><button type="button" disabled={!avail} onClick={async () => { await addItem(p, 1); }} className="btn btn-primary !h-8 flex-1 text-[11px] font-bold disabled:opacity-50">Add to cart</button><button type="button" onClick={() => toggleWishlist(p.id)} className="grid h-8 w-8 place-items-center rounded border border-line text-muted hover:text-error" aria-label="Remove"><Trash2 className="h-3.5 w-3.5" /></button></div></div></div>
            })}</div>
          ))}

          {tab === 'recent' && (recent.length === 0 ? <Empty text="No recently viewed products." /> : (
            <div><div className="mb-3 flex justify-end"><button type="button" onClick={clearRecent} className="text-xs font-bold text-error hover:underline">Clear history</button></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{recent.map((p) => <Link key={p.id} to={`/product/${p.slug}`} className="overflow-hidden rounded-xl border border-line bg-card shadow-xs hover:border-primary"><div className="aspect-square bg-slate-50 p-2"><img src={p.image_url || PLACEHOLDER} alt={p.name} loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} /></div><div className="p-2.5"><p className="line-clamp-2 text-xs font-semibold text-ink">{p.name}</p><p className="mt-1 text-sm font-extrabold text-ink">{formatKES(p.selling_price)}</p></div></Link>)}</div></div>
          ))}

          {tab === 'reviews' && (reviews.length === 0 ? <Empty text="You have not reviewed any products yet." /> : (
            <div className="space-y-3">{reviews.map((r) => { const p = productOf(r.product_id); return <div key={r.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs"><div className="flex items-center justify-between"><span className="line-clamp-1 font-bold text-ink">{p?.name || 'Product'}</span><span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{r.status}</span></div><div className="mt-1 flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`h-3.5 w-3.5 ${s <= r.rating ? 'fill-amber text-amber' : 'text-slate-300'}`} />)}</div>{editReview === r.id ? <div className="mt-2"><textarea className="input w-full text-xs" rows={3} value={editReviewBody} onChange={(e) => setEditReviewBody(e.target.value)} /><div className="mt-2 flex gap-2"><button type="button" onClick={() => saveReview(r.id)} className="link-pill">Save</button><button type="button" onClick={() => setEditReview(null)} className="link-pill">Cancel</button></div></div> : <p className="mt-1 text-ink/80">{r.body}</p>}<p className="mt-1 text-[10px] text-muted">{formatNairobi(r.created_at)}</p>{editReview !== r.id && <div className="mt-2 flex gap-3"><button type="button" onClick={() => { setEditReview(r.id); setEditReviewBody(r.body) }} className="text-[11px] font-bold text-primary hover:underline">Edit</button><button type="button" onClick={() => deleteReview(r.id)} className="text-[11px] font-bold text-error hover:underline">Delete</button></div>}</div> })}</div>
          ))}

          {tab === 'returns' && (
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <div className="space-y-3">
                <h2 className="font-display text-base font-bold text-ink">My return requests</h2>
                {returns.length === 0 ? <Empty text="No return requests." /> : returns.map((r) => <div key={r.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs"><div className="flex items-center justify-between"><span className="font-mono font-bold text-ink">Order #{orderNumber(orders.find((o) => o.id === r.order_id) || {}) || r.order_id.slice(0, 8)}</span><span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{r.status}</span></div><p className="mt-1 text-muted">{r.reason}</p><p className="mt-1 text-[10px] text-muted">{formatNairobi(r.created_at)}</p></div>)}
                {refunds.length > 0 && <><h2 className="pt-2 font-display text-base font-bold text-ink">Refunds</h2>{refunds.map((r) => <div key={r.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs"><div className="flex justify-between"><span className="font-bold text-ink">{formatKES(r.amount)}</span><span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{r.status}</span></div><p className="mt-1 text-[10px] text-muted">{formatNairobi(r.created_at)}</p></div>)}</>}
              </div>
              <form onSubmit={submitReturn} className="h-fit rounded-xl border border-line bg-card p-5 shadow-xs">
                <h3 className="text-sm font-bold text-ink">Request a return</h3>
                <select className="input mt-3 w-full text-xs" required value={returnForm.order_id} onChange={(e) => { setReturnForm({ ...returnForm, order_id: e.target.value, product_id: '' }); }}><option value="">Select an order</option>{orders.map((o) => <option key={o.id} value={o.id}>#{orderNumber(o)} — {formatNairobi(o.created_at)}</option>)}</select>
                <select className="input mt-2 w-full text-xs" value={returnForm.product_id} onChange={(e) => setReturnForm({ ...returnForm, product_id: e.target.value })}><option value="">Product (optional)</option>{(orders.find((o) => o.id === returnForm.order_id)?.order_items || []).map((it: any) => <option key={it.id} value={it.product_id}>{productOf(it.product_id)?.name || it.product_name}</option>)}</select>
                <select className="input mt-2 w-full text-xs" value={returnForm.reason} onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}>{['Damaged item', 'Wrong item', 'Not as described', 'Changed mind', 'Other'].map((r) => <option key={r}>{r}</option>)}</select>
                <textarea className="input mt-2 w-full text-xs" rows={3} placeholder="Explain the issue" value={returnForm.details} onChange={(e) => setReturnForm({ ...returnForm, details: e.target.value })} />
                <button className="btn btn-primary mt-3 !h-10 w-full text-xs font-bold" disabled={returnBusy}>{returnBusy ? 'Submitting…' : 'Submit request'}</button>
                <p className="mt-2 text-[10px] text-muted">Returns are reviewed by our team. No refund is issued automatically.</p>
              </form>
            </div>
          )}

          {tab === 'notifications' && (
            notifications.length === 0 ? <Empty text="You’re all caught up!" /> : (
              <div className="space-y-2">
                <div className="mb-2 flex justify-end"><button type="button" onClick={markAllRead} className="link-pill">Mark all as read</button></div>
                {notifications.map((n) => <button key={n.id} type="button" onClick={() => markRead(n.id)} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-xs shadow-xs ${n.read_at ? 'border-line bg-card' : 'border-primary/30 bg-blue-50/50'}`}><Bell className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><div className="min-w-0"><p className="font-bold text-ink">{n.title}</p>{n.body && <p className="text-muted">{n.body}</p>}<p className="mt-1 text-[10px] text-muted">{formatNairobi(n.created_at)}</p></div>{n.href && <span className="ml-auto shrink-0 font-bold text-primary">Open →</span>}</button>)}
              </div>
            )
          )}

          {tab === 'security' && (
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <form onSubmit={changePassword} className="rounded-xl border border-line bg-card p-6 shadow-xs"><h2 className="flex items-center gap-2 text-base font-bold text-ink"><Lock className="h-4 w-4 text-primary" /> Change password</h2><input type="password" className="input mt-4 w-full text-xs" placeholder="New password (min 6)" value={pw} onChange={(e) => setPw(e.target.value)} /><input type="password" className="input mt-2 w-full text-xs" placeholder="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} />{pwMsg && <p className="mt-2 text-xs font-semibold text-primary">{pwMsg}</p>}<button className="btn btn-primary mt-3 !h-10 text-xs font-bold" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update password'}</button></form>
              <div className="rounded-xl border border-line bg-card p-6 text-xs shadow-xs"><h2 className="text-base font-bold text-ink">Account</h2><p className="mt-2 text-muted">Email: <span className="font-semibold text-ink">{user.email}</span></p><p className="text-muted">Role: <span className="font-semibold uppercase text-ink">{user.role}</span></p><p className="text-muted">Status: <span className="font-semibold capitalize text-success">{user.account_status}</span></p><div className="mt-4 flex flex-wrap gap-2"><Link to="/order-tracking" className="link-pill">Track order</Link><Link to="/wishlist" className="link-pill">Wishlist</Link></div><p className="mt-4 text-[10px] text-muted">Support: {settings.whatsapp_e164 || 'contact us'}</p></div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}