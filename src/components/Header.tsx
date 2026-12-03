import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Heart,
  LogOut,
  Menu,
  ShoppingCart,
  User,
  MapPin,
  ChevronDown,
  Search,
  HelpCircle,
  Headphones,
  Zap,
  Sparkles,
  Tag,
  TrendingUp,
  Layers,
  ClipboardList,
  Building2,
} from 'lucide-react'
import React, { useState, useEffect } from 'react'
import Logo from '@/components/Logo'
import SearchBox from '@/components/SearchBox'
import MegaMenu from '@/components/MegaMenu'
import CategoryDrawer from '@/components/CategoryDrawer'
import { useCategoryNav } from '@/hooks/useCategoryNav'
import { useCartStore } from '@/store/cartStore'
import { useAuthStore } from '@/store/authStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useSettingsStore } from '@/store/settingsStore'
import { homeForRole } from '@/lib/permissions'
import { formatKES } from '@/lib/commerce'

export default function Header() {
  const items = useCartStore((state) => state.items)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)
  const { user, isAuthenticated, logout } = useAuthStore()
  const saved = useWishlistStore((state) => state.ids.length)
  const supportPhone = useSettingsStore((state) => state.settings.whatsapp_e164)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [megaOpen, setMegaOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [navScrollRef, setNavScrollRef] = useState<HTMLDivElement | null>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const { departments } = useCategoryNav()

  // Support opening category drawer from MobileBottomNav
  useEffect(() => {
    const handler = () => setDrawerOpen(true)
    window.addEventListener('open-category-drawer', handler)
    return () => window.removeEventListener('open-category-drawer', handler)
  }, [])

  // Close mega menu and more dropdown on route change
  useEffect(() => {
    setMegaOpen(false)
    setMoreOpen(false)
  }, [location.pathname, location.search])

  // Nav bar items configuration
  interface NavItem {
    key: string
    label: string
    icon: React.ComponentType<{ className?: string }>
    href: string
    isMegaTrigger?: boolean
  }

  const navItems: NavItem[] = [
    { key: 'categories', label: 'All Categories', icon: Menu, href: '#', isMegaTrigger: true },
    { key: 'contact', label: 'Contact Us', icon: Headphones, href: '/contact' },
    { key: 'flash', label: 'Flash Sale', icon: Zap, href: '/shop?offers=1' },
    { key: 'latest', label: 'Latest Arrivals', icon: Sparkles, href: '/shop?sort=newest' },
    { key: 'clearance', label: 'Clearance Deals', icon: Tag, href: '/shop?clearance=1' },
    { key: 'popular', label: 'Popular Products', icon: TrendingUp, href: '/shop?sort=popular' },
    { key: 'bundles', label: 'Bundled Offers', icon: Layers, href: '/bundles' },
    { key: 'howto', label: 'How to Order', icon: ClipboardList, href: '/how-to-order' },
    { key: 'business', label: 'Business &amp; Bulk', icon: Building2, href: '/business-sales' },
  ]

  // More dropdown items (overflow + existing items)
  const moreItems = [
    { label: 'Offers', href: '/shop?offers=1' },
    { label: 'Blog', href: '/blog' },
    { label: 'By Use', href: '/categories' },
    { label: 'Brands', href: '/shop' },
    { label: 'All Products', href: '/shop' },
    { label: 'Business &amp; Bulk Sales', href: '/business-sales' },
  ] as const

  const isActive = (href: string) => {
    if (href === '#') return false
    try {
      const url = new URL(href, window.location.origin)
      return location.pathname === url.pathname && location.search === url.search
    } catch {
      return location.pathname === href
    }
  }

  return (
    <header className="sticky top-0 z-40 w-full shadow-md">
      {/* 1. MAIN MARKETPLACE NAVIGATION BAR (Amazon/Jumia Style) */}
      <div className="bg-ink text-white py-2.5">
        <div className="wrap flex items-center gap-3 sm:gap-6">
          {/* Mobile Menu Button */}
          <button
            type="button"
            className="flex items-center justify-center p-1.5 text-white lg:hidden rounded hover:bg-white/10"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open mobile menu"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* OREMITECH Logo */}
          <div className="shrink-0">
            <Logo light />
          </div>

          {/* Location Delivery Indicator (Amazon-style) */}
          <div className="hidden xl:flex items-center gap-1.5 text-left cursor-pointer hover:border hover:border-white/20 p-1.5 rounded">
            <MapPin className="h-4 w-4 text-primary shrink-0" />
            <div className="leading-tight">
              <span className="block text-[10px] text-slate-400 font-medium">Deliver to</span>
              <span className="block text-xs font-bold text-white">Kenya (Nairobi)</span>
            </div>
          </div>

          {/* Prominent Search Bar */}
          <div className="hidden md:flex flex-1 max-w-3xl min-w-0">
            <SearchBox />
          </div>

          {/* Right Action Icons: Account, Wishlist, Cart */}
          <div className="ml-auto flex items-center gap-1 sm:gap-3 shrink-0">
            {/* Account / Login */}
            {isAuthenticated ? (
              <div className="flex items-center gap-1">
                <Link
                  to={homeForRole(user?.role)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-left hover:bg-white/10 transition-colors"
                >
                  <User className="h-4 w-4 text-cyan" />
                  <div className="hidden sm:block leading-tight">
                    <span className="block text-[10px] text-slate-400">Hello, {user?.full_name?.split(' ')[0] || 'User'}</span>
                    <span className="block text-xs font-bold text-white">My Account</span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => logout().then(() => navigate('/'))}
                  className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-white/10"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-left hover:bg-white/10 transition-colors"
              >
                <User className="h-4 w-4 text-slate-300" />
                <div className="hidden sm:block leading-tight">
                  <span className="block text-[10px] text-slate-400">Sign In</span>
                  <span className="block text-xs font-bold text-white">Account</span>
                </div>
              </Link>
            )}

            {/* Help dropdown (hover) — links to help, policies & support */}
            <div className="group relative">
              <Link
                to="/help"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-left hover:bg-white/10 transition-colors"
                aria-haspopup="true"
              >
                <HelpCircle className="h-4 w-4 text-cyan" />
                <div className="hidden sm:block leading-tight">
                  <span className="block text-[10px] text-slate-400">Support</span>
                  <span className="block text-xs font-bold text-white">Help</span>
                </div>
              </Link>
              <div className="invisible absolute right-0 z-50 mt-1 w-60 translate-y-1 rounded-lg border border-line bg-white p-2 text-ink opacity-0 shadow-xl transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                <p className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted">Help &amp; Support</p>
                <Link to="/help" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Help Centre</Link>
                <Link to="/how-to-order" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">How to Order</Link>
                <Link to="/policies/delivery" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Delivery Information</Link>
                <Link to="/policies/returns" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Returns &amp; Refunds</Link>
                <Link to="/policies/warranty" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Warranty</Link>
                <Link to="/policies/payment" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Payment Information</Link>
                <Link to="/faq" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">FAQs</Link>
                <Link to="/contact" className="block rounded px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Contact Us</Link>
              </div>
            </div>

            {/* Saved / Wishlist */}
            <Link
              to="/wishlist"
              className="relative hidden sm:flex items-center justify-center p-2 rounded text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Wishlist"
              title="Saved items"
            >
              <Heart className="h-5 w-5" />
              {saved > 0 && (
                <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-error px-1 text-[10px] font-bold text-white">
                  {saved}
                </span>
              )}
            </Link>

            {/* Shopping Cart (Amazon / Jumia Badge Style) */}
            <Link
              to="/cart"
              className="flex items-center gap-2 px-3 py-1.5 rounded bg-primary text-white hover:bg-primary-hover shadow-sm transition-all"
              aria-label={`Shopping cart with ${count} items`}
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                {count > 0 && (
                  <span className="absolute -top-2 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-amber text-[10px] font-extrabold text-ink px-1">
                    {count}
                  </span>
                )}
              </div>
              <div className="hidden md:block leading-tight">
                <span className="block text-[10px] text-blue-100 font-semibold uppercase">Cart</span>
                <span className="block text-xs font-extrabold text-white">
                  {count > 0 ? formatKES(subtotal) : 'KES 0'}
                </span>
              </div>
            </Link>
          </div>
        </div>

        {/* Mobile Search Bar below header */}
        <div className="wrap pt-2.5 md:hidden">
          <SearchBox onNavigate={() => setDrawerOpen(false)} />
        </div>
      </div>

      {/* 2. CATEGORY / MENU BAR — Single rounded bar, OremiTech blue, white text */}
      <nav
        className="sticky top-[64px] z-30 w-full"
        aria-label="Main navigation"
      >
        <div className="wrap">
          <div
            ref={setNavScrollRef}
            className="relative flex items-center gap-0 overflow-x-auto scrollbar-hide pb-1 -mb-1"
            role="navigation"
            aria-label="Category menu"
          >
            {/* Left gradient fade indicator */}
            <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-primary via-primary/60 to-transparent pointer-events-none" aria-hidden="true" />
            {/* Right gradient fade indicator */}
            <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-primary via-primary/60 to-transparent pointer-events-none" aria-hidden="true" />

            <div className="relative flex items-center gap-0 min-w-max px-2 py-1.5 bg-primary rounded-xl text-white text-sm font-medium" style={{ height: '44px' }}>
              {navItems.map((item, index) => (
                <React.Fragment key={item.key}>
                  {item.isMegaTrigger ? (
                    <button
                      type="button"
                      onClick={() => setMegaOpen(!megaOpen)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-l-xl hover:bg-primary-hover transition-colors font-semibold whitespace-nowrap relative z-10"
                      aria-label={item.label}
                      aria-expanded={megaOpen}
                      aria-haspopup="true"
                    >
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${megaOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                  ) : (
                    <Link
                      to={item.href}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded hover:bg-primary-hover transition-colors font-medium whitespace-nowrap relative z-10 ${
                        isActive(item.href) ? 'bg-primary-hover/50' : ''
                      }`}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                    >
                      <item.icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )}
                   {/* Thin divider between items (not after last, not after mega trigger before next) */}
                  {index < navItems.length - 1 && !navItems[index + 1].isMegaTrigger && (
                    <div className="h-6 w-px bg-white/20 mx-1" aria-hidden="true" />
                  )}
                </React.Fragment>
              ))}

              {/* More dropdown */}
              <div className="relative z-10">
                <button
                  type="button"
                  onClick={() => setMoreOpen(!moreOpen)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-r-xl hover:bg-primary-hover transition-colors font-semibold whitespace-nowrap"
                  aria-label="More navigation items"
                  aria-expanded={moreOpen}
                  aria-haspopup="true"
                >
                  <span>More</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div className="absolute right-0 z-50 mt-1.5 w-56 rounded-xl border border-primary/20 bg-white p-2 text-ink shadow-xl animate-in fade-in-0 zoom-in-95">
                    {moreItems.map((m, i) => (
                      <Link
                        key={i}
                        to={m.href}
                        onClick={() => setMoreOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-primary/10 hover:text-primary transition-colors"
                      >
                        {m.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Mega Menu Dropdown */}
      <MegaMenu isOpen={megaOpen} onClose={() => setMegaOpen(false)} />

      {/* Mobile Drawer */}
      <CategoryDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </header>
  )
}
