import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getSupabase } from '@/lib/supabase'
import ArticleBody from '@/components/ArticleBody'
import { ChevronRight, ArrowLeft } from 'lucide-react'

interface Article { slug: string; title: string; summary: string; body: string; category: string; published_at: string | null }

export default function HelpArticle() {
  const { slug } = useParams()
  const [article, setArticle] = useState<Article | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug) return
    const supabase = getSupabase()
    if (!supabase) { setLoading(false); return }
    setLoading(true)
    supabase.from('help_articles').select('slug, title, summary, body, category, published_at').eq('slug', slug).eq('status', 'published').maybeSingle()
      .then(({ data }) => { setArticle((data as Article) || null); setLoading(false) })
  }, [slug])

  return (
    <div className="min-h-screen bg-page pb-16">
      <div className="wrap pt-4">
        <nav className="flex items-center gap-1 text-[11px] text-muted">
          <Link to="/" className="hover:text-primary">Home</Link><ChevronRight className="h-3 w-3" />
          <Link to="/help" className="hover:text-primary">Help Centre</Link>
          {article && <><ChevronRight className="h-3 w-3" /><span className="text-ink">{article.title}</span></>}
        </nav>
        {loading ? <p className="mt-6 text-sm text-muted">Loading…</p> : !article ? (
          <div className="mt-6 rounded-xl border border-line bg-card p-10 text-center">
            <p className="text-sm font-bold text-ink">Article not found</p>
            <Link to="/help" className="btn btn-primary mt-4 !h-10 text-xs font-bold">Back to Help Centre</Link>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-line bg-card p-6 sm:p-8">
            <Link to="/help" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Help Centre</Link>
            <h1 className="mt-3 font-display text-2xl font-extrabold text-ink">{article.title}</h1>
            {article.summary && <p className="mt-2 text-sm text-muted">{article.summary}</p>}
            <div className="mt-5"><ArticleBody body={article.body} /></div>
            {article.published_at && <p className="mt-6 text-[11px] text-muted">Updated {new Date(article.published_at).toLocaleDateString()}</p>}
          </div>
        )}
      </div>
    </div>
  )
}