import { useSettingsStore } from "@/store/settingsStore";
function usePaymentAnnouncement() {
  const settings = useSettingsStore((state) => state.settings);
  const enabled = String(settings.payment_announcement_enabled ?? "true") === "true";
  return {
    enabled,
    title: settings.payment_announcement_title || "Payment Services Upgrade in Progress",
    body: settings.payment_announcement_body || "We're making improvements to our payment experience to serve you better. Thank you for your patience as we enhance your shopping experience. You can continue exploring our products and adding your favourites to your shopping cart."
  };
}
function announcementEnabledFromEnv() {
  if (typeof import.meta.env.VITE_PAYMENT_ANNOUNCEMENT_ENABLED === "undefined") return null;
  return String(import.meta.env.VITE_PAYMENT_ANNOUNCEMENT_ENABLED).toLowerCase() !== "false";
}
export {
  announcementEnabledFromEnv,
  usePaymentAnnouncement
};
//# sourceMappingURL=an2.js.map
