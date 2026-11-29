import { Link, useLocation } from 'react-router-dom'
import { FileText, RotateCcw, ShieldCheck, Truck, XCircle, CreditCard, Lock, ScrollText, Cookie } from 'lucide-react'

const LINKS = [
  { to: '/policies/returns', label: 'Returns', icon: RotateCcw },
  { to: '/policies/refunds', label: 'Refunds', icon: CreditCard },
  { to: '/policies/warranty', label: 'Warranty', icon: ShieldCheck },
  { to: '/policies/delivery', label: 'Delivery', icon: Truck },
  { to: '/policies/cancellation', label: 'Cancellation', icon: XCircle },
  { to: '/policies/payment', label: 'Payment', icon: CreditCard },
  { to: '/policies/privacy', label: 'Privacy', icon: Lock },
  { to: '/policies/cookies', label: 'Cookies', icon: Cookie },
  { to: '/policies/terms', label: 'Terms', icon: ScrollText },
]

export default function PolicyNav() {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Policies" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {LINKS.map((link) => {
        const active = pathname === link.to
        return (
          <Link
            key={link.to}
            to={link.to}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
              active ? 'border-primary bg-primary text-white' : 'border-line bg-card text-muted hover:border-primary hover:text-primary'
            }`}
          >
            <link.icon className="h-3.5 w-3.5" />
            {link.label}
          </Link>
        )
      })}
      <Link to="/help" className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-[11px] font-bold text-muted transition hover:border-primary hover:text-primary">
        <FileText className="h-3.5 w-3.5" />
        Help Centre
      </Link>
    </nav>
  )
}