import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Heart,
  LogOut,
  Menu,
  ShoppingCart,
  User,
  ChevronDown,
  HelpCircle,
  Zap,
  Sparkles,
  Building2,
  Truck,
} from 'lucide-react'
import { useState, useEffect } from 'react'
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

  // Support opening category drawer from MobileBottomNav
  useEffect(() => {
    const handler = () => setDrawerOpen(true)
    window.addEventListener('open-category-drawer', handler)
    return () => window.removeEventListener('open-category-drawer', handler)
  }, [])

  // Close menus on route change
  useEffect(() => {
    setMegaOpen(false)
    setDrawerOpen(false)
  }, [location.pathname, location.search])

  const quickDepts = departments.slice(0, 5)

  const isCatActive = (slug: string) => {
    const params = new URLSearchParams(location.search)
    return (
      (location.pathname === '/shop' && params.get('category') === slug) ||
      location.pathname === `/category/${slug}`
    )
  }

  const handleAllCategoriesClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setDrawerOpen(true)
    } else {
      setMegaOpen((prev) => !prev)
    }
  }

  return (
    <header className="sticky top-0 z-40 w-full shadow-md">
      {/* 1. COMPACT NAVY MARKETPLACE BAR */}
      <div className="bg-[#101d38] text-white py-2">
        <div className="wrap flex items-center gap-2 sm:gap-4">
          {/* Mobile Menu Button */}
          <button
            type="button"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/10 lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* OREMITECH Logo */}
          <div className="shrink-0">
            <Logo light />
          </div>

          {/* Search Bar (Tablet & Desktop) */}
          <div className="hidden md:flex flex-1 max-w-2xl min-w-0">
            <SearchBox />
          </div>

          {/* Right Action Icons: Account, Support, Wishlist, Cart */}
          <div className="ml-auto flex items-center gap-1 sm:gap-2 shrink-0">
            {isAuthenticated ? (
              <div className="flex items-center gap-0.5">
                <Link
                  to={homeForRole(user?.role)}
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left hover:bg-white/10 transition-colors"
                  aria-label="My Account"
                >
                  <User className="h-4 w-4 text-[#398cff] shrink-0" />
                  <div className="hidden md:block leading-tight">
                    <span className="block text-[10px] text-slate-300">
                      Hi, {user?.full_name?.split(' ')[0] || 'User'}
                    </span>
                    <span className="block text-xs font-bold text-white">Account</span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => logout().then(() => navigate('/'))}
                  className="hidden sm:inline-flex p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left hover:bg-white/10 transition-colors"
                aria-label="Sign In"
              >
                <User className="h-4 w-4 text-slate-200 shrink-0" />
                <div className="hidden md:block leading-tight">
                  <span className="block text-[10px] text-slate-300">Sign In</span>
                  <span className="block text-xs font-bold text-white">Account</span>
                </div>
              </Link>
            )}

            {/* Support / Help dropdown */}
            <div className="group relative hidden sm:block">
              <Link
                to="/help"
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left hover:bg-white/10 transition-colors"
                aria-haspopup="true"
              >
                <HelpCircle className="h-4 w-4 text-[#398cff] shrink-0" />
                <div className="hidden md:block leading-tight">
                  <span className="block text-[10px] text-slate-300">Support</span>
                  <span className="block text-xs font-bold text-white">Help</span>
                </div>
              </Link>
              <div className="invisible absolute right-0 z-50 mt-1 w-56 translate-y-1 rounded-xl border border-slate-200 bg-white p-1.5 text-[#101d38] opacity-0 shadow-xl transition-all group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
                <p className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Help &amp; Support
                </p>
                <Link to="/help" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">Help Centre</Link>
                <Link to="/how-to-order" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">How to Order</Link>
                <Link to="/policies/delivery" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">Delivery Information</Link>
                <Link to="/policies/returns" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">Returns &amp; Refunds</Link>
                <Link to="/policies/warranty" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">Warranty</Link>
                <Link to="/policies/payment" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">Payment Information</Link>
                <Link to="/faq" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">FAQs</Link>
                <Link to="/contact" className="block rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-blue-50 hover:text-[#1674e8]">Contact Us</Link>
              </div>
            </div>

            {/* Wishlist */}
            <Link
              to="/wishlist"
              className="relative hidden sm:flex items-center justify-center rounded-lg p-2 text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Wishlist"
              title="Saved items"
            >
              <Heart className="h-4 w-4 sm:h-5 sm:w-5" />
              {saved > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {saved}
                </span>
              )}
            </Link>

            {/* Cart */}
            <Link
              to="/cart"
              className="flex items-center gap-2 rounded-lg bg-[#1674e8] px-2.5 sm:px-3 py-1.5 text-white hover:bg-[#0958D9] shadow-xs transition-colors"
              aria-label={`Shopping cart with ${count} items`}
            >
              <div className="relative">
                <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" />
                {count > 0 && (
                  <span className="absolute -top-2 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-extrabold text-[#101d38]">
                    {count}
                  </span>
                )}
              </div>
              <div className="hidden lg:block leading-tight">
                <span className="block text-[10px] text-blue-100 font-semibold uppercase">Cart</span>
                <span className="block text-xs font-extrabold text-white whitespace-nowrap tabular-nums">
                  {count > 0 ? formatKES(subtotal) : 'KSh 0'}
                </span>
              </div>
            </Link>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="wrap pt-2 pb-0.5 md:hidden">
          <SearchBox onNavigate={() => setDrawerOpen(false)} autoFocus={false} />
        </div>
      </div>

      {/* 2. COMPACT MAIN NAVIGATION BAR */}
      <nav className="bg-[#1E293B] text-white border-t border-white/10" aria-label="Main navigation">
        <div className="wrap flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1.5 text-xs font-semibold">
          <button
            type="button"
            onClick={handleAllCategoriesClick}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-extrabold transition-colors whitespace-nowrap ${
              megaOpen ? 'bg-[#1674e8] text-white' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
            aria-expanded={megaOpen || drawerOpen}
            aria-haspopup="true"
          >
            <Menu className="h-3.5 w-3.5" />
            <span>All Categories</span>
            <ChevronDown className={`hidden lg:inline h-3.5 w-3.5 transition-transform ${megaOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Customer Quick Actions placed next to All Categories */}
          <Link
            to="/order-tracking"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors ${
              location.pathname.startsWith('/order-tracking')
                ? 'bg-[#1674e8] text-white font-bold'
                : 'text-slate-100 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Truck className="h-3.5 w-3.5 text-[#398cff]" />
            <span>Track Order</span>
          </Link>

          <Link
            to="/business-sales"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors ${
              location.pathname.startsWith('/business-sales')
                ? 'bg-[#1674e8] text-white font-bold'
                : 'text-slate-100 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 text-[#398cff]" />
            <span>Business &amp; Bulk</span>
          </Link>

          <div className="mx-0.5 h-4 w-px shrink-0 bg-white/15" aria-hidden="true" />

          {quickDepts.map((d) => (
            <Link
              key={d.slug}
              to={`/shop?category=${d.slug}`}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 whitespace-nowrap transition-colors ${
                isCatActive(d.slug)
                  ? 'bg-[#1674e8] text-white font-bold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              {d.name}
            </Link>
          ))}

          <Link
            to="/shop?offers=1"
            className="lg:ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-300 hover:bg-amber-400/30 whitespace-nowrap"
          >
            <Zap className="h-3.5 w-3.5" /> Tech Deals
          </Link>

          <Link
            to="/shop?sort=newest"
            className="hidden xl:inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-sky-300 hover:bg-white/10 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" /> New Arrivals
          </Link>
        </div>
      </nav>

      {/* Mega Menu Dropdown (Desktop) */}
      <MegaMenu isOpen={megaOpen} onClose={() => setMegaOpen(false)} />

      {/* Mobile / Tablet Drawer */}
      <CategoryDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </header>
  )
}
