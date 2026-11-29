// Cookie consent management for OREMITECH.
// Stores the visitor's choices, persists them, and broadcasts changes so
// optional tracking (analytics, marketing) only loads after consent.

export type ConsentCategory = 'necessary' | 'analytics' | 'marketing' | 'preference'

export interface ConsentRecord {
  version: number
  timestamp: string
  necessary: true
  analytics: boolean
  marketing: boolean
  preference: boolean
}

const STORAGE_KEY = 'oremitech_consent'
export const CONSENT_VERSION = 1
const RENEWAL_MS = 1000 * 60 * 60 * 24 * 180 // 180 days

const listeners = new Set<(record: ConsentRecord | null) => void>()

function defaultRecord(): ConsentRecord {
  return {
    version: CONSENT_VERSION,
    timestamp: new Date().toISOString(),
    necessary: true,
    analytics: false,
    marketing: false,
    preference: false,
  }
}

function isValid(record: unknown): record is ConsentRecord {
  if (!record || typeof record !== 'object') return false
  const r = record as ConsentRecord
  if (r.version !== CONSENT_VERSION) return false
  if (r.necessary !== true) return false
  if (typeof r.timestamp !== 'string') return false
  const age = Date.now() - new Date(r.timestamp).getTime()
  if (!Number.isFinite(age) || age < 0 || age > RENEWAL_MS) return false
  return typeof r.analytics === 'boolean' && typeof r.marketing === 'boolean' && typeof r.preference === 'boolean'
}

export function getConsent(): ConsentRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return isValid(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function hasValidConsent(): boolean {
  return getConsent() !== null
}

export function saveConsent(choice: {
  analytics: boolean
  marketing: boolean
  preference: boolean
}): ConsentRecord {
  const record: ConsentRecord = {
    version: CONSENT_VERSION,
    timestamp: new Date().toISOString(),
    necessary: true,
    analytics: Boolean(choice.analytics),
    marketing: Boolean(choice.marketing),
    preference: Boolean(choice.preference),
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record))
  } catch {
    /* storage unavailable — consent still applies for this session */
  }
  emit(record)
  return record
}

export function acceptAll(): ConsentRecord {
  return saveConsent({ analytics: true, marketing: true, preference: true })
}

export function rejectOptional(): ConsentRecord {
  return saveConsent({ analytics: false, marketing: false, preference: false })
}

export function withdrawConsent(): ConsentRecord {
  return rejectOptional()
}

export function clearOptionalCookies(): void {
  // Clear any optional cookies this site may have set. Necessary cookies
  // (auth, cart) are stored in localStorage/sessionStorage and are left intact.
  try {
    const cookies = document.cookie ? document.cookie.split(';') : []
    for (const c of cookies) {
      const name = c.split('=')[0].trim()
      if (!name) continue
      if (/^(ga|gid|_gcl_|_fbp|fr|IDE|test_cookie)/i.test(name)) {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`
      }
    }
  } catch {
    /* ignore */
  }
  if (typeof window !== 'undefined') {
    // Remove the GA4 globals so a withdrawn consent stops tracking immediately.
    const w = window as Window & { gtag?: unknown; dataLayer?: unknown[] }
    try {
      delete w.gtag
      w.dataLayer = []
    } catch {
      /* ignore */
    }
    const ga = document.getElementById('ga4')
    const gaInline = document.getElementById('ga4-inline')
    if (ga) ga.remove()
    if (gaInline) gaInline.remove()
  }
}

export function onConsentChange(cb: (record: ConsentRecord | null) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function emit(record: ConsentRecord | null) {
  for (const cb of listeners) {
    try {
      cb(record)
    } catch {
      /* ignore listener errors */
    }
  }
}

// Apply enforcement side-effects whenever consent changes.
export function applyConsentEnforcement(record: ConsentRecord | null): void {
  if (!record) return
  if (!record.analytics && !record.marketing) {
    clearOptionalCookies()
  }
}