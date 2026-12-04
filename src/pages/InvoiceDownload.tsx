import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Download, Loader2, ShieldCheck } from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import { normalizePhone } from '@/lib/commerce'
import { requestInvoice } from '@/lib/invoice'

export default function InvoiceDownload() {
  const { invoiceNumber = '' } = useParams()
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsPhone, setNeedsPhone] = useState(false)

  useEffect(() => {
    let active = true
    const run = async () => {
      const supabase = getSupabase()
      const session = supabase ? (await supabase.auth.getSession()).data.session : null
      if (!active) return
      if (session) {
        setBusy(true)
        try {
          const res = await requestInvoice({ invoice_number: invoiceNumber })
          if (res.download_url) window.location.replace(res.download_url)
          else setError('The invoice is not ready yet. Please try again shortly.')
        } catch (err) {
          setError((err as Error).message || 'The invoice could not be opened.')
        } finally {
          setBusy(false)
        }
      } else {
        setNeedsPhone(true)
      }
    }
    void run()
    return () => { active = false }
  }, [invoiceNumber])

  const submitPhone = async (e: FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) { setError('Enter the phone number used on the order.'); return }
    setBusy(true); setError(null)
    try {
      const res = await requestInvoice({ invoice_number: invoiceNumber, phone: normalizePhone(phone) })
      if (res.download_url) window.location.replace(res.download_url)
      else setError('The invoice is not ready yet. Please try again shortly.')
    } catch (err) {
      setError((err as Error).message || 'The invoice could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="wrap max-w-md py-12">
      <div className="rounded-xl border border-line bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2 text-ink">
          <ShieldCheck className="h-5 w-5 text-teal" />
          <h1 className="font-display text-lg font-bold">Download invoice {invoiceNumber}</h1>
        </div>
        {busy && <p className="mt-4 flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" />Preparing your secure download…</p>}
        {error && <p role="status" className="mt-4 rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</p>}
        {needsPhone && !busy && (
          <form onSubmit={submitPhone} className="mt-4 space-y-3">
            <p className="text-sm text-muted">Enter the phone number used on the order to verify it is yours.</p>
            <input type="tel" className="input w-full text-sm" placeholder="e.g. 0712 345 678" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <button type="submit" disabled={busy} className="btn btn-primary w-full !h-10 text-sm font-bold disabled:opacity-50"><Download className="mr-2 h-4 w-4" />Download invoice</button>
          </form>
        )}
      </div>
    </main>
  )
}