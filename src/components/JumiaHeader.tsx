import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Menu,
  ShoppingCart,
  User,
  LogOut,
  HelpCircle,
  Heart,
  Search,
  ChevronDown,
  Share2,
  MessageSquare,
  Truck,
  ShieldCheck,
  Phone,
  Home,
  CreditCard,
  Star,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import Logo from '@/components/Logo'
import { useCartStore } from '@/store/cartStore'
import { useAuthStore } from '@/store/authStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useSettingsStore } from '@/store/settingsStore'
import { homeForRole } from '@/lib/permissions'
import { formatKES } from '@/lib/commerce'
import { WhatsAppIcon } from '@/components/WhatsAppIcon'

export default function JumiaHeader() {
  const location = useLocation()
  const items = useCartStore((state) => state.items)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)
  const { user, isAuthenticated, logout } = useAuthStore()
  const saved = useWishlistStore((state) => state.ids.length)
  const supportPhone = useSettingsStore((state) => state.settings.whatsapp_e164)
  const [searchQuery, setSearchQuery] = useState('')
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const [showHelpMenu, setShowHelpMenu] = useState(false)
  const navigate = useNavigate()

  // Breadcrumbs based on route
  const getBreadcrumbs = () => {
    const path = location.pathname
    const segments = path.split('/').filter(Boolean)
    const crumbs = [{ label: 'Home', href: '/' }]
    
    if (segments[0] === 'shop') {
      crumbs.push({ label: 'Shop', href: '/shop' })
      if (segments[1] === 'category' && segments[2]) {
        crumbs.push({ label: segments[2].replace(/-/g, ' '), href: `/shop/category/${segments[2]}` })
      }
    } else if (segments[0] === 'product' && segments[1]) {
      crumbs.push({ label: 'Shop', href: '/shop' })
      crumbs.push({ label: 'Product', href: '' })
    } else if (segments[0] === 'checkout') {
      crumbs.push({ label: 'Checkout', href: '' })
    } else if (segments[0] === 'cart') {
      crumbs.push({ label: 'Cart', href: '' })
    } else if (segments[0] === 'account') {
      crumbs.push({ label: 'Account', href: '' })
    } else if (segments[0] === 'wishlist') {
      crumbs.push({ label: 'Wishlist', href: '' })
    } else if (segments[0] === 'order-tracking') {
      crumbs.push({ label: 'Track Order', href: '' })
    } else if (segments[0] === 'help') {
      crumbs.push({ label: 'Help', href: '' })
    }
    
    return crumbs
  }

  const breadcrumbs = getBreadcrumbs()

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  return (
    <header className="sticky top-0 z-40 w-full jumia-page">
      {/* Top Trust Bar */}
      <div className="bg-[#0b1117] text-white/90 text-[11px] font-medium border-b border-white/10 hidden sm:block">
        <div className="wrap flex h-8 items-center justify-between gap-4">
          <div className="flex items-center gap-4 truncate">
            <span className="flex items-center gap-1.5 text-[#F68B1E]">
              <Truck className="h-3.5 w-3.5" />
              <span className="text-white/90 font-semibold">Free delivery on orders over KES 5,000</span>
            </span>
            <span className="hidden sm:inline-block text-white/40">|</span>
            <span className="hidden sm:flex items-center gap-1.5 text-white/80">
              <ShieldCheck className="h-3.5 w-3.5 text-[#27AE60]" />
              <span>100% Genuine Products</span>
            </span>
            <span className="hidden sm:inline-block text-white/40">|</span>
            <span className="hidden sm:flex items-center gap-1.5 text-white/80">
              <CreditCard className="h-3.5 w-3.5 text-[#F68B1E]" />
              <span>Pay on Delivery</span>
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/order-tracking" className="hover:text-[#F68B1E] transition-colors">
              Track Order
            </Link>
            {supportPhone && (
              <>
                <span className="text-white/30">|</span>
                <a
                  href={`https://wa.me/${supportPhone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 hover:text-[#F68B1E] transition-colors"
                  aria-label="Chat on WhatsApp"
                >
                  <WhatsAppIcon className="h-3 w-3 text-[#25D366]" />
                  <span>WhatsApp Support</span>
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Header Bar - White Background */}
      <div className="bg-white border-b border-[#E0E0E0]">
        <div className="wrap flex items-center gap-3 py-3">
          {/* Hamburger Menu */}
          <button
            type="button"
            className="flex items-center justify-center p-2 text-[#313133] lg:hidden rounded hover:bg-[#F1F1F2] transition-colors"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>

          {/* Logo */}
          <Link to="/" className="shrink-0" aria-label="OREMITECH Home">
            <Logo />
          </Link>

          {/* Search Bar - Center */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-3xl mx-4 relative">
            <div className="relative w-full flex items-center">
              <Search className="absolute left-4 h-5 w-5 text-[#75757A]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for products, brands and more..."
                className="w-full h-44 pl-12 pr-12 py-2 bg-[#F1F1F2] border-none rounded-lg text-[#313133] placeholder:text-[#75757A] text-sm focus:outline-none focus:ring-2 focus:ring-[#F68B1E]"
                autoComplete="off"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-36 px-4 bg-[#F68B1E] text-white font-bold text-sm rounded-lg hover:bg-[#E67700] transition-colors"
                aria-label="Search"
              >
                Search
              </button>
            </div>
          </form>

          {/* Mobile Search Trigger */}
          <div className="md:hidden flex-1">
            <button
              type="button"
              className="w-full h-44 pl-4 pr-4 py-2 bg-[#F1F1F2] border-none rounded-lg text-left text-[#75757A] text-sm flex items-center gap-2"
              onClick={() => navigate('/shop')}
            >
              <Search className="h-5 w-5 text-[#75757A]" />
              <span>Search products...</span>
            </button>
          </div>

          {/* Right Side Icons */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Account Dropdown */}
            <div className="relative group">
              <button
                type="button"
                className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[#F1F1F2] transition-colors"
                onClick={() => setShowAccountMenu(!showAccountMenu)}
                aria-expanded={showAccountMenu}
                aria-haspopup="true"
              >
                <User className="h-5 w-5 text-[#313133]" />
                <span className="hidden md:block text-sm font-medium text-[#313133]">
                  {isAuthenticated ? user?.full_name?.split(' ')[0] : 'Account'}
                </span>
                <ChevronDown className="h-4 w-4 text-[#75757A]" />
              </button>
              
              {showAccountMenu && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-lg border border-[#E0E0E0] shadow-lg py-2 z-50 animate-drawer">
                  {isAuthenticated ? (
                    <>
                      <Link
                        to={homeForRole(user?.role)}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <Home className="h-5 w-5" />
                        My Account
                      </Link>
                      <Link
                        to="/account/orders"
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <ShoppingCart className="h-5 w-5" />
                        My Orders
                      </Link>
                      <Link
                        to="/wishlist"
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <Heart className="h-5 w-5" />
                        Wishlist ({saved})
                      </Link>
                      <Link
                        to="/order-tracking"
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <Truck className="h-5 w-5" />
                        Track Order
                      </Link>
                      <div className="border-t border-[#E0E0E0] my-2" />
                      <button
                        onClick={() => { logout().then(() => navigate('/')); setShowAccountMenu(false); }}
                        className="flex items-center gap-3 w-full px-4 py-2 text-sm text-[#EB5757] hover:bg-[#F1F1F2]"
                      >
                        <LogOut className="h-5 w-5" />
                        Logout
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        to="/login"
                        className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <User className="h-5 w-5" />
                        Sign In / Register
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Help Dropdown */}
            <div className="relative group">
              <button
                type="button"
                className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[#F1F1F2] transition-colors"
                onClick={() => setShowHelpMenu(!showHelpMenu)}
                aria-expanded={showHelpMenu}
                aria-haspopup="true"
              >
                <HelpCircle className="h-5 w-5 text-[#F68B1E]" />
                <span className="hidden md:block text-sm font-medium text-[#313133]">Help</span>
                <ChevronDown className="h-4 w-4 text-[#75757A]" />
              </button>
              
              {showHelpMenu && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-lg border border-[#E0E0E0] shadow-lg py-2 z-50 animate-drawer">
                  <Link to="/help" className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]" onClick={() => setShowHelpMenu(false)}>
                    <HelpCircle className="h-5 w-5 text-[#F68B1E]" />
                    Help Centre
                  </Link>
                  <Link to="/how-to-order" className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]" onClick={() => setShowHelpMenu(false)}>
                    <MessageSquare className="h-5 w-5" />
                    How to Order
                  </Link>
                  <Link to="/policies/delivery" className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]" onClick={() => setShowHelpMenu(false)}>
                    <Truck className="h-5 w-5" />
                    Delivery Info
                  </Link>
                  <Link to="/policies/returns" className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]" onClick={() => setShowHelpMenu(false)}>
                    <ShieldCheck className="h-5 w-5" />
                    Returns & Refunds
                  </Link>
                  <Link to="/faq" className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]" onClick={() => setShowHelpMenu(false)}>
                    <Star className="h-5 w-5" />
                    FAQs
                  </Link>
                  <Link to="/contact" className="flex items-center gap-3 px-4 py-2 text-sm text-[#313133] hover:bg-[#F1F1F2]" onClick={() => setShowHelpMenu(false)}>
                    <Phone className="h-5 w-5" />
                    Contact Us
                  </Link>
                </div>
              )}
            </div>

            {/* Wishlist */}
            <Link
              to="/wishlist"
              className="relative p-2 rounded text-[#75757A] hover:text-[#F68B1E] hover:bg-[#F1F1F2] transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="h-5 w-5" />
              {saved > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F68B1E] px-1 text-[10px] font-bold text-white">
                  {saved}
                </span>
              )}
            </Link>

            {/* Cart */}
            <Link
              to="/cart"
              className="flex items-center gap-2 px-3 py-2 rounded bg-[#F68B1E] text-white hover:bg-[#E67700] shadow-sm transition-all"
              aria-label={`Shopping cart with ${count} items`}
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                {count > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EB5757] px-1.5 text-[10px] font-extrabold text-white">
                    {count}
                  </span>
                )}
              </div>
              <div className="hidden md:block leading-tight">
                <span className="block text-[10px] font-semibold">Cart</span>
                <span className="block text-sm font-bold">
                  {count > 0 ? formatKES(subtotal) : 'KES 0'}
                </span>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="md:hidden bg-white border-b border-[#E0E0E0] px-4 py-3">
        <form onSubmit={handleSearch} className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[#75757A]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for products, brands and more..."
            className="w-full h-44 pl-10 pr-10 py-2 bg-[#F1F1F2] border-none rounded-lg text-[#313133] placeholder:text-[#75757A] text-sm focus:outline-none focus:ring-2 focus:ring-[#F68B1E]"
            autoComplete="off"
          />
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 h-36 px-4 bg-[#F68B1E] text-white font-bold text-sm rounded-lg hover:bg-[#E67700] transition-colors"
            aria-label="Search"
          >
            Search
          </button>
        </form>
      </div>

      {/* Breadcrumb Trail */}
      <div className="bg-white border-b border-[#E0E0E0] hidden sm:block">
        <div className="wrap py-2">
          <nav className="flex items-center gap-1 text-sm" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, index) => (
              <span key={crumb.href || index} className="flex items-center gap-1">
                {index > 0 && (
                  <ChevronDown className="h-4 w-4 text-[#75757A] rotate-90" />
                )}
                {crumb.href ? (
                  <Link
                    to={crumb.href}
                    className="text-[#75757A] hover:text-[#F68B1E] transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[#313133] font-medium">{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        </div>
      </div>
    </header>
  )
}