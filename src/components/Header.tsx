import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Heart,
  LogOut,
  Menu,
  ShoppingCart,
  User,
  MapPin,
  ChevronDown,
  HelpCircle,
  Zap,
  Sparkles,
  Building2,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import React, { useState, useEffect, useRef, useCallback } from 'react'
import Logo from '@/components/Logo'
import SearchBox from '@/components/SearchBox'
import MegaMenu from '@/components/MegaMenu'
import CategoryDrawer from '@/components/CategoryDrawer'
import { useCategoryNav } from '@/hooks/useCategoryNav'
import { useCartStore } from '@/store/cartStore'
import { useAuthStore } from '@/store/authStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { homeForRole } from '@/lib/permissions'
import { formatKES } from '@/lib/commerce'

export default function Header() {
  const items = useCartStore((state) => state.items)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)
  const { user, isAuthenticated, logout } = useAuthStore()
  const saved = useWishlistStore((state) => state.ids.length)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [megaOpen, setMegaOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { departments } = useCategoryNav()

  // Sticky header scroll behavior: hide on scroll down, show on scroll up (mobile)
  const [scrollY, setScrollY] = useState(0)
  const [isScrolled, setIsScrolled] = useState(false)
  const lastScrollY = useRef(0)
  const headerRef = useRef<HTMLDivElement>(null)

  const handleScroll = useCallback(() => {
    const y = window.scrollY
    if (y > 60 && y > lastScrollY.current) {
      // Scrolling down — hide header on mobile
      setIsScrolled(true)
    } else if (y < lastScrollY.current || y <= 60) {
      // Scrolling up or at top — show header
      setIsScrolled(false)
    }
    setScrollY(y)
    lastScrollY.current = y > 0 ? y : 0
  }, [])

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  // Support opening category drawer from MobileBottomNav
  useEffect(() => {
    const handler = () => setDrawerOpen(true)
    window.addEventListener('open-category-drawer', handler)
    return () => window.removeEventListener('open-category-drawer', handler)
  }, [])

  // Close mega menu on route change
  useEffect(() => {
    setMegaOpen(false)
  }, [location.pathname, location.search])

  const quickDepts = departments.slice(0, 6)

  const isCatActive = (slug: string) => {
    const params = new URLSearchParams(location.search)
    return (
      (location.pathname === '/shop' && params.get('category') === slug) ||
      location.pathname === `/category/${slug}`
    )
  }

  return (
    <header ref={headerRef} className={`sticky top-0 z-40 w-full shadow-md transition-transform duration-300 ease-out ${
      isScrolled ? '-translate-y-full' : ''
    }`}>
      {/* 1. SLIM TRUST / ANNOUNCEMENT BAR */}
      <div className="bg-[#0b1117] text-[11px] text-slate-300 border-b border-white/10">
        <div className="wrap flex h-8 items-center justify-between gap-4">
          <div className="flex items-center gap-4 truncate">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan shrink-0" />
              Verified Tech &amp; Transparent KSh Pricing
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-slate-400">
              <Truck className="h-3.5 w-3.5 text-primary shrink-0" />
              Delivery across Kenya
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/order-tracking" className="font-semibold hover:text-white transition-colors">
              Track Order
            </Link>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <Link to="/business-sales" className="hidden sm:inline font-semibold hover:text-white transition-colors">
              Business &amp; Bulk
            </Link>
          </div>
        </div>
      </div>

      {/* 2. MAIN NAVY MARKETPLACE BAR */}
      <div className="bg-ink text-white py-2.5">
        <div className="wrap flex items-center gap-2.5 sm:gap-5">
          {/* Mobile Menu Button */}
          <button
            type="button"
            className="flex items-center justify-center p-2.5 text-white lg:hidden rounded-lg hover:bg-white/10"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open mobile menu"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* OREMITECH Logo */}
          <div className="shrink-0">
            <Logo light />
          </div>

          {/* Location Indicator */}
          <div className="hidden xl:flex items-center gap-1.5 text-left px-2 py-1 rounded-lg border border-transparent hover:border-white/15 transition-colors">
            <MapPin className="h-4 w-4 text-cyan shrink-0" />
            <div className="leading-tight">
              <span className="block text-[10px] text-slate-400 font-medium">Deliver to</span>
              <span className="block text-xs font-bold text-white">Kenya (Nairobi)</span>
            </div>
          </div>

          {/* Prominent Search Bar */}
          <div className="hidden md:flex flex-1 max-w-2xl min-w-0">
            <SearchBox />
          </div>

          {/* Right Action Icons: Account, Help, Wishlist, Cart */}
          <div className="ml-auto flex items-center gap-2 sm:gap-2.5 shrink-0">
            {isAuthenticated ? (
              <div className="flex items-center gap-1">
                <Link
                  to={homeForRole(user?.role)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors"
                >
                  <User className="h-4 w-4 text-cyan shrink-0" />
                  <div className="hidden sm:block leading-tight">
                    <span className="block text-[10px] text-slate-400">Hello, {user?.full_name?.split(' ')[0] || 'User'}</span>
                    <span className="block text-xs font-bold text-white">My Account</span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => logout().then(() => navigate('/'))}
                  className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors"
              >
                <User className="h-4 w-4 text-slate-300 shrink-0" />
                <div className="hidden sm:block leading-tight">
                  <span className="block text-[10px] text-slate-400">Sign In</span>
                  <span className="block text-xs font-bold text-white">Account</span>
                </div>
              </Link>
            )}

            {/* Help dropdown */}
            <div className="group relative hidden sm:block">
              <Link
                to="/help"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 transition-colors"
                aria-haspopup="true"
              >
                <HelpCircle className="h-4 w-4 text-cyan shrink-0" />
                <div className="leading-tight">
                  <span className="block text-[10px] text-slate-400">Support</span>
                  <span className="block text-xs font-bold text-white">Help</span>
                </div>
              </Link>
              <div className="invisible absolute right-0 z-50 mt-1 w-60 translate-y-1 rounded-xl border border-line bg-white p-2 text-ink opacity-0 shadow-xl transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                <p className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-muted">Help &amp; Support</p>
                <Link to="/help" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Help Centre</Link>
                <Link to="/how-to-order" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">How to Order</Link>
                <Link to="/policies/delivery" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Delivery Information</Link>
                <Link to="/policies/returns" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Returns &amp; Refunds</Link>
                <Link to="/policies/warranty" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Warranty</Link>
                <Link to="/policies/payment" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Payment Information</Link>
                <Link to="/faq" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">FAQs</Link>
                <Link to="/contact" className="block rounded-lg px-3 py-2 text-xs font-semibold hover:bg-blue-50 hover:text-primary">Contact Us</Link>
              </div>
            </div>

            {/* Wishlist */}
            <Link
              to="/wishlist"
              className="relative hidden sm:flex items-center justify-center p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Wishlist"
              title="Saved items"
            >
              <Heart className="h-5 w-5" />
              {saved > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-error px-1 text-[10px] font-bold text-white">
                  {saved}
                </span>
              )}
            </Link>

            {/* Cart */}
            <Link
              to="/cart"
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover shadow-sm transition-all"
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
                <span className="block text-xs font-extrabold text-white whitespace-nowrap">
                  {count > 0 ? formatKES(subtotal) : 'KSh 0'}
                </span>
              </div>
            </Link>
          </div>
        </div>

        {/* Mobile Search Bar — always visible below main bar on mobile */}
        <div className="wrap pt-2.5 pb-2 md:hidden">
          <SearchBox onNavigate={() => setDrawerOpen(false)} autoFocus={false} />
        </div>
      </div>

      {/* 3. CLEAN SLATE SUB-NAV BAR (Category Links + Deals) */}
      <nav className={`bg-[#1E293B] text-white border-t border-white/10 ${isScrolled ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} aria-label="Main navigation">
        <div className="wrap flex items-center gap-1 overflow-x-auto no-scrollbar py-1.5 text-xs font-semibold relative min-w-fit">
          <button
            type="button"
            onClick={() => setMegaOpen(!megaOpen)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 font-extrabold transition-colors ${
              megaOpen ? 'bg-primary text-white' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
            aria-expanded={megaOpen}
            aria-haspopup="true"
          >
            <Menu className="h-4 w-4" />
            <span>All Categories</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${megaOpen ? 'rotate-180' : ''}`} />
          </button>

          <div className="mx-1 h-4 w-px shrink-0 bg-white/15" aria-hidden="true" />

          {quickDepts.map((d) => (
            <Link
              key={d.slug}
              to={`/shop?category=${d.slug}`}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors ${
                isCatActive(d.slug)
                  ? 'bg-primary text-white font-bold'
                  : 'text-white hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="overflow-hidden text-ellipsis truncate whitespace-nowrap">{d.name}</span>
            </Link>
          ))}

          <Link
            to="/shop?offers=1"
            className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber/20 px-3 py-1 text-[11px] font-extrabold text-amber-300 hover:bg-amber/30 whitespace-nowrap"
          >
            <Zap className="h-3.5 w-3.5" /> Tech Deals
          </Link>

          {/* Right-edge fade mask (mobile) */}
          <div className="absolute right-0 top-0 bottom-0 w-20 pointer-events-none bg-gradient-to-r from-[#1E293B] to-transparent md:hidden" />

          <Link
            to="/shop?sort=newest"
            className="hidden xl:inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-cyan hover:bg-white/10 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" /> New Arrivals
          </Link>
          <Link
            to="/laptop-finder"
            className="hidden 2xl:inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <Building2 className="h-3.5 w-3.5" /> Laptop Finder
          </Link>
        </div>
      </nav>

      {/* Mega Menu Dropdown */}
      <MegaMenu isOpen={megaOpen} onClose={() => setMegaOpen(false)} />

      {/* Mobile Drawer */}
      <CategoryDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </header>
  )
}
