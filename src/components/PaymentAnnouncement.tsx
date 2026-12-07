import { Link } from 'react-router-dom'
import { ShieldCheck, Store, X } from 'lucide-react'
import { useState } from 'react'
import { usePaymentAnnouncement } from '@/lib/announcement'

const DISMISS_KEY = 'oremitech_payment_announcement_dismissed'

export default function PaymentAnnouncement() {
  const { enabled, title, body } = usePaymentAnnouncement()
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === 'true' } catch { return false }
  })

  if (!enabled || dismissed) return null

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640

  const handleDismiss = () => {
    setDismissed(true)
    try { localStorage.setItem(DISMISS_KEY, 'true') } catch { /* ignore */ }
  }

  if (isMobile) {
    return (
      <section
        className="border-b border-primary/20 bg-[#101d38] text-[#FFFFFF] text-xs"
        aria-label="Payment options announcement"
      >
        <div className="wrap px-3 py-2 flex items-center gap-2">
          <ShieldCheck className="h-3.5 w-3.5 text-[#1674e8] shrink-0" />
          <p className="flex-1 text-[#c7d2fe] leading-none">
            {title}. Browsing and cart still work.
          </p>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 text-[#c7d2fe] hover:text-white rounded hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#398cff]"
            aria-label="Dismiss announcement"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    )
  }

  return (
    <section
      className="border-b border-primary/20 bg-[#101d38] text-[#FFFFFF] text-sm"
      aria-label="Payment options announcement"
    >
      <div className="wrap px-4 py-3 sm:px-6 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <div className="flex items-start gap-3 sm:items-center mb-3 sm:mb-0">
          <div className="flex shrink-0 items-center justify-center h-8 w-8 rounded-full bg-[#1674e8] text-[#FFFFFF] mt-0.5 sm:mt-0">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <h3 className="font-display font-bold text-[#FFFFFF] sm:text-base">
              {title}
            </h3>
            <p className="mt-1 text-[#c7d2fe] text-[12px] leading-relaxed sm:text-sm">
              {body}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 sm:justify-end w-full sm:w-auto">
          <Link
            to="/shop"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1674e8] px-5 py-2.5 text-xs font-bold text-[#FFFFFF] shadow-sm hover:bg-[#398cff] hover:shadow-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#398cff] focus-visible:ring-offset-2 sm:text-sm sm:px-6 sm:py-3"
          >
            <Store className="h-4 w-4" />
            <span>Explore Products</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
