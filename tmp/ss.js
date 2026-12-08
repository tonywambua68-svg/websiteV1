import { create } from "zustand";
import { getSupabase } from "@/lib/supabase";
const fallback = {
  business_name: "OREMITECH",
  tagline: "Verified laptops and computer accessories in Kenya",
  currency: "KES",
  timezone: "Africa/Nairobi",
  whatsapp_e164: "",
  store_email: "",
  store_location: "",
  ga_measurement_id: "",
  gsc_verification: "",
  social_x_url: "",
  social_facebook_url: "",
  payment_announcement_enabled: "true",
  payment_announcement_title: "Payment Services Upgrade in Progress",
  payment_announcement_body: "We're making improvements to our payment experience to serve you better. Thank you for your patience as we enhance your shopping experience. You can continue exploring our products and adding your favourites to your shopping cart."
};
const useSettingsStore = create((set) => ({
  settings: fallback,
  loaded: false,
  setSettings: (settings) => set({ settings: { ...fallback, ...settings }, loaded: true }),
  load: async () => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ loaded: true });
      return;
    }
    const { data, error } = await supabase.rpc("public_business_settings");
    if (error || !data) {
      set({ loaded: true });
      return;
    }
    set({ settings: { ...fallback, ...data }, loaded: true });
  }
}));
export {
  useSettingsStore
};
//# sourceMappingURL=ss.js.map
