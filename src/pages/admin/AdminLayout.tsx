import { ReactNode, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import Logo from '@/components/Logo'
import Guard from '@/components/Guard'
import NotificationBell from '@/components/admin/NotificationBell'
import {
  LayoutDashboard,
  Package,
  Boxes,
  Compass,
  Building2,
  ShoppingCart,
  Users,
  DollarSign,
  Settings,
  Tags,
  Layers,
  LogOut,
  ExternalLink,
  MapPin,
  UploadCloud,
  Rocket,
  Percent,
  BookOpen,
  Megaphone,
  Star,
  LayoutTemplate,
  Flag,
  ChevronDown,
  RotateCcw,
  Sliders,
  MessageSquare,
  Mail,
  FileText,
  Bell,
} from 'lucide-react'

interface AdminLayoutProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}

interface NavGroup {
  group: string
  items: Array<{
    label: string
    to: string
    icon: any
    badge?: string
    ownerOnly?: boolean
  }>
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: 'Core Business',
    items: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard },
      { label: 'Activity Centre', to: '/admin/activity-centre', icon: Bell },
      { label: 'Sales Analytics', to: '/admin/sales-insights', icon: DollarSign },
      { label: 'Orders', to: '/admin/orders', icon: ShoppingCart },
      { label: 'Invoices', to: '/admin/invoices', icon: FileText },
      { label: 'Business & Bulk Enquiries', to: '/admin/business-enquiries', icon: Building2 },
      { label: 'Customers', to: '/admin/customers', icon: Users },
      { label: 'Inventory', to: '/admin/inventory', icon: Boxes },
    ],
  },
  {
    group: 'Catalogue',
    items: [
      { label: 'Products', to: '/admin/products', icon: Package },
      { label: 'Categories', to: '/admin/categories', icon: Layers },
      { label: 'Brands', to: '/admin/brands', icon: Tags },
      { label: 'Product Reports', to: '/admin/product-reports', icon: Flag },
      { label: 'Specification Templates', to: '/admin/spec-templates', icon: Sliders },
      { label: 'Suppliers', to: '/admin/suppliers', icon: Building2 },
      { label: 'Product Import', to: '/admin/product-import', icon: UploadCloud, badge: 'Scraper' },
      { label: 'Batch Publishing', to: '/admin/product-publishing', icon: Rocket },
      { label: 'Pricing Rules', to: '/admin/pricing-rules', icon: Percent },
    ],
  },
  {
    group: 'Store Management',
    items: [
      { label: 'Homepage Sections', to: '/admin/homepage-sections', icon: LayoutTemplate },
  { label: 'Banners', to: '/admin/banners', icon: LayoutTemplate },
      { label: 'Marketing & Promotions', to: '/admin/marketing', icon: Megaphone, badge: 'Offers' },
      { label: 'Newsletter', to: '/admin/newsletter', icon: Mail },
    ],
  },
  {
    group: 'Customer Experience',
    items: [
      { label: 'Review Moderation', to: '/admin/reviews', icon: Star },
      { label: 'Customer Support', to: '/admin/support', icon: MessageSquare },
      { label: 'Returns & Refunds', to: '/admin/returns', icon: RotateCcw },
      { label: 'Help Centre & FAQs', to: '/admin/help', icon: BookOpen },
      { label: 'Knowledge Centre', to: '/admin/blog', icon: BookOpen, badge: 'Blog' },
      { label: 'Product Research', to: '/admin/research', icon: Compass },
    ],
  },
  {
    group: 'Email',
    items: [
      { label: 'Newsletter', to: '/admin/newsletter', icon: Mail },
      { label: 'Email Delivery', to: '/admin/email-log', icon: Mail },
    ],
  },
  {
    group: 'Finance',
    items: [
      { label: 'Finance & P&L', to: '/admin/finance', icon: DollarSign, ownerOnly: true },
    ],
  },
  {
    group: 'Operations',
    items: [
      { label: 'Delivery Zones', to: '/admin/delivery-zones', icon: MapPin },
      { label: 'Staff Management', to: '/admin/employees', icon: Users },
    ],
  },
  {
    group: 'Settings',
    items: [
      { label: 'Business Settings', to: '/admin/settings', icon: Settings, ownerOnly: true },
      { label: 'Payment Settings', to: '/admin/payment-settings', icon: Settings },
      { label: 'Notification Preferences', to: '/admin/notification-preferences', icon: Bell },
    ],
  },
]

export default function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const isOwner = user?.role === 'owner'
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  return (
    <Guard roles={['owner', 'manager']}>
      <div className="flex min-h-screen bg-mist text-ink">
        {/* Fixed Desktop Sidebar (stays in place while content scrolls) */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-[#1e293b] bg-[#0f172a] lg:sticky lg:top-0 lg:flex lg:h-screen">
          <div className="flex h-16 items-center justify-between border-b border-[#1e293b] px-5">
            <Logo compact />
            <span className="rounded bg-emerald/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald">
              Admin
            </span>
          </div>

          <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
            {NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter((item) => !item.ownerOnly || isOwner)
              if (visibleItems.length === 0) return null
              return (
                <div key={group.group}>
                  <button
                    type="button"
                    onClick={() => setCollapsed((prev) => ({ ...prev, [group.group]: !prev[group.group] }))}
                    className="flex w-full items-center justify-between px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 hover:text-white"
                    aria-expanded={!collapsed[group.group]}
                  >
                    {group.group}
                    <ChevronDown className={`h-3 w-3 transition-transform ${collapsed[group.group] ? '-rotate-90' : ''}`} />
                  </button>
                  {!collapsed[group.group] && (
                  <div className="space-y-0.5">
                    {visibleItems.map((item) => {
                      const Icon = item.icon
                      const active = location.pathname === item.to || (item.to !== '/admin' && location.pathname.startsWith(item.to))
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition ${
                            active
                              ? 'bg-emerald text-white shadow-xs'
                              : 'text-slate-400 hover:bg-[#1e293b] hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                            <span className="truncate">{item.label}</span>
                          </div>
                          {item.badge && (
                            <span className={`rounded px-1.5 py-0.2 text-[9px] font-extrabold uppercase ${
                              active ? 'bg-white/20 text-white' : 'bg-emerald/10 text-emerald'
                            }`}>
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                  )}
                </div>
              )
            })}
          </nav>

          {/* User info & Store quick link */}
          <div className="border-t border-[#1e293b] p-4 text-xs bg-[#0b1220]">
            <div className="flex items-center justify-between pb-3">
              <div className="truncate">
                <p className="font-bold text-white truncate">{user?.full_name || 'Administrator'}</p>
                <p className="text-[10px] font-extrabold uppercase text-emerald">{user?.role}</p>
              </div>
              <button
                type="button"
                onClick={() => logout().then(() => navigate('/login'))}
                className="text-slate-400 hover:text-error p-1 rounded hover:bg-[#1e293b] transition"
                aria-label="Logout"
                title="Log out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
            <Link
              to="/"
              target="_blank"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[#334155] bg-[#1e293b] py-2 text-center font-bold text-slate-200 hover:border-emerald hover:text-emerald transition shadow-xs text-xs"
            >
              <ExternalLink className="h-3.5 w-3.5" /> View Storefront
            </Link>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#1e293b] bg-[#0f172a]/90 px-4 sm:px-6 backdrop-blur">
            <div>
              <h1 className="font-display text-base sm:text-xl font-bold text-white truncate">{title}</h1>
              {subtitle && <p className="text-[10px] sm:text-xs text-slate-400 truncate">{subtitle}</p>}
            </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            {actions}
            <Link to="/employee" className="btn btn-outline !h-8 sm:!h-9 text-[10px] sm:text-xs font-bold px-2 sm:px-3 lg:hidden">
              Staff
            </Link>
          </div>
          </header>

          {/* Mobile Navigation Horizontal Bar */}
          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-[#1e293b] bg-[#0f172a] px-3 py-2 lg:hidden" aria-label="Admin navigation">
            {NAV_GROUPS.flatMap((g) => g.items)
              .filter((item) => !item.ownerOnly || isOwner)
              .map((item) => {
                const Icon = item.icon
                const active = location.pathname === item.to || (item.to !== '/admin' && location.pathname.startsWith(item.to))
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      active ? 'bg-emerald text-white shadow-xs' : 'bg-[#1e293b] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
          </nav>

          {/* Page Body */}
          <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-5">{children}</main>
        </div>
      </div>
    </Guard>
  )
}
