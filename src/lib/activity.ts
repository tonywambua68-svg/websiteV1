import { getSupabase } from '@/lib/supabase'

const SESSION_KEY = 'oremitech_session_id'

let sessionId: string | null = null

export function getSessionId(): string {
  if (sessionId) return sessionId
  try {
    const existing = localStorage.getItem(SESSION_KEY)
    if (existing) {
      sessionId = existing
      return existing
    }
  } catch { /* ignore */ }
  const generated = crypto.randomUUID()
  try {
    localStorage.setItem(SESSION_KEY, generated)
  } catch { /* ignore */ }
  sessionId = generated
  return generated
}

async function resolveCustomerId(supabase: ReturnType<typeof getSupabase>): Promise<string | null> {
  const { data: authUser } = await supabase.auth.getUser()
  if (!authUser.user) return null
  const { data: customer } = await supabase
    .from('customers')
    .select('id')
    .eq('user_id', authUser.user.id)
    .maybeSingle()
  return customer?.id ?? null
}

/**
 * Best-effort activity record. Never throws or blocks the caller.
 * Falls back to anon insert when the RPC is unavailable (RLS permits anon insert via the
 * security definer function grant).
 */
export async function trackActivity({
  eventType,
  eventSource = 'storefront',
  productId,
  orderId,
  cartId,
  metadata,
}: {
  eventType: string
  eventSource?: 'storefront' | 'admin' | 'email' | 'support'
  productId?: string
  orderId?: string
  cartId?: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  try {
    const supabase = getSupabase()
    const customerId = await resolveCustomerId(supabase)
    const sid = getSessionId()
    await supabase.rpc('record_customer_activity', {
      p_customer_id: customerId ?? null,
      p_session_id: sid,
      p_event_type: eventType,
      p_event_source: eventSource,
      p_product_id: productId ?? null,
      p_order_id: orderId ?? null,
      p_cart_id: cartId ?? null,
      p_metadata: metadata ?? {},
    })
  } catch {
    // Silently ignore — activity tracking is best-effort.
  }
}
