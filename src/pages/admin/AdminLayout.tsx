import { ReactNode, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import Logo, { LogoMark } from '@/components/Logo'
import Guard from '@/components/Guard'
import NotificationBell from '@/components/admin/NotificationBell'
import { registerServiceWorker, subscribeUserToPush } from '@/lib/push'
import AdminSearch from '@/components/admin/AdminSearch'
import {
  LayoutDashboard,
  ShoppingCart,
  CreditCard,
  FileText,
  RotateCcw,
  Package,
  UploadCloud,
  Layers,
  Boxes,
  Users,
  MessageSquare,
  Star,
  Headphones,
  Building2,
  Truck,
  Tags,
  Percent,
  Megaphone,
  LayoutTemplate,
  Mail,
  BarChart3,
  LineChart,
  DollarSign,
  Settings,
  Store,
  Wallet,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ChevronDown,
  Home,
  Bell,
  Activity,
  MapPin,
} from 'lucide-react'

interface AdminLayoutProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}

interface NavItem {
  label: string
  to: string
  icon: any
  ownerOnly?: boolean
}

interface NavGroup {
  group: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  { group: 'Overview', items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard }] },
      {
        group: 'Sales',
        items: [
          { label: 'Orders', to: '/admin/orders', icon: ShoppingCart },
          { label: 'Cancellations', to: '/admin/cancellations', icon: X },
          { label: 'Payments', to: '/admin/orders', icon: CreditCard },
          { label: 'Invoices', to: '/admin/invoices', icon: FileText },
          { label: 'Returns & Refunds', to: '/admin/returns', icon: RotateCcw },
        ],
      },
  {
    group: 'Catalogue',
    items: [
      { label: 'Products', to: '/admin/products', icon: Package },
      { label: 'Collections', to: '/admin/collections', icon: Layers },
      { label: 'Product Import', to: '/admin/product-import', icon: UploadCloud },
      { label: 'Categories', to: '/admin/categories', icon: Layers },
      { label: 'Inventory', to: '/admin/inventory', icon: Boxes },
    ],
  },
  {
    group: 'Customers',
    items: [
      { label: 'Customers', to: '/admin/customers', icon: Users },
      { label: 'Enquiries', to: '/admin/business-enquiries', icon: MessageSquare },
      { label: 'Reviews', to: '/admin/reviews', icon: Star },
      { label: 'Customer Support', to: '/admin/support', icon: Headphones },
    ],
  },
  {
    group: 'Business Operations',
    items: [
      { label: 'Suppliers', to: '/admin/suppliers', icon: Building2 },
      { label: 'Procurement', to: '/admin/suppliers', icon: Truck },
      { label: 'Product Costs', to: '/admin/finance', icon: DollarSign, ownerOnly: true },
      { label: 'Pricing', to: '/admin/pricing-rules', icon: Tags },
    ],
  },
      {
        group: 'Growth',
        items: [
          { label: 'Marketing', to: '/admin/marketing', icon: Megaphone },
          { label: 'Coupons', to: '/admin/marketing', icon: Percent },
          { label: 'Banners', to: '/admin/banners', icon: LayoutTemplate },
          { label: 'Newsletter', to: '/admin/newsletter', icon: Mail },
          { label: 'Abandoned Carts', to: '/admin/abandoned-carts', icon: ShoppingCart },
        ],
      },
      {
        group: 'Analytics',
        items: [
          { label: 'Sales Analytics', to: '/admin/sales-insights', icon: BarChart3 },
          { label: 'Product Performance', to: '/admin/product-reports', icon: LineChart },
          { label: 'Customer Analytics', to: '/admin/customers', icon: Users },
          { label: 'Customer Insights', to: '/admin/customer-insights', icon: Activity },
          { label: 'Financial Reports', to: '/admin/finance', icon: DollarSign, ownerOnly: true },
        ],
      },
  {
    group: 'Settings',
    items: [
      { label: 'Store Settings', to: '/admin/settings', icon: Store, ownerOnly: true },
      { label: 'Payment Settings', to: '/admin/payment-settings', icon: Wallet },
      { label: 'Delivery Settings', to: '/admin/delivery-zones', icon: Truck },
      { label: 'Delivery Management', to: '/admin/delivery-management', icon: MapPin },
      { label: 'Email Settings', to: '/admin/email-log', icon: Mail },
    ],
  },
]

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const isOwner = user?.role === 'owner'
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  // Register the service worker on admin load; auto-subscribe this device only if
  // the user has already granted notification permission (no surprise prompts).
  useEffect(() => {
    void registerServiceWorker()
    if (user?.id && 'Notification' in window && Notification.permission === 'granted') {
      void subscribeUserToPush(user.id)
    }
  }, [user?.id])

  const initials = (user?.full_name || 'Admin')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const isActive = (to: string) =>
    to === '/admin' ? location.pathname === '/admin' : location.pathname === to || location.pathname.startsWith(to + '/')

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.ownerOnly || isOwner),
  })).filter((g) => g.items.length > 0)

  const sidebar = (
    <div className="flex h-full flex-col bg-[#101D38]">
      <div className="flex h-16 items-center gap-2 border-b border-white/10 px-4">
        <LogoMark className="h-8 w-8" />
        <div className="min-w-0">
          <p className="whitespace-nowrap text-[11px] font-extrabold uppercase tracking-wider text-white">OREMITECH</p>
          <p className="whitespace-nowrap text-[8px] font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">Admin</p>
        </div>
        <button type="button" onClick={() => setMobileOpen(false)} className="ml-auto rounded p-1 text-slate-400 hover:text-white lg:hidden" aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-3">
        {groups.map((group) => (
          <div key={group.group}>
            <button
              type="button"
              onClick={() => setCollapsed((p) => ({ ...p, [group.group]: !p[group.group] }))}
              className="flex w-full items-center justify-between px-2.5 pb-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-500 hover:text-slate-300"
              aria-expanded={!collapsed[group.group]}
            >
              {group.group}
              <ChevronDown className={`h-3 w-3 transition-transform ${collapsed[group.group] ? '-rotate-90' : ''}`} />
            </button>
            {!collapsed[group.group] && (
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isActive(item.to)
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => { navigate(item.to); setMobileOpen(false) }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                        active ? 'bg-[#1674E8] text-white shadow-sm' : 'text-slate-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <Link to="/" target="_blank" className="flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-slate-200 hover:border-[#1674E8] hover:text-white transition">
          <ExternalLink className="h-3.5 w-3.5" /> View Storefront
        </Link>
      </div>
    </div>
  )

  return (
    <Guard roles={['owner', 'manager']}>
      <div className="min-h-screen w-full bg-[#F5F7FB] text-[#101828]">
        {/* Desktop sidebar — fixed, never scrolls or overlaps */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
            <div className="absolute left-0 top-0 h-full w-72 max-w-[85%] shadow-2xl">{sidebar}</div>
          </div>
        )}

        <div className="flex min-h-screen flex-col lg:ml-64">
          {/* Top header */}
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white px-3 sm:px-5">
            <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-500 hover:bg-mist lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden min-w-0 flex-1 sm:block">
              <AdminSearch />
            </div>
            <div className="flex-1 sm:hidden" />

            <div className="flex items-center gap-2 sm:gap-3">
              <NotificationBell />
              <span className="hidden items-center gap-1.5 rounded-full bg-[#16A34A]/10 px-2 py-1 text-[10px] font-extrabold text-[#16A34A] sm:flex">
                <span className="h-2 w-2 rounded-full bg-[#16A34A]" /> Online
              </span>
              <div className="relative">
                <button type="button" onClick={() => setProfileOpen((p) => !p)} className="flex items-center gap-2 rounded-lg p-1 hover:bg-mist">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1674E8] text-[11px] font-extrabold text-white">{initials}</span>
                  <span className="hidden text-left sm:block min-w-0">
                    <span className="block truncate text-[11px] font-bold leading-tight text-ink">{user?.full_name || 'Admin'}</span>
                    <span className="block truncate text-[9px] font-bold uppercase leading-tight text-muted">{user?.role}</span>
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" />
                </button>
                {profileOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                    <div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-lg border border-line bg-white py-1 shadow-xl">
                      <button type="button" onClick={() => { navigate('/account'); setProfileOpen(false) }} className="flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-ink hover:bg-mist"><Users className="h-3.5 w-3.5" /> My Account</button>
                      <button type="button" onClick={() => logout().then(() => navigate('/login'))} className="flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-[#DC2626] hover:bg-mist"><LogOut className="h-3.5 w-3.5" /> Log out</button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Page body */}
          <main className="w-full min-w-0 flex-1 px-3 pb-24 sm:px-5 lg:px-6 lg:pb-6">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate font-display text-lg font-bold text-[#101828] sm:text-xl">{title}</h1>
                {subtitle && <p className="truncate text-[11px] text-muted sm:text-xs">{subtitle}</p>}
              </div>
              {actions && <div className="hidden min-w-0 shrink items-center gap-2 sm:flex">{actions}</div>}
            </div>
            {actions && <div className="mb-3 flex flex-wrap items-center gap-2 sm:hidden">{actions}</div>}
            {children}
          </main>
        </div>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-line bg-white lg:hidden" aria-label="Mobile navigation">
        {[
          { label: 'Home', to: '/admin', icon: Home },
          { label: 'Orders', to: '/admin/orders', icon: ShoppingCart },
          { label: 'Alerts', to: '/admin/activity-centre', icon: Bell },
          { label: 'More', to: '#more', icon: Menu },
        ].map((item) => {
          const Icon = item.icon
          const active = item.to !== '#more' && isActive(item.to)
          return item.to === '#more' ? (
            <button key={item.label} type="button" onClick={() => setMobileOpen(true)} className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold text-slate-500">
              <Icon className="h-5 w-5" /> {item.label}
            </button>
          ) : (
            <button key={item.label} type="button" onClick={() => navigate(item.to)} className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold ${active ? 'text-[#1674E8]' : 'text-slate-500'}`}>
              <Icon className="h-5 w-5" /> {item.label}
            </button>
          )
        })}
      </nav>
    </Guard>
  )
}