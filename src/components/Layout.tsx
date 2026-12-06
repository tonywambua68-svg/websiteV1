import { Outlet } from 'react-router-dom'
import { useEffect } from 'react'
import Header from './Header'
import PaymentAnnouncement from './PaymentAnnouncement'
import Footer from './Footer'
import Analytics from './Analytics'
import StructuredData from './StructuredData'
import ScrollToTop from './ScrollToTop'
import CompareBar from './CompareBar'
import CartDrawer from './CartDrawer'
import MobileBottomNav from './MobileBottomNav'
import CookieConsent from './CookieConsent'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'

export default function Layout() {
  const checkAuth = useAuthStore((s) => s.checkAuth)
  const loadSettings = useSettingsStore((s) => s.load)

  useEffect(() => {
    checkAuth()
    loadSettings()
  }, [checkAuth, loadSettings])

  return (
    <div className="min-h-screen flex flex-col pb-14 lg:pb-0">
      <StructuredData />
      <ScrollToTop />
      <Analytics />
      <Header />
      <PaymentAnnouncement />
      <main className="flex-grow min-h-[calc(100vh-var(--header-height)-var(--footer-height))]">
        <Outlet />
      </main>
      <CompareBar />
      <CartDrawer />
      <MobileBottomNav />
      <Footer />
      <CookieConsent />
    </div>
  )
}
