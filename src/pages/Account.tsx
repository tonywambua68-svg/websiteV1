import { FormEvent, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { getSupabase } from '@/lib/supabase'
import { formatKES, formatNairobi } from '@/lib/commerce'
import type { CatalogueProduct } from '@/lib/domain'
import {
  User, Package, Phone, LogOut, Shield, MapPin, Calendar, Clock, CheckCircle,
  Heart, Star, Bell, Lock, LayoutDashboard, Trash2, Plus, Eye, RotateCcw,
} from 'lucide-react'

const RECENT_KEY = 'oremitech_recently_viewed'
const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

type Tab = 'overview' | 'profile' | 'orders' | 'addresses' | 'wishlist' | 'recent' | 'reviews' | 'returns' | 'notifications' | 'security'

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

  const [orders, setOrders] = useState<any[]>([])
  const [customerId, setCustomerId] = useState<string | null>(null)
  const [addresses, setAddresses] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [returns, setReturns] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [recent, setRecent] = useState<CatalogueProduct[]>([])

  const [profileForm, setProfileForm] = useState({ full_name: user?.full_name || '', phone: user?.phone || '' })
  const [profileMessage, setProfileMessage] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [addrForm, setAddrForm] = useState({ label: 'Home', recipient_name: '', phone: '', location: '', instructions: '' })
  const [addrBusy, setAddrBusy] = useState(false)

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
      const [ord, cust, rev, ret, notif] = await Promise.all([
        supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
        supabase.from('customers').select('id').eq('user_id', user.id).maybeSingle(),
        supabase.from('product_reviews').select('id, product_id, rating, body, status, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
        supabase.from('returns').select('id, order_id, reason, status, created_at').order('created_at', { ascending: false }),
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
      if (!notif.error && notif.data) setNotifications(notif.data)
      try {
        const ids: string[] = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
        setRecent(ids.map((id) => allProducts.find((p) => p.id === id || p.slug === id)).filter((p): p is CatalogueProduct => Boolean(p)).slice(0, 8))
      } catch { /* ignore */ }
      setLoading(false)
    })()
  }, [isAuthenticated, user, navigate, allProducts])

  if (!user) return null

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault()
    const supabase = getSupabase()
    if (!supabase || !user.id) return setProfileMessage('Account service unavailable.')
    setSavingProfile(true); setProfileMessage('')
    const r = await supabase.from('profiles').update({ full_name: profileForm.full_name.trim(), phone: profileForm.phone.trim() || null }).eq('id', user.id)
    if (r.error) setProfileMessage(r.error.message)
    else {
      await supabase.from('customers').update({ full_name: profileForm.full_name.trim(), phone: profileForm.phone.trim() || null }).eq('user_id', user.id)
      await refreshProfile()
      setProfileMessage('Your contact details have been updated.')
    }
    setSavingProfile(false)
  }

  const addAddress = async (e: FormEvent) => {
    e.preventDefault()
    const supabase = getSupabase()
    if (!supabase || !customerId) return
    setAddrBusy(true)
    const { error } = await supabase.from('customer_addresses').insert({
      customer_id: customerId,
      label: addrForm.label.trim() || 'Delivery',
      recipient_name: addrForm.recipient_name.trim(),
      phone: addrForm.phone.trim(),
      location: addrForm.location.trim(),
      instructions: addrForm.instructions.trim() || null,
      is_default: addresses.length === 0,
    })
    setAddrBusy(false)
    if (error) { setProfileMessage(error.message); return }
    const { data } = await supabase.from('customer_addresses').select('*').eq('customer_id', customerId).order('is_default', { ascending: false })
    setAddresses(data || [])
    setAddrForm({ label: 'Home', recipient_name: '', phone: '', location: '', instructions: '' })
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

  const moveToCart = async (p: CatalogueProduct) => { await addItem(p, 1) }

  const clearRecent = () => { localStorage.removeItem(RECENT_KEY); setRecent([]) }

  const markRead = async (id: string) => {
    const supabase = getSupabase(); if (!supabase) return
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id)
    setNotifications((n) => n.map((x) => (x.id === id ? { ...x, read_at: new Date().toISOString() } : x)))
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

  const wishlistProducts = wishlistIds.map((id) => allProducts.find((p) => p.id === id || p.slug === id)).filter((p): p is CatalogueProduct => Boolean(p))
  const unread = notifications.filter((n) => !n.read_at).length
  const orderNumber = (o: any) => o.order_number || o.orderNumber || o.id

  const Empty = ({ text }: { text: string }) => (
    <div className="rounded-xl border border-line bg-card p-8 text-center text-sm text-muted">{text}</div>
  )

  return (
    <div className="wrap py-8">
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 font-display text-xl font-bold text-primary">
            {user.full_name?.charAt(0) || user.email?.charAt(0) || 'U'}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">{user.full_name || 'Customer Account'}</h1>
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
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg px-3.5 py-3 text-left text-sm font-bold transition-colors lg:w-full ${tab === t.id ? 'bg-blue-50 text-primary' : 'text-muted hover:bg-slate-100 hover:text-ink'}`}
              >
                <Icon className="h-5 w-5" />
                {t.label}
                {t.id === 'notifications' && unread > 0 && <span className="ml-auto rounded-full bg-error px-1.5 text-[10px] font-bold text-white">{unread}</span>}
              </button>
            )
          })}
        </nav>

        <div className="min-w-0">
          {profileMessage && <p className="mb-4 rounded-lg border border-line bg-blue-50 px-3 py-2 text-xs font-semibold text-primary">{profileMessage}</p>}

          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Orders', value: orders.length },
                  { label: 'Wishlist', value: wishlistProducts.length },
                  { label: 'Reviews', value: reviews.length },
                  { label: 'Unread', value: unread },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-line bg-card p-4 shadow-xs">
                    <p className="text-2xl font-extrabold text-ink">{s.value}</p>
                    <p className="text-[11px] font-semibold text-muted">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-line bg-card p-5 shadow-xs">
                <h2 className="font-display text-base font-bold text-ink">Recent orders</h2>
                {orders.length === 0 ? <p className="mt-2 text-xs text-muted">No orders yet.</p> : (
                  <div className="mt-3 space-y-2">
                    {orders.slice(0, 4).map((o) => (
                      <Link key={o.id} to={`/order-tracking?number=${encodeURIComponent(orderNumber(o))}`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs hover:border-primary">
                        <span className="font-mono font-bold text-ink">#{orderNumber(o)}</span>
                        <span className="text-muted">{formatNairobi(o.created_at)}</span>
                        <span className="font-bold text-primary">{formatKES(o.total)}</span>
                      </Link>
                    ))}
                  </div>
                )}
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
            loading ? <p className="text-xs text-muted">Loading…</p> : orders.length === 0 ? <Empty text="No orders recorded yet." /> : (
              <div className="space-y-4">
                {orders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-line bg-card p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                      <div><span className="font-mono text-xs font-bold text-ink">#{orderNumber(o)}</span><span className="ml-2 text-[11px] text-muted">{formatNairobi(o.created_at)}</span></div>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-primary">{String(o.status).replace(/_/g, ' ')}</span>
                    </div>
                    <div className="mt-3 space-y-1 text-xs">
                      {(o.order_items || []).map((it: any) => (
                        <div key={it.id} className="flex justify-between text-muted"><span>{it.product_name || 'Item'} × {it.quantity}</span><span className="font-semibold text-ink">{formatKES(it.line_total)}</span></div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="text-muted">Total: <span className="font-extrabold text-ink">{formatKES(o.total)}</span></span>
                      <Link to={`/order-tracking?number=${encodeURIComponent(orderNumber(o))}`} className="font-bold text-primary hover:underline">Track order →</Link>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'addresses' && (
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <div className="space-y-3">
                {addresses.length === 0 ? <Empty text="No saved addresses yet." /> : addresses.map((a) => (
                  <div key={a.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink">{a.label}{a.is_default && <span className="ml-2 rounded bg-success/10 px-1.5 text-[10px] font-bold text-success">Default</span>}</span>
                      <button type="button" onClick={() => removeAddress(a.id)} className="text-muted hover:text-error" aria-label="Delete address"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <p className="mt-1 font-semibold text-ink">{a.recipient_name} · {a.phone}</p>
                    <p className="text-muted">{a.location}</p>
                    {a.instructions && <p className="mt-1 text-muted">{a.instructions}</p>}
                    {!a.is_default && <button type="button" onClick={() => makeDefault(a.id)} className="mt-2 text-[11px] font-bold text-primary hover:underline">Set as default</button>}
                  </div>
                ))}
              </div>
              <form onSubmit={addAddress} className="h-fit rounded-xl border border-line bg-card p-5 shadow-xs">
                <h3 className="flex items-center gap-2 text-sm font-bold text-ink"><Plus className="h-4 w-4 text-primary" /> Add address</h3>
                <input className="input mt-3 w-full text-xs" placeholder="Label (Home/Office)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
                <input className="input mt-2 w-full text-xs" required placeholder="Recipient name" value={addrForm.recipient_name} onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })} />
                <input className="input mt-2 w-full text-xs" required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} />
                <input className="input mt-2 w-full text-xs" required placeholder="County, town, area, street" value={addrForm.location} onChange={(e) => setAddrForm({ ...addrForm, location: e.target.value })} />
                <textarea className="input mt-2 w-full text-xs" rows={2} placeholder="Instructions (optional)" value={addrForm.instructions} onChange={(e) => setAddrForm({ ...addrForm, instructions: e.target.value })} />
                <button className="btn btn-primary mt-3 !h-10 w-full text-xs font-bold" disabled={addrBusy}>{addrBusy ? 'Saving…' : 'Save address'}</button>
              </form>
            </div>
          )}

          {tab === 'wishlist' && (
            wishlistProducts.length === 0 ? <Empty text="Your wishlist is empty." /> : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {wishlistProducts.map((p) => (
                  <div key={p.id} className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
                    <Link to={`/product/${p.slug}`} className="block aspect-square bg-slate-50 p-2">
                      <img src={p.image_url || PLACEHOLDER} alt={p.name} loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
                    </Link>
                    <div className="p-2.5">
                      <Link to={`/product/${p.slug}`} className="line-clamp-2 text-xs font-semibold text-ink hover:text-primary">{p.name}</Link>
                      <p className="mt-1 text-sm font-extrabold text-ink">{formatKES(p.selling_price)}</p>
                      <div className="mt-2 flex gap-1.5">
                        <button type="button" onClick={() => moveToCart(p)} className="btn btn-primary !h-8 flex-1 text-[11px] font-bold">Add to cart</button>
                        <button type="button" onClick={() => toggleWishlist(p.id)} className="grid h-8 w-8 place-items-center rounded border border-line text-muted hover:text-error" aria-label="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'recent' && (
            recent.length === 0 ? <Empty text="No recently viewed products." /> : (
              <div>
                <div className="mb-3 flex justify-end"><button type="button" onClick={clearRecent} className="text-xs font-bold text-error hover:underline">Clear history</button></div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {recent.map((p) => (
                    <Link key={p.id} to={`/product/${p.slug}`} className="overflow-hidden rounded-xl border border-line bg-card shadow-xs hover:border-primary">
                      <div className="aspect-square bg-slate-50 p-2"><img src={p.image_url || PLACEHOLDER} alt={p.name} loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} /></div>
                      <div className="p-2.5"><p className="line-clamp-2 text-xs font-semibold text-ink">{p.name}</p><p className="mt-1 text-sm font-extrabold text-ink">{formatKES(p.selling_price)}</p></div>
                    </Link>
                  ))}
                </div>
              </div>
            )
          )}

          {tab === 'reviews' && (
            reviews.length === 0 ? <Empty text="You have not reviewed any products yet." /> : (
              <div className="space-y-3">
                {reviews.map((r) => {
                  const p = allProducts.find((x) => x.id === r.product_id)
                  return (
                    <div key={r.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-ink line-clamp-1">{p?.name || 'Product'}</span>
                        <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{r.status}</span>
                      </div>
                      <div className="mt-1 flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`h-3.5 w-3.5 ${s <= r.rating ? 'fill-amber text-amber' : 'text-slate-300'}`} />)}</div>
                      <p className="mt-1 text-ink/80">{r.body}</p>
                      <p className="mt-1 text-[10px] text-muted">{formatNairobi(r.created_at)}</p>
                    </div>
                  )
                })}
              </div>
            )
          )}

          {tab === 'returns' && (
            returns.length === 0 ? <Empty text="No return or refund requests. To request a return, contact support with your order number." /> : (
              <div className="space-y-3">
                {returns.map((r) => (
                  <div key={r.id} className="rounded-xl border border-line bg-card p-4 text-xs shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-ink">Order #{orderNumber(orders.find((o) => o.id === r.order_id) || {}) || r.order_id.slice(0, 8)}</span>
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">{r.status}</span>
                    </div>
                    <p className="mt-1 text-muted">{r.reason}</p>
                    <p className="mt-1 text-[10px] text-muted">{formatNairobi(r.created_at)}</p>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'notifications' && (
            notifications.length === 0 ? <Empty text="No notifications yet." /> : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <button key={n.id} type="button" onClick={() => markRead(n.id)} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-xs shadow-xs ${n.read_at ? 'border-line bg-card' : 'border-primary/30 bg-blue-50/50'}`}>
                    <Bell className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="font-bold text-ink">{n.title}</p>
                      {n.body && <p className="text-muted">{n.body}</p>}
                      <p className="mt-1 text-[10px] text-muted">{formatNairobi(n.created_at)}</p>
                    </div>
                    {n.href && <span className="ml-auto shrink-0 font-bold text-primary">Open →</span>}
                  </button>
                ))}
              </div>
            )
          )}

          {tab === 'security' && (
            <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
              <form onSubmit={changePassword} className="rounded-xl border border-line bg-card p-6 shadow-xs">
                <h2 className="flex items-center gap-2 text-base font-bold text-ink"><Lock className="h-4 w-4 text-primary" /> Change password</h2>
                <input type="password" className="input mt-4 w-full text-xs" placeholder="New password (min 6)" value={pw} onChange={(e) => setPw(e.target.value)} />
                <input type="password" className="input mt-2 w-full text-xs" placeholder="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                {pwMsg && <p className="mt-2 text-xs font-semibold text-primary">{pwMsg}</p>}
                <button className="btn btn-primary mt-3 !h-10 text-xs font-bold" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update password'}</button>
              </form>
              <div className="rounded-xl border border-line bg-card p-6 text-xs shadow-xs">
                <h2 className="text-base font-bold text-ink">Account</h2>
                <p className="mt-2 text-muted">Email: <span className="font-semibold text-ink">{user.email}</span></p>
                <p className="text-muted">Role: <span className="font-semibold text-ink uppercase">{user.role}</span></p>
                <p className="text-muted">Status: <span className="font-semibold text-success capitalize">{user.account_status}</span></p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}