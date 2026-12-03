import { getSupabase } from '@/lib/supabase'

// VAPID *public* key is safe to expose in the client bundle.
// The private key and all push secrets live only in the dispatch-push edge function env.
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type PushSupport = 'unsupported' | 'blocked' | 'ios-install-required' | 'ready'

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const buffer = new ArrayBuffer(raw.length)
  const output = new Uint8Array(buffer)
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i)
  return buffer
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export function getPushSupport(): PushSupport {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'unsupported'
  }
  if (isIos() && !isStandalone()) return 'ios-install-required'
  if (Notification.permission === 'denied') return 'blocked'
  return 'ready'
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  } catch {
    return null
  }
}

export async function pushPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission === 'granted') return 'granted'
  return await Notification.requestPermission()
}

// Register (or refresh) this device's push subscription against the backend.
// RLS restricts writes to the authenticated owner/manager's own row.
export async function subscribeUserToPush(userId: string): Promise<boolean> {
  const support = getPushSupport()
  if (support !== 'ready') return false
  if (!VAPID_PUBLIC_KEY) return false

  const permission = await pushPermission()
  if (permission !== 'granted') return false

  const reg = (await registerServiceWorker()) || (await navigator.serviceWorker.ready)
  const existing = await reg.pushManager.getSubscription()
  const sub = existing || (await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
  }))

  const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false

  const supabase = getSupabase()
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      user_agent: navigator.userAgent,
      is_active: true,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'endpoint' },
  )
  return !error
}

export async function unsubscribeThisDevice(userId: string): Promise<void> {
  try {
    const reg = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.ready)
    const sub = await reg.pushManager.getSubscription()
    if (sub) {
      const endpoint = sub.endpoint
      await sub.unsubscribe()
      const supabase = getSupabase()
      await supabase.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', endpoint)
    }
  } catch {
    // best-effort
  }
}