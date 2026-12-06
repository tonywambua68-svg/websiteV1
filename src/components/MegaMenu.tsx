import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  ChevronRight,
  Laptop,
  Monitor,
  Printer,
  Headphones,
  Gamepad2,
  BatteryCharging,
  Smartphone,
  Cpu,
  HardDrive,
  Wifi,
  Usb,
  Package,
  X,
} from 'lucide-react'
import { budgetBands, useCategoryNav } from '@/hooks/useCategoryNav'
import { getCategoryMeta } from '@/lib/categories'

interface MegaMenuProps {
  isOpen?: boolean
  onClose?: () => void
}

function deptIcon(slug: string): React.ComponentType<{ className?: string }> {
  const meta = getCategoryMeta(slug)
  switch (meta.iconKey) {
    case 'laptop':
      return Laptop
    case 'desktop':
      return Cpu
    case 'monitor':
      return Monitor
    case 'storage':
      return HardDrive
    case 'networking':
      return Wifi
    case 'printer':
      return Printer
    case 'phone':
      return Smartphone
    case 'audio':
      return Headphones
    case 'gaming':
      return Gamepad2
    case 'power':
      return BatteryCharging
    default:
      return Usb
  }
}

export default function MegaMenu({ isOpen: propIsOpen, onClose: propOnClose }: MegaMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const location = useLocation()
  const menuRef = useRef<HTMLDivElement>(null)
  const { departments, loading } = useCategoryNav()

  const isOpen = propIsOpen ?? isMenuOpen

  const onClose = useCallback(() => {
    setIsMenuOpen(false)
    setActiveSlug(null)
    if (propOnClose) propOnClose()
  }, [propOnClose])

  useEffect(() => {
    setIsMenuOpen(false)
    setActiveSlug(null)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (isOpen && !activeSlug && departments.length > 0) {
      setActiveSlug(departments[0].slug)
    }
  }, [isOpen, activeSlug, departments])

  useEffect(() => {
    if (!isOpen) return
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) onClose()
    }
    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleDocumentKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleDocumentKeyDown)
    }
  }, [isOpen, onClose])

  const activeDept = departments.find((d) => d.slug === activeSlug) || departments[0]
  const activeMeta = activeDept ? getCategoryMeta(activeDept.slug) : null
  const bands = activeDept ? budgetBands(activeDept) : []

  return (
    <div ref={menuRef} className="relative">
      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1">
          <div className="wrap mx-auto">
            <div className="overflow-hidden rounded-xl border border-line bg-white shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-line bg-ink px-4 py-2.5 text-white">
                <h2 className="font-display text-sm font-extrabold">All Categories</h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Two-pane body */}
              {loading && departments.length === 0 ? (
                <p className="p-6 text-sm text-muted">Loading categories…</p>
              ) : departments.length === 0 ? (
                <p className="p-6 text-sm text-muted">No categories yet.</p>
              ) : (
                <div className="flex max-h-[65vh] overflow-hidden">
                  {/* Left pane: clean core category list */}
                  <div className="w-[270px] shrink-0 overflow-y-auto border-r border-line bg-page/60 py-1.5">
                    {departments.map((dept) => {
                      const Icon = deptIcon(dept.slug)
                      const meta = getCategoryMeta(dept.slug)
                      const isActive = activeDept?.slug === dept.slug
                      return (
                        <div key={dept.slug} onMouseEnter={() => setActiveSlug(dept.slug)}>
                          <Link
                            to={`/shop?category=${dept.slug}`}
                            onClick={onClose}
                            className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold transition-colors ${
                              isActive
                                ? 'bg-primary text-white'
                                : 'text-ink hover:bg-white hover:text-primary'
                            }`}
                          >
                            <span
                              className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-white"
                              style={{ backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : meta.accentColor }}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="flex-1 truncate">{dept.name}</span>
                            {dept.count > 0 && (
                              <span className={`text-[10px] font-bold ${isActive ? 'text-white/80' : 'text-muted'}`}>
                                {dept.count}
                              </span>
                            )}
                            <ChevronRight className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                          </Link>
                        </div>
                      )
                    })}
                  </div>

                  {/* Right pane: category details, brands & budget filters */}
                  <div className="flex-1 overflow-y-auto bg-white p-5">
                    {activeDept && activeMeta ? (
                      <div className="space-y-5">
                        <div
                          className="flex items-center justify-between rounded-xl px-4 py-3 text-white"
                          style={{ background: activeMeta.accentBg }}
                        >
                          <div>
                            <h3 className="font-display text-base font-extrabold">{activeDept.name}</h3>
                            <p className="text-[11px] text-white/85">{activeDept.description}</p>
                          </div>
                          <Link
                            to={`/shop?category=${activeDept.slug}`}
                            onClick={onClose}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-ink shadow-xs hover:bg-slate-100"
                          >
                            Shop all <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                          {/* Brands in this category */}
                          <div>
                            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                              Shop by Brand
                            </p>
                            {activeDept.brands.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {activeDept.brands.slice(0, 14).map((b) => (
                                  <Link
                                    key={b}
                                    to={`/shop?category=${activeDept.slug}&brand=${encodeURIComponent(b.toLowerCase())}`}
                                    onClick={onClose}
                                    className="rounded-lg border border-line bg-page px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary hover:bg-blue-50 hover:text-primary"
                                  >
                                    {b}
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-muted">Browse all items in {activeDept.name}.</p>
                            )}
                          </div>

                          {/* Budget bands */}
                          <div>
                            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                              Shop by Budget
                            </p>
                            {bands.length > 0 ? (
                              <div className="space-y-1.5">
                                {bands.map((band) => (
                                  <Link
                                    key={band.to}
                                    to={band.to}
                                    onClick={onClose}
                                    className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink transition hover:border-primary hover:bg-blue-50 hover:text-primary"
                                  >
                                    <span>{band.label}</span>
                                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                <Link
                                  to={`/shop?category=${activeDept.slug}&sort=price_asc`}
                                  onClick={onClose}
                                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                                >
                                  <span>Lowest Price First</span>
                                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                                </Link>
                                <Link
                                  to={`/shop?category=${activeDept.slug}&sort=newest`}
                                  onClick={onClose}
                                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                                >
                                  <span>Newest Arrivals</span>
                                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                                </Link>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-muted">
                        <Package className="mr-2 h-4 w-4" /> Select a category to browse.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-line bg-page px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <Link
                    to="/categories"
                    onClick={onClose}
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    Explore all categories →
                  </Link>
                  <Link
                    to="/shop"
                    onClick={onClose}
                    className="text-xs font-bold text-ink hover:text-primary"
                  >
                    View all products →
                  </Link>
                </div>
                <Link
                  to="/shop?offers=1"
                  onClick={onClose}
                  className="rounded-full bg-amber/15 px-3 py-1 text-[11px] font-extrabold text-amber-800 hover:bg-amber/25"
                >
                  Today&rsquo;s Deals
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
