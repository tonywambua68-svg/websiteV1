import { create } from 'zustand'
import { getSupabase } from '@/lib/supabase'
import type { PublicSettings } from '@/lib/domain'

const fallback: PublicSettings = {
  business_name: 'OREMITECH',
  tagline: 'Verified laptops and computer accessories in Kenya',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  whatsapp_e164: '',
  store_email: '',
  store_location: '',
  ga_measurement_id: '',
  gsc_verification: '',
  social_x_url: '',
  social_facebook_url: '',
  payment_announcement_enabled: 'true',
  payment_announcement_title: 'Secure Payment Options Coming Soon',
  payment_announcement_body: "We're putting the finishing touches on our payment options to make shopping with OREMITECH even more convenient. In the meantime, you can explore our products and add your favourites to your shopping cart. Your cart will remain saved so you can continue when checkout becomes available.",
  menu_links: '[]',
}

interface SettingsState {
  settings: PublicSettings
  loaded: boolean
  load: () => Promise<void>
  setSettings: (settings: PublicSettings) => void
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: fallback,
  loaded: false,
  setSettings: (settings) => set({ settings: { ...fallback, ...settings }, loaded: true }),
  load: async () => {
    const supabase = getSupabase()
    if (!supabase) {
      set({ loaded: true })
      return
    }
    const { data, error } = await supabase.rpc('public_business_settings')
    if (error || !data) {
      set({ loaded: true })
      return
    }
    set({ settings: { ...fallback, ...(data as PublicSettings) }, loaded: true })
  },
}))
