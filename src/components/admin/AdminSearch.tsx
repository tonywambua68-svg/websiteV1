import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ShoppingCart, Package, Users, X } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'

type Result = {
  id: string
  label: string
  sub: string
  to: string
  kind: 'order' | 'product' | 'customer'
}

const KIND_ICON = { order: ShoppingCart, product: Package, customer: Users }

export default function AdminSearch() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const boxRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (open && boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) { setResults([]); setLoading(false); return }
    let active = true
    setLoading(true)
    let supabase: ReturnType<typeof getSupabase>
    try { supabase = getSupabase() } catch { setLoading(false); return }
    const run = async () => {
      try {
        const [orders, products, customers] = await Promise.all([
          supabase.from('orders').select('id, order_number, guest_name, total').or(`order_number.ilike.%${term}%,guest_name.ilike.%${term}%,guest_phone.ilike.%${term}%`).limit(5),
          supabase.from('products').select('id, name, slug').ilike('name', `%${term}%`).limit(5),
          supabase.from('profiles').select('id, full_name, email').ilike('full_name', `%${term}%`).limit(5),
        ])
        if (!active) return
        const out: Result[] = []
        for (const o of orders.data ?? []) out.push({ id: o.id, label: `#${o.order_number}`, sub: `${o.guest_name} · KSh ${Number(o.total || 0).toLocaleString()}`, to: '/admin/orders', kind: 'order' })
        for (const p of products.data ?? []) out.push({ id: p.id, label: p.name, sub: 'Product', to: '/admin/products', kind: 'product' })
        for (const c of customers.data ?? []) out.push({ id: c.id, label: c.full_name || c.email, sub: c.email, to: '/admin/customers', kind: 'customer' })
        setResults(out)
      } catch {
        if (active) setResults([])
      } finally {
        if (active) setLoading(false)
      }
    }
    void run()
    return () => { active = false }
  }, [q])

  const go = (r: Result) => { setOpen(false); setQ(''); navigate(r.to) }

  return (
    <div ref={boxRef} className="relative w-full max-w-md">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          placeholder="Search orders, products, customers..."
          className="h-10 w-full rounded-lg border border-line bg-mist pl-9 pr-9 text-xs font-semibold text-ink outline-none focus:border-primary focus:bg-white"
          aria-label="Global search"
        />
        {q && (
          <button type="button" onClick={() => { setQ(''); setResults([]) }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-ink" aria-label="Clear search">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border border-line bg-white py-1 shadow-xl">
          {loading ? (
            <p className="px-3 py-3 text-xs text-slate-400">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-400">No results for “{q.trim()}”.</p>
          ) : (
            results.map((r) => {
              const Icon = KIND_ICON[r.kind]
              return (
                <button key={`${r.kind}-${r.id}`} type="button" onClick={() => go(r)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-mist">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Icon className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-bold text-ink">{r.label}</span>
                    <span className="block truncate text-[10px] text-muted">{r.sub}</span>
                  </span>
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}