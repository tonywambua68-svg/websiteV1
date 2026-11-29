import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cookie, X, Check, ShieldCheck } from 'lucide-react'
import {
  getConsent,
  saveConsent,
  acceptAll,
  rejectOptional,
  hasValidConsent,
  onConsentChange,
  applyConsentEnforcement,
  type ConsentRecord,
} from '@/lib/consent'

type ModalMode = 'banner' | 'settings' | null

const CATEGORIES: Array<{
  key: 'necessary' | 'analytics' | 'marketing' | 'preference'
  title: string
  description: string
  necessary?: boolean
}> = [
  {
    key: 'necessary',
    title: 'Necessary Cookies',
    description:
      'Required for the website to work: signing in, your shopping cart, security and session management. These cannot be turned off.',
    necessary: true,
  },
  {
    key: 'analytics',
    title: 'Analytics Cookies',
    description:
      'Help us understand which pages are popular and how customers navigate, so we can improve the website. Off until you allow it.',
  },
  {
    key: 'marketing',
    title: 'Marketing Cookies',
    description:
      'Used to measure advertising and marketing campaigns. Off until you allow it.',
  },
  {
    key: 'preference',
    title: 'Preference Cookies',
    description:
      'Remember optional settings and conveniences so the website behaves the way you prefer.',
  },
]

export default function CookieConsent() {
  const [mode, setMode] = useState<ModalMode>(null)
  const [record, setRecord] = useState<ConsentRecord | null>(() => getConsent())
  const [draft, setDraft] = useState({ analytics: false, marketing: false, preference: false })

  useEffect(() => {
    applyConsentEnforcement(getConsent())
    const off = onConsentChange((r) => {
      setRecord(r)
      applyConsentEnforcement(r)
    })
    if (!hasValidConsent()) setMode('banner')
    return off
  }, [])

  const openSettings = () => {
    const current = getConsent()
    setDraft({
      analytics: current?.analytics ?? false,
      marketing: current?.marketing ?? false,
      preference: current?.preference ?? false,
    })
    setMode('settings')
  }

  // Allow the footer to reopen settings.
  useEffect(() => {
    const handler = () => openSettings()
    window.addEventListener('oremitech:open-cookie-settings', handler)
    return () => window.removeEventListener('oremitech:open-cookie-settings', handler)
  }, [])

  const persist = (choice: { analytics: boolean; marketing: boolean; preference: boolean }) => {
    const saved = saveConsent(choice)
    setRecord(saved)
    setMode(null)
  }

  if (mode === null) return null

  return (
    <>
      {/* Banner */}
      {mode === 'banner' && (
        <div className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4">
          <div className="mx-auto max-w-3xl rounded-xl border border-line bg-white p-4 shadow-2xl sm:p-5">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary">
                <Cookie className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-extrabold text-ink">We use cookies</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  OREMITECH uses necessary cookies to keep the site, cart and checkout working. With your permission we may also use
                  optional cookies to improve your experience, analyse traffic and support marketing. You can change your choice at
                  any time. Closing this banner does not mean you accept optional cookies.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => persist({ analytics: true, marketing: true, preference: true })}
                    className="btn btn-primary !h-9 px-4 text-xs font-bold"
                  >
                    Accept All
                  </button>
                  <button
                    type="button"
                    onClick={() => persist({ analytics: false, marketing: false, preference: false })}
                    className="btn btn-outline !h-9 px-4 text-xs font-bold"
                  >
                    Reject Optional
                  </button>
                  <button
                    type="button"
                    onClick={openSettings}
                    className="btn btn-outline !h-9 px-4 text-xs font-bold"
                  >
                    Cookie Settings
                  </button>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close without accepting optional cookies"
                onClick={() => persist({ analytics: false, marketing: false, preference: false })}
                className="text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings modal */}
      {mode === 'settings' && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-white p-5 shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-50 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-ink">Cookie Settings</h2>
                  <p className="text-[11px] text-muted">Choose which optional cookies to allow.</p>
                </div>
              </div>
              <button type="button" onClick={() => setMode(null)} aria-label="Close" className="text-muted hover:text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {CATEGORIES.map((cat) => {
                const checked = cat.necessary ? true : draft[cat.key as 'analytics' | 'marketing' | 'preference']
                return (
                  <div key={cat.key} className="rounded-lg border border-line bg-page/50 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
                          {cat.title}
                          {cat.necessary && (
                            <span className="rounded-full bg-mint px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-tealdeep">
                              Always on
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-muted">{cat.description}</p>
                      </div>
                      {cat.necessary ? (
                        <span className="mt-0.5 grid h-6 w-11 shrink-0 place-items-center rounded-full bg-success/20 text-success">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          aria-label={`Toggle ${cat.title}`}
                          onClick={() => setDraft((d) => ({ ...d, [cat.key]: !checked }))}
                          className={`mt-0.5 h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${checked ? 'bg-primary' : 'bg-slate-300'}`}
                        >
                          <span className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <p className="mt-3 text-[10px] text-muted">
              Read more in our{' '}
              <Link to="/policies/cookies" className="font-bold text-primary hover:underline" onClick={() => setMode(null)}>
                Cookie Policy
              </Link>
              .
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => persist(draft)}
                className="btn btn-primary !h-10 flex-1 text-xs font-bold"
              >
                Save My Preferences
              </button>
              <button
                type="button"
                onClick={() => persist({ analytics: true, marketing: true, preference: true })}
                className="btn btn-outline !h-10 px-4 text-xs font-bold"
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() => persist({ analytics: false, marketing: false, preference: false })}
                className="btn btn-outline !h-10 px-4 text-xs font-bold"
              >
                Reject Optional
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}