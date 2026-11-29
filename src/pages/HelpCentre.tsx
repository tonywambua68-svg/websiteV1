import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSupabase } from '@/lib/supabase'
import { HelpCircle, Search, ChevronRight } from 'lucide-react'

interface Article { slug: string; title: string; summary: string; category: string }

const CATEGORY_LABEL: Record<string, string> = {
  ordering: 'Ordering & shopping', payments: 'Payments & orders', delivery: 'Delivery & collection',
  returns: 'Returns, refunds & warranty', guides: 'Buying guides', account: 'Account & support',
  policy: 'Policies', general: 'General',
}

export default function HelpCentre() {
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) { setLoading(false); return }
    supabase.from('help_articles').select('slug, title, summary, category').eq('status', 'published').order('sort_order')
      .then(({ data }) => { setArticles((data || []) as Article[]); setLoading(false) })
  }, [])

  const categories = useMemo(() => Array.from(new Set(articles.map((a) => a.category))), [articles])
  const visible = articles.filter((a) => (cat === 'all' || a.category === cat) && (!q.trim() || `${a.title} ${a.summary}`.toLowerCase().includes(q.trim().toLowerCase())))

  return (
    <div className="min-h-screen bg-page pb-16">
      <div className="wrap pt-6">
        <div className="rounded-xl border border-line bg-card p-6 sm:p-8">
          <div className="flex items-center gap-2"><HelpCircle className="h-6 w-6 text-primary" /><h1 className="font-display text-2xl font-extrabold text-ink">Help Centre</h1></div>
          <p className="mt-2 text-sm text-muted">Search guides and answers about ordering, payments, delivery, returns, warranty and your account.</p>
          <div className="relative mt-4 max-w-xl">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input w-full pl-9 text-sm" placeholder="Search help articles" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar">
            <button type="button" onClick={() => setCat('all')} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${cat === 'all' ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>All</button>
            {categories.map((c) => <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${cat === c ? 'border-primary bg-blue-50 text-primary' : 'border-line text-muted'}`}>{CATEGORY_LABEL[c] || c}</button>)}
          </div>
        </div>

        {loading ? <p className="mt-6 text-sm text-muted">Loading…</p> : visible.length === 0 ? (
          <div className="mt-6 rounded-xl border border-line bg-card p-10 text-center text-sm text-muted">No articles found. Try a different search.</div>
        ) : (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((a) => (
              <Link key={a.slug} to={`/help/${a.slug}`} className="rounded-xl border border-line bg-card p-4 hover:border-primary">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-cyan">{CATEGORY_LABEL[a.category] || a.category}</p>
                <p className="mt-1 flex items-center justify-between text-sm font-bold text-ink">{a.title}<ChevronRight className="h-4 w-4 text-muted" /></p>
                {a.summary && <p className="mt-1 text-xs text-muted">{a.summary}</p>}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-8 rounded-xl border border-line bg-card p-5 text-sm">
          <p className="font-bold text-ink">Still need help?</p>
          <p className="mt-1 text-muted">Visit the <Link to="/faq" className="font-bold text-primary hover:underline">FAQ page</Link> or <Link to="/contact" className="font-bold text-primary hover:underline">contact OREMITECH</Link>.</p>
        </div>
      </div>
    </div>
  )
}