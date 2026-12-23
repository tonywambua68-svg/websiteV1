import posthog from 'posthog-js'
import { getConsent, onConsentChange } from '@/lib/consent'
import { useAuthStore } from '@/store/authStore'

/**
 * Keeps the PostHog identity in step with the signed-in user: login, signup,
 * restored sessions, logout and ended sessions all pass through the auth store.
 */
function syncIdentity(): void {
  if (!posthog.__loaded) return
  const { user, isLoading } = useAuthStore.getState()
  // Until the session check settles, a missing user does not mean signed out.
  if (!user && isLoading) return

  const identifiedId = posthog.get_property('$user_id')
  if (identifiedId && identifiedId !== user?.id) {
    posthog.reset()
    // reset() also clears the stored opt-out, so restore a withdrawn consent.
    if (!getConsent()?.analytics) posthog.opt_out_capturing()
  }
  if (user && getConsent()?.analytics) {
    posthog.identify(user.id, {
      email: user.email ?? undefined,
      name: user.full_name,
      role: user.role,
    })
  }
}

/**
 * Starts PostHog once the visitor has allowed analytics cookies, and follows
 * later changes to that choice. Call sites import `posthog` from 'posthog-js';
 * calls made before consent are dropped by the SDK.
 */
export function initPostHog(): void {
  const token = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN
  const host = import.meta.env.VITE_POSTHOG_HOST

  if (!token || !host) {
    if (import.meta.env.DEV) {
      const name = token ? 'VITE_POSTHOG_HOST' : 'VITE_POSTHOG_PROJECT_TOKEN'
      // Thrown outside the boot path so the app still renders.
      queueMicrotask(() => {
        throw new Error(
          `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`
        )
      })
    }
    return
  }

  const applyConsent = () => {
    if (getConsent()?.analytics) {
      if (!posthog.__loaded) {
        // capture_exceptions reports uncaught errors and unhandled rejections,
        // including React render errors, which React 18 rethrows globally.
        posthog.init(token, {
          api_host: host,
          defaults: '2026-08-30',
          capture_exceptions: true,
          // Identifies this app's posthog.logger records in PostHog Logs.
          logs: { serviceName: 'oremitech-web', environment: import.meta.env.MODE },
        })
      }
      // A previous withdrawal is persisted by the SDK, so undo it on re-consent.
      if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing()
    } else if (posthog.__loaded) {
      posthog.opt_out_capturing()
    }
  }

  applyConsent()
  onConsentChange(() => {
    applyConsent()
    // identify() calls made before consent were dropped, so repeat them now.
    syncIdentity()
  })
  useAuthStore.subscribe((state, previous) => {
    if (state.user !== previous.user || state.isLoading !== previous.isLoading) syncIdentity()
  })
}
