import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ChevronDown,
  Laptop,
  Monitor,
  HardDrive,
  Cpu,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useCategoryNav } from '@/hooks/useCategoryNav'

interface MegaMenuProps {
  isOpen?: boolean
  onClose?: () => void
}

const MENU_TRANSITION_MS = 180

function deptIcon(name: string): React.ComponentType<{ className?: string }> {
  const n = name.toLowerCase()
  if (n.includes('laptop') || n.includes('computer')) return Laptop
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) return Monitor
  if (n.includes('storage') || n.includes('ssd') || n.includes('drive')) return HardDrive
  if (n.includes('workstation') || n.includes('processor') || n.includes('cpu') || n.includes('component')) return Cpu
  if (n.includes('accessor') || n.includes('charger') || n.includes('cable') || n.includes('bag')) return Phone
  return ShieldCheck
}

export default function MegaMenu({ isOpen: propIsOpen, onClose: propOnClose }: MegaMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const [panelHovered, setPanelHovered] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const menuRef = useRef<HTMLDivElement>(null)
  const { departments, loading } = useCategoryNav()

  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
  }, [onClose])

  const openWithDelay = useCallback(() => {
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null }
    openTimer.current = setTimeout(() => setIsMenuOpen(true), MENU_TRANSITION_MS)
  }, [])

  const closeWithDelay = useCallback(() => {
    if (panelHovered) return
    if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null }
    closeTimer.current = setTimeout(() => { setIsMenuOpen(false); setActiveSlug(null) }, MENU_TRANSITION_MS)
  }, [panelHovered])

  const handleMouseEnter = useCallback(() => { setPanelHovered(false); openWithDelay() }, [openWithDelay])
  const handleMouseLeave = useCallback(() => { if (!panelHovered) closeWithDelay() }, [closeWithDelay, panelHovered])
  const handlePanelMouseEnter = useCallback(() => {
    setPanelHovered(true)
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null }
  }, [])
  const handlePanelMouseLeave = useCallback(() => { setPanelHovered(false); closeWithDelay() }, [closeWithDelay])

  const handleNavClick = useCallback((to: string) => { navigate(to); onClose() }, [navigate, onClose])

  return (
    <div
      ref={menuRef}
      className="relative lg:block"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onKeyDown={handleKeyDown}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onClose() }}
    >
      <nav className="border-b border-line bg-card hidden lg:block" aria-label="Catalogue navigation">
        <ul className="wrap flex h-11 items-center gap-1">
          <li className="relative group">
            <button
              type="button"
              onClick={() => { setIsMenuOpen((prev) => !prev); setActiveSlug(null) }}
              onFocus={() => setIsMenuOpen(true)}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-bold text-ink hover:bg-amber hover:text-ink transition-colors duration-150"
              aria-expanded={isOpen && activeSlug === null}
              aria-label="All categories"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>All Categories</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </li>
          {departments.map((dept) => {
            const Icon = deptIcon(dept.name)
            return (
              <li key={dept.slug} className="relative group">
                <Link
                  to={`/category/${dept.slug}`}
                  onClick={() => handleNavClick(`/category/${dept.slug}`)}
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-bold text-ink hover:text-teal transition-colors duration-150"
                  aria-expanded={isOpen && activeSlug === dept.slug}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {dept.name}
                  {dept.children.length > 0 && <ChevronDown className="h-3 w-3" />}
                </Link>
              </li>
            )
          })}
          <li className="ml-auto">
            <Link to="/shop?offers=1" className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] font-extrabold text-amber hover:bg-amber/10">
              Today&rsquo;s Deals
            </Link>
          </li>
        </ul>
      </nav>

      {isOpen && (
        <div onMouseEnter={handlePanelMouseEnter} onMouseLeave={handlePanelMouseLeave} className="absolute top-full left-0 right-0 z-40 mt-0">
          <div className="wrap mx-auto">
            <div className="rounded-xl border border-line bg-white shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <h2 className="font-display text-sm font-extrabold text-ink sm:text-base">All Categories</h2>
                <div className="flex items-center gap-2">
                  <Link
                    to="/categories"
                    onClick={() => { handleNavClick('/categories'); onClose() }}
                    className="link-pill"
                  >
                    Explore all categories <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to="/shop"
                    onClick={() => { handleNavClick('/shop'); onClose() }}
                    className="link-pill"
                  >
                    View all products <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded p-1 text-muted transition-colors hover:bg-mist hover:text-ink"
                    aria-label="Close menu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {loading ? (
                <p className="p-6 text-sm text-muted">Loading categories…</p>
              ) : departments.length === 0 ? (
                <p className="p-6 text-sm text-muted">No categories yet.</p>
              ) : (
                <div className="grid max-h-[70vh] grid-cols-2 gap-x-6 gap-y-5 overflow-y-auto p-4 sm:grid-cols-3 lg:grid-cols-4">
                  {departments.map((dept) => {
                    const Icon = deptIcon(dept.name)
                    return (
                      <div key={dept.slug} className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/category/${dept.slug}`}
                            onClick={() => { handleNavClick(`/category/${dept.slug}`); onClose() }}
                            className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink transition-colors hover:text-primary"
                          >
                            <Icon className="h-4 w-4 shrink-0 text-primary" />
                            <span className="truncate">{dept.name}</span>
                          </Link>
                          <Link
                            to={`/category/${dept.slug}`}
                            onClick={() => { handleNavClick(`/category/${dept.slug}`); onClose() }}
                            className="shrink-0 text-[11px] font-bold text-primary hover:underline"
                          >
                            View all
                          </Link>
                        </div>
                        {dept.children.length > 0 && (
                          <ul className="mt-1.5 space-y-1 border-l border-line pl-3">
                            {dept.children.map((c) => (
                              <li key={c.slug}>
                                <Link
                                  to={`/category/${c.slug}`}
                                  onClick={() => { handleNavClick(`/category/${c.slug}`); onClose() }}
                                  className="block truncate text-xs text-muted transition-colors hover:text-primary"
                                >
                                  {c.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}