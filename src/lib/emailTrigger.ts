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
