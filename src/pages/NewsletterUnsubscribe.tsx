import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getSupabase } from '@/lib/supabase'

export default function NewsletterUnsubscribe() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    const supabase = getSupabase()
    if (!supabase) { setMsg('This service is unavailable right now.'); return }
    const { error } = await supabase
      .from('newsletter_subscriptions')
      .update({ status: 'unsubscribed', unsubscribed_at: new Date().toISOString() })
      .eq('email', email.trim().toLowerCase())
    setMsg(error ? 'We could not process your request. Please try again.' : 'You have been unsubscribed from the OREMITECH newsletter.')
  }

  return (
    <div className="wrap mx-auto max-w-md py-16">
      <div className="rounded-xl border border-line bg-card p-6 shadow-sm">
        <h1 className="font-display text-xl font-extrabold text-ink">Unsubscribe</h1>
        <p className="mt-1 text-xs text-muted">Enter your email to stop receiving the OREMITECH newsletter.</p>
        <form onSubmit={submit} className="mt-4 space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button type="submit" className="btn btn-primary !h-10 w-full text-sm font-bold">Unsubscribe</button>
        </form>
        {msg && <p className="mt-3 rounded-lg border border-line bg-page p-3 text-xs font-semibold text-ink">{msg}</p>}
        <Link to="/" className="mt-4 inline-block text-xs font-bold text-primary">Back to shop</Link>
      </div>
    </div>
  )
}