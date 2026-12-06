import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  X,
  Search,
  ChevronRight,
  Laptop,
  Monitor,
  HardDrive,
  Cpu,
  Usb,
  Wifi,
  Printer,
  Smartphone,
  Headphones,
  Gamepad2,
  BatteryCharging,
  Zap,
  Sparkles,
  Truck,
  User,
  HelpCircle,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useCategoryNav } from '@/hooks/useCategoryNav'
import { getCategoryMeta } from '@/lib/categories'

interface CategoryDrawerProps {
  isOpen: boolean
  onClose: () => void
}

function CategoryIcon({ slug, color }: { slug: string; color: string }) {
  const cls = 'h-4 w-4'
  const meta = getCategoryMeta(slug)
  const icon = (() => {
    switch (meta.iconKey) {
      case 'laptop':
        return <Laptop className={cls} />
      case 'desktop':
        return <Cpu className={cls} />
      case 'monitor':
        return <Monitor className={cls} />
      case 'storage':
        return <HardDrive className={cls} />
      case 'networking':
        return <Wifi className={cls} />
      case 'printer':
        return <Printer className={cls} />
      case 'phone':
        return <Smartphone className={cls} />
      case 'audio':
        return <Headphones className={cls} />
      case 'gaming':
        return <Gamepad2 className={cls} />
      case 'power':
        return <BatteryCharging className={cls} />
      default:
        return <Usb className={cls} />
    }
  })()

  return (
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white shadow-xs"
      style={{ backgroundColor: color }}
    >
      {icon}
    </span>
  )
}

export default function CategoryDrawer({ isOpen, onClose }: CategoryDrawerProps) {
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuthStore()
  const { departments, brands } = useCategoryNav()
  const [searchQuery, setSearchQuery] = useState('')

  const filteredDepts = departments.filter((d) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      d.name.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.slug.toLowerCase().includes(q)
    )
  })

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden" onKeyDown={handleKeyDown}>
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <div
        className="absolute left-0 top-0 flex h-full w-full max-w-[340px] flex-col border-r border-line bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between bg-ink px-4 py-3.5 text-white">
          <div>
            <h2 className="font-display text-base font-extrabold tracking-tight">Browse OREMITECH</h2>
            <p className="text-[11px] text-slate-300">Clean categories &amp; quick shortcuts</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-line bg-page p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter categories…"
              className="input !h-9 w-full pl-9 text-xs"
              aria-label="Filter categories"
            />
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          {/* Quick promo shortcuts */}
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/shop?offers=1"
              onClick={onClose}
              className="flex items-center gap-2 rounded-lg bg-amber/15 px-3 py-2.5 text-xs font-extrabold text-amber-800 hover:bg-amber/25"
            >
              <Zap className="h-4 w-4 text-amber-600" />
              Tech Deals
            </Link>
            <Link
              to="/shop?sort=newest"
              onClick={onClose}
              className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2.5 text-xs font-extrabold text-primary hover:bg-primary/15"
            >
              <Sparkles className="h-4 w-4 text-primary" />
              New Arrivals
            </Link>
          </div>

          {/* Clean Core Categories */}
          <div>
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                Shop by Category
              </p>
              <Link
                to="/categories"
                onClick={onClose}
                className="text-[11px] font-bold text-primary hover:underline"
              >
                View all
              </Link>
            </div>
            {filteredDepts.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">No categories match your filter.</p>
            ) : (
              <div className="space-y-1">
                {filteredDepts.map((dept) => {
                  const meta = getCategoryMeta(dept.slug)
                  return (
                    <button
                      key={dept.slug}
                      type="button"
                      onClick={() => {
                        navigate(`/shop?category=${dept.slug}`)
                        onClose()
                      }}
                      className="flex w-full items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left transition hover:border-line hover:bg-page"
                    >
                      <CategoryIcon slug={dept.slug} color={meta.accentColor} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink">{dept.name}</p>
                        <p className="truncate text-[10px] text-muted">
                          {dept.count > 0 ? `${dept.count} products` : dept.description}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Top Brands */}
          {brands.length > 0 && (
            <div className="border-t border-line pt-3">
              <p className="mb-2 px-1 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                Popular Brands
              </p>
              <div className="flex flex-wrap gap-1.5 px-1">
                {brands.slice(0, 10).map((b) => (
                  <Link
                    key={b.slug}
                    to={`/shop?brand=${b.slug}`}
                    onClick={onClose}
                    className="rounded-full border border-line bg-page px-2.5 py-1 text-[11px] font-bold text-ink hover:border-primary hover:text-primary"
                  >
                    {b.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Account & Help */}
          <div className="space-y-1 border-t border-line pt-3">
            <Link
              to="/order-tracking"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold text-ink hover:bg-page"
            >
              <Truck className="h-4 w-4 text-primary" /> Track Your Order
            </Link>
            <Link
              to="/help"
              onClick={onClose}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold text-ink hover:bg-page"
            >
              <HelpCircle className="h-4 w-4 text-primary" /> Help &amp; Support
            </Link>
            {isAuthenticated ? (
              <div className="flex items-center justify-between rounded-lg bg-page px-2.5 py-2">
                <Link
                  to="/account"
                  onClick={onClose}
                  className="flex items-center gap-2 text-xs font-bold text-ink"
                >
                  <User className="h-4 w-4 text-primary" />
                  {user?.full_name || 'My Account'}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    void logout().then(() => {
                      onClose()
                      navigate('/')
                    })
                  }}
                  className="text-[11px] font-bold text-error"
                >
                  Log out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={onClose}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-bold text-primary hover:bg-page"
              >
                <User className="h-4 w-4" /> Sign In / Register
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
