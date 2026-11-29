import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSupabase } from '@/lib/supabase'
import { ChevronDown, HelpCircle, Search } from 'lucide-react'

interface Faq { id: string; category: string; question: string; answer: string }
const CATEGORY_LABEL: Record<string, string> = {
  ordering: 'Ordering', products: 'Products', payments: 'Payments', delivery: 'Delivery',
  returns: 'Returns and refunds', warranty: 'Warranty', account: 'Customer accounts',
  business: 'Business and bulk orders', general: 'General enquiries',
}

export default function FAQ() {
  const [faqs, setFaqs] = useState<Faq[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) { setLoading(false); return }
    supabase.from('faqs').select('id, category, question, answer').eq('is_active', true).order('sort_order')
      .then(({ data }) => { setFaqs((data || []) as Faq[]); setLoading(false) })
  }, [])

  const categories = useMemo(() => Array.from(new Set(faqs.map((f) => f.category))), [faqs])
  const visible = faqs.filter((f) => (cat === 'all' || f.category === cat) && (!q.trim() || `${f.question} ${f.answer}`.toLowerCase().includes(q.trim().toLowerCase())))
  const toggle = (id: string) => setOpen((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })

  return (
    <div className="min-h-screen bg-page pb-16">
      <div className="wrap py-8">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-center gap-2"><HelpCircle className="h-6 w-6 text-primary" /><h1 className="font-display text-2xl font-extrabold text-ink">Frequently Asked Questions</h1></div>
          <p className="mt-2 text-sm text-muted">Quick answers about ordering, payments, delivery, returns, warranty and accounts.</p>
          <div className="relative mt-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input w-full pl-9 text-sm" placeholder="Search questions" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar">
            <button type="button" onClick={() => setCat('all')} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${cat === 'all' ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>All</button>
            {categories.map((c) => <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${cat === c ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>{CATEGORY_LABEL[c] || c}</button>)}
          </div>

          {loading ? <p className="mt-6 text-sm text-muted">Loading…</p> : visible.length === 0 ? (
            <div className="mt-6 rounded-xl border border-line bg-card p-10 text-center text-sm text-muted">No questions found.</div>
          ) : (
            <div className="mt-5 space-y-2">
              {visible.map((f) => (
                <div key={f.id} className="overflow-hidden rounded-xl border border-line bg-card">
                  <button type="button" onClick={() => toggle(f.id)} className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-ink hover:bg-mist" aria-expanded={open.has(f.id)}>
                    <span>{f.question}</span><ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${open.has(f.id) ? 'rotate-180' : ''}`} />
                  </button>
                  {open.has(f.id) && <p className="border-t border-line px-5 py-3 text-sm leading-relaxed text-slate-600">{f.answer}</p>}
                </div>
              ))}
            </div>
          )}

          <div className="mt-8 rounded-xl border border-line bg-card p-5 text-sm">
            <p className="font-bold text-ink">Need more help?</p>
            <p className="mt-1 text-muted">Browse the <Link to="/help" className="font-bold text-primary hover:underline">Help Centre</Link> or <Link to="/contact" className="font-bold text-primary hover:underline">contact us</Link>.</p>
          </div>
        </div>
      </div>
    </div>
  )
}