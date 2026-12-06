import { useSettingsStore } from '@/store/settingsStore'

export interface PaymentAnnouncementConfig {
  enabled: boolean
  title: string
  body: string
}

/**
 * Reads the temporary payment announcement configuration from the central
 * business settings (loaded via the public_business_settings RPC).
 *
 * Defaults: announcement enabled. This keeps the notice visible during the
 * payment-finalisation window while a single admin-controlled setting can
 * switch it off without touching any frontend component.
 */
export function usePaymentAnnouncement(): PaymentAnnouncementConfig {
  const settings = useSettingsStore((state) => state.settings)
  const enabled = String(settings.payment_announcement_enabled ?? 'true') === 'true'
  return {
    enabled,
    title: settings.payment_announcement_title || 'Secure Payment Options Coming Soon',
    body:
      settings.payment_announcement_body ||
      "We're putting the finishing touches on our payment options to make shopping with OREMITECH even more convenient. In the meantime, you can explore our products and add your favourites to your shopping cart. Your cart will remain saved so you can continue when checkout becomes available.",
  }
}

/** Env override that lets an admin disable the notice instantly without a deploy. */
export function announcementEnabledFromEnv(): boolean | null {
  if (typeof import.meta.env.VITE_PAYMENT_ANNOUNCEMENT_ENABLED === 'undefined') return null
  return String(import.meta.env.VITE_PAYMENT_ANNOUNCEMENT_ENABLED).toLowerCase() !== 'false'
}
