import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ChevronRight,
  Laptop,
  Monitor,
  Mouse,
  Keyboard,
  Printer,
  Headphones,
  Gamepad2,
  Battery,
  Projector,
  Smartphone,
  Camera,
  Server,
  Cpu,
  HardDrive,
  Tablet,
  Watch,
  Speaker,
  Router,
  Wifi,
  Usb,
  Power,
  Package,
  X,
} from 'lucide-react'
import { useCategoryNav } from '@/hooks/useCategoryNav'

interface MegaMenuProps {
  isOpen?: boolean
  onClose?: () => void
}

function deptIcon(name: string): React.ComponentType<{ className?: string }> {
  const n = name.toLowerCase()
  if (n.includes('laptop')) return Laptop
  if (n.includes('desktop') || n.includes('computer')) return Monitor
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) return Monitor
  if (n.includes('mouse')) return Mouse
  if (n.includes('keyboard')) return Keyboard
  if (n.includes('printer') || n.includes('print')) return Printer
  if (n.includes('headphone') || n.includes('audio') || n.includes('speaker')) return Headphones
  if (n.includes('gaming') || n.includes('game')) return Gamepad2
  if (n.includes('battery') || n.includes('power') || n.includes('charger')) return Battery
  if (n.includes('projector')) return Projector
  if (n.includes('phone') || n.includes('smartphone') || n.includes('mobile')) return Smartphone
  if (n.includes('tablet') || n.includes('ipad')) return Tablet
  if (n.includes('camera') || n.includes('webcam') || n.includes('security')) return Camera
  if (n.includes('server')) return Server
  if (n.includes('processor') || n.includes('cpu') || n.includes('component')) return Cpu
  if (n.includes('storage') || n.includes('ssd') || n.includes('drive') || n.includes('hard')) return HardDrive
  if (n.includes('watch') || n.includes('wearable')) return Watch
  if (n.includes('router') || n.includes('network') || n.includes('wifi')) return Router
  if (n.includes('accessor') || n.includes('cable') || n.includes('bag')) return Usb
  if (n.includes('software') || n.includes('program') || n.includes('app')) return Package
  return Package
}

export default function MegaMenu({ isOpen: propIsOpen, onClose: propOnClose }: MegaMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const navigate = useNavigate()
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

  const handleNavClick = useCallback((to: string) => {
    navigate(to)
    onClose()
  }, [navigate, onClose])

  const activeDept = departments.find((d) => d.slug === activeSlug)

  return (
    <div ref={menuRef} className="relative">
      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1">
          <div className="wrap mx-auto">
            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#1E293B] shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <h2 className="font-display text-sm font-extrabold text-white">All Categories</h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Two-pane body */}
              {loading ? (
                <p className="p-6 text-sm text-slate-400">Loading categories…</p>
              ) : departments.length === 0 ? (
                <p className="p-6 text-sm text-slate-400">No categories yet.</p>
              ) : (
                <div className="flex max-h-[65vh] overflow-hidden">
                  {/* Left pane: category list */}
                  <div className="w-[280px] shrink-0 overflow-y-auto border-r border-white/10 py-1.5">
                    {departments.map((dept) => {
                      const Icon = deptIcon(dept.name)
                      const hasChildren = dept.children.length > 0
                      const isActive = activeSlug === dept.slug
                      return (
                        <div
                          key={dept.slug}
                          onMouseEnter={() => hasChildren && setActiveSlug(dept.slug)}
                        >
                          <Link
                            to={`/category/${dept.slug}`}
                            onClick={() => handleNavClick(`/category/${dept.slug}`)}
                            className={`flex items-center gap-2.5 px-4 py-2.5 text-sm transition-colors ${
                              isActive
                                ? 'bg-[#1677FF] text-white'
                                : 'text-slate-300 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#1677FF]'}`} />
                            <span className="flex-1 truncate font-medium">{dept.name}</span>
                            {hasChildren && (
                              <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${isActive ? 'rotate-90 text-white' : 'text-slate-500'}`} />
                            )}
                          </Link>
                        </div>
                      )
                    })}
                  </div>

                  {/* Right pane: subcategory flyout */}
                  <div className="flex-1 overflow-y-auto p-4">
                    {activeDept && activeDept.children.length > 0 ? (
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h3 className="text-sm font-bold text-white">{activeDept.name}</h3>
                          <Link
                            to={`/category/${activeDept.slug}`}
                            onClick={() => handleNavClick(`/category/${activeDept.slug}`)}
                            className="text-xs font-bold text-[#1677FF] hover:text-blue-400 transition-colors"
                          >
                            View all {activeDept.name} →
                          </Link>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                          {activeDept.children.map((child) => (
                            <Link
                              key={child.slug}
                              to={`/category/${child.slug}`}
                              onClick={() => handleNavClick(`/category/${child.slug}`)}
                              className="rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-[#F1F5F9] hover:text-[#1677FF]"
                            >
                              {child.name}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <p className="text-sm text-slate-500">
                          {activeDept ? 'No subcategories — click to browse all products in this category.' : 'Hover over a category to see subcategories.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Footer */}
              <div className="flex items-center gap-3 border-t border-white/10 bg-[#0F172A] px-4 py-2.5">
                <Link
                  to="/categories"
                  onClick={() => handleNavClick('/categories')}
                  className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-300 transition-colors hover:bg-[#F1F5F9] hover:text-[#1677FF]"
                >
                  Explore all categories →
                </Link>
                <Link
                  to="/shop"
                  onClick={() => handleNavClick('/shop')}
                  className="rounded-lg px-3 py-1.5 text-xs font-bold text-slate-300 transition-colors hover:bg-[#F1F5F9] hover:text-[#1677FF]"
                >
                  View all products →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}