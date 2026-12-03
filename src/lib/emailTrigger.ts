import { getSupabase } from '@/lib/supabase'

/**
 * Best-effort nudge to process queued transactional emails immediately.
 * Never throws or blocks checkout, payment submission, returns, or enquiries.
 */
export function triggerEmailOutbox(): void {
  try {
    const supabase = getSupabase()
    void supabase.functions.invoke('process-email-outbox', { body: {} }).catch(() => {
      // Outbox remains safely queued in PostgreSQL for retry/processing.
    })
  } catch {
    // Ignore when Supabase client is unavailable.
  }
}

/**
 * Best-effort nudge to dispatch web push for new server-side admin notifications
 * (e.g. a newly placed order). Never throws or blocks checkout.
 */
export function triggerPushDispatch(): void {
  try {
    const supabase = getSupabase()
    void supabase.functions.invoke('dispatch-push', { body: {} }).catch(() => {
      // Push is best-effort; the notification row persists for later retry.
    })
  } catch {
    // Ignore when Supabase client is unavailable.
  }
}
