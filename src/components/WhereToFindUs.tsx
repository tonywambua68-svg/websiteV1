import { Link } from 'react-router-dom'
import { MapPin, Phone, Mail, MessageCircle, ArrowRight } from 'lucide-react'
import { useSettingsStore } from '@/store/settingsStore'

interface Props {
  theme?: 'dark' | 'light'
  className?: string
}

// Reusable "Where to Find Us" block. Uses real business settings only —
// never invents a street address. Falls back to service-area text when unset.
export default function WhereToFindUs({ theme = 'light', className = '' }: Props) {
  const settings = useSettingsStore((s) => s.settings)
  const location = settings.store_location?.trim()
  const whatsapp = settings.whatsapp_e164?.trim()
  const email = settings.store_email?.trim()

  const dark = theme === 'dark'
  const card = dark ? 'border-white/10 bg-white/5' : 'border-line bg-white'
  const heading = dark ? 'text-white' : 'text-ink'
  const body = dark ? 'text-slate-300' : 'text-slate-600'
  const iconWrap = dark ? 'bg-white/10 text-cyan' : 'bg-blue-50 text-primary'

  return (
    <section className={className}>
      <div className={`rounded-2xl border p-5 shadow-xs sm:p-6 ${card}`}>
        <div className="flex items-center gap-2.5">
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${iconWrap}`}>
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <h2 className={`font-display text-lg font-extrabold ${heading}`}>Where to Find Us</h2>
            <p className={`text-xs ${body}`}>Visit, call or message OREMITECH</p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <MapPin className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? 'text-cyan' : 'text-primary'}`} />
            <div className="leading-tight">
              <p className={`text-sm font-bold ${heading}`}>{location || 'Nairobi, Kenya'}</p>
              <p className={`text-xs ${body}`}>{location ? 'Main shop &amp; pickup point' : 'Nationwide delivery across Kenya'}</p>
            </div>
          </div>

          {whatsapp && (
            <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="flex items-start gap-2.5">
              <MessageCircle className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? 'text-success' : 'text-success'}`} />
              <div className="leading-tight">
                <p className={`text-sm font-bold ${heading}`}>WhatsApp</p>
                <p className={`text-xs ${body}`}>{whatsapp}</p>
              </div>
            </a>
          )}

          {email && (
            <a href={`mailto:${email}`} className="flex items-start gap-2.5">
              <Mail className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? 'text-cyan' : 'text-primary'}`} />
              <div className="leading-tight">
                <p className={`text-sm font-bold ${heading}`}>Email</p>
                <p className={`text-xs ${body}`}>{email}</p>
              </div>
            </a>
          )}

          <div className="flex items-start gap-2.5">
            <Phone className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? 'text-success' : 'text-success'}`} />
            <div className="leading-tight">
              <p className={`text-sm font-bold ${heading}`}>Order &amp; Support</p>
              <p className={`text-xs ${body}`}>Help with orders, delivery and returns</p>
            </div>
          </div>
        </div>

        <Link
          to="/contact"
          className={`mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition-colors ${dark ? 'bg-white text-ink hover:bg-slate-200' : 'bg-primary text-white hover:bg-primary-hover'}`}
        >
          Contact Us <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  )
}