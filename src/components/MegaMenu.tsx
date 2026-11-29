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
import { useProductStore } from '@/store/productStore'
import type { CatalogueProduct } from '@/lib/domain'
import { formatKES } from '@/lib/commerce'
import { budgetBands, useCategoryNav, type Department } from '@/hooks/useCategoryNav'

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

interface Column {
  title: string
  links: Array<{ label: string; to: string }>
}

function columnsFor(dept: Department): Column[] {
  const cols: Column[] = []
  if (dept.children.length > 0) {
    cols.push({
      title: 'Shop by Type',
      links: dept.children.map((c) => ({ label: c.name, to: `/category/${c.slug}` })),
    })
  }
  if (dept.brands.length > 0) {
    cols.push({
      title: 'Shop by Brand',
      links: dept.brands.map((b) => ({ label: b, to: `/shop?category=${dept.slug}&brand=${encodeURIComponent(b.toLowerCase())}` })),
    })
  }
  const bands = budgetBands(dept)
  if (bands.length > 0) {
    cols.push({ title: 'Shop by Budget', links: bands })
  }
  return cols
}

export default function MegaMenu({ isOpen: propIsOpen, onClose: propOnClose }: MegaMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const [panelHovered, setPanelHovered] = useState(false)
  const [popularProducts, setPopularProducts] = useState<CatalogueProduct[]>([])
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

  useEffect(() => {
    const store = useProductStore.getState()
    store.fetchSection({ featured: '1' }, 3).then((products) => setPopularProducts(products))
  }, [])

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

  const activeDept = activeSlug ? departments.find((d) => d.slug === activeSlug) : undefined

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
            <div className="rounded-xl border border-line bg-ink/95 shadow-xl transition-all duration-150 ease-in-out">
              <div className="flex h-full min-h-[420px]">
                <div className="w-72 border-r border-white/10 bg-ink p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber">Shop by Category</h2>
                      <button type="button" onClick={onClose} className="text-white/60 hover:text-white p-1 rounded hover:bg-white/10" aria-label="Close menu">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Link to="/shop" onClick={() => { handleNavClick('/shop'); onClose() }} className="flex items-center justify-between w-full mb-3 px-3 py-2 rounded-lg bg-primary text-white font-bold text-xs shadow-xs hover:bg-primary-hover transition-colors">
                      <span>⚡ View All Products</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <nav className="space-y-1" aria-label="Main categories">
                      {loading ? (
                        <p className="px-3 py-2 text-xs text-white/50">Loading categories…</p>
                      ) : departments.length === 0 ? (
                        <p className="px-3 py-2 text-xs text-white/50">No categories yet.</p>
                      ) : departments.map((dept) => {
                        const Icon = deptIcon(dept.name)
                        const isActive = (activeSlug || departments[0]?.slug) === dept.slug
                        return (
                          <button
                            key={dept.slug}
                            type="button"
                            onMouseEnter={() => setActiveSlug(dept.slug)}
                            onFocus={() => setActiveSlug(dept.slug)}
                            onClick={() => setActiveSlug(dept.slug)}
                            className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-left transition-colors duration-150 ${isActive ? 'bg-primary text-white font-bold' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="font-semibold text-xs flex-1 truncate">{dept.name}</span>
                            {dept.count > 0 && <span className="text-[10px] text-white/50">{dept.count}</span>}
                          </button>
                        )
                      })}
                    </nav>
                  </div>
                  <div className="pt-3 border-t border-white/10 text-[11px] text-white/50">
                    Hover a department to explore. Click outside to dismiss.
                  </div>
                </div>

                <div className="flex-1 p-6 bg-ink/90 flex flex-col">
                  <div className="flex-1 min-w-0">
                    {activeDept ? (
                      <div className="grid gap-8 md:grid-cols-3">
                        {columnsFor(activeDept).map((column) => (
                          <div key={column.title} className="space-y-3">
                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white mb-1">{column.title}</h3>
                            <ul className="space-y-1.5">
                              {column.links.map((link) => (
                                <li key={link.to}>
                                  <Link to={link.to} onClick={() => { handleNavClick(link.to); onClose() }} className="block rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-150 text-[#cbd5d1] hover:bg-white/10 hover:text-white">
                                    {link.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {columnsFor(activeDept).length === 0 && (
                          <div className="md:col-span-3 space-y-3">
                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">Explore {activeDept.name}</h3>
                            <Link to={`/category/${activeDept.slug}`} onClick={() => { handleNavClick(`/category/${activeDept.slug}`); onClose() }} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-hover">
                              View all {activeDept.name} <ArrowRight className="h-4 w-4" />
                            </Link>
                            <p className="text-xs text-[#8ba19b]">New products are added regularly.</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full text-[#8ba19b] text-sm">Hover a department to view subcategories.</div>
                    )}
                  </div>

                  {popularProducts.length > 0 && (
                    <div className="border-t border-white/10 pt-4">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber mb-3">Featured Products</h3>
                      <div className="grid gap-3 md:grid-cols-4">
                        {popularProducts.slice(0, 8).map((product) => (
                          <Link key={product.id} to={`/product/${product.slug}`} onClick={() => { handleNavClick(`/product/${product.slug}`); onClose() }} className="flex flex-col items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 p-2 hover:bg-white/10 transition-colors">
                            <img src={product.image_url || '/images/products/laptop-placeholder.svg'} alt={product.name} className="w-16 h-16 object-cover rounded-md bg-white flex-shrink-0" loading="lazy" />
                            <span className="text-[11px] font-semibold text-white truncate text-center w-full leading-tight">{product.name}</span>
                            <span className="text-[11px] font-bold text-amber">{formatKES(product.selling_price)}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}