import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronRight,
  Laptop,
  Monitor,
  HardDrive,
  Cpu,
  Phone,
  ShieldCheck,
  Printer,
  Network,
  Gamepad2,
  Headphones,
  Plug,
  Watch,
  LayoutGrid,
} from 'lucide-react'
import { useCategoryNav, type Department } from '@/hooks/useCategoryNav'

function deptIcon(name: string): React.ComponentType<{ className?: string }> {
  const n = name.toLowerCase()
  if (n.includes('laptop') || n.includes('computer')) return Laptop
  if (n.includes('monitor') || n.includes('display') || n.includes('screen')) return Monitor
  if (n.includes('storage') || n.includes('ssd') || n.includes('drive')) return HardDrive
  if (n.includes('component') || n.includes('processor') || n.includes('cpu')) return Cpu
  if (n.includes('printer') || n.includes('scanner')) return Printer
  if (n.includes('network') || n.includes('router') || n.includes('wi-fi') || n.includes('wifi')) return Network
  if (n.includes('gaming') || n.includes('game')) return Gamepad2
  if (n.includes('audio') || n.includes('video') || n.includes('headset') || n.includes('speaker')) return Headphones
  if (n.includes('phone') || n.includes('tablet') || n.includes('mobile')) return Phone
  if (n.includes('power') || n.includes('office') || n.includes('ups') || n.includes('accessor')) return Plug
  if (n.includes('smart') || n.includes('watch') || n.includes('security')) return Watch
  return ShieldCheck
}

interface CategorySidebarProps {
  onNavigate?: () => void
}

export default function CategorySidebar({ onNavigate }: CategorySidebarProps) {
  const { departments, loading } = useCategoryNav()
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const [panelHovered, setPanelHovered] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearClose = () => {
    if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null }
  }
  const scheduleClose = useCallback(() => {
    if (panelHovered) return
    clearClose()
    closeTimer.current = setTimeout(() => setActiveSlug(null), 160)
  }, [panelHovered])

  const open = (slug: string) => {
    clearClose()
    setActiveSlug(slug)
  }

  useEffect(() => {
    if (!activeSlug) return
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setActiveSlug(null)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setActiveSlug(null) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [activeSlug])

  const activeDept = activeSlug ? departments.find((d) => d.slug === activeSlug) : undefined
  const go = () => { setActiveSlug(null); onNavigate?.() }

  return (
    <div ref={rootRef} className="relative">
      <div className="rounded-xl border border-line bg-white shadow-xs">
        <div className="flex items-center gap-2 rounded-t-xl border-b border-line bg-ink px-3 py-2.5 text-white">
          <LayoutGrid className="h-4 w-4 text-cyan" />
          <span className="font-display text-sm font-extrabold">All Categories</span>
        </div>
        <ul className="rounded-b-xl py-1">
          {loading ? (
            <li className="px-3 py-3 text-xs text-muted">Loading categories…</li>
          ) : departments.length === 0 ? (
            <li className="px-3 py-3 text-xs text-muted">No categories yet.</li>
          ) : (
            departments.map((dept) => {
              const Icon = deptIcon(dept.name)
              const isActive = activeSlug === dept.slug
              return (
                <li
                  key={dept.slug}
                  className="relative"
                  onMouseEnter={() => open(dept.slug)}
                  onMouseLeave={scheduleClose}
                >
                  <button
                    type="button"
                    onClick={() => (isActive ? setActiveSlug(null) : open(dept.slug))}
                    onFocus={() => open(dept.slug)}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] font-semibold transition-colors ${
                      isActive ? 'bg-primary/10 text-primary' : 'text-ink hover:bg-mist'
                    }`}
                    aria-expanded={isActive}
                    aria-haspopup="true"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate">{dept.name}</span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted" />
                  </button>

                  {isActive && activeDept && (
                    <div
                      className="absolute left-full top-0 z-40 ml-px hidden w-[640px] lg:block"
                      onMouseEnter={() => { setPanelHovered(true); clearClose() }}
                      onMouseLeave={() => { setPanelHovered(false); scheduleClose() }}
                    >
                      <MegaPanel dept={activeDept} onNavigate={go} />
                    </div>
                  )}
                </li>
              )
            })
          )}
        </ul>
      </div>
    </div>
  )
}

function MegaPanel({ dept, onNavigate }: { dept: Department; onNavigate: () => void }) {
  return (
    <div className="max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-white p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3">
        <h3 className="font-display text-base font-extrabold text-ink">{dept.name}</h3>
        <Link
          to={`/category/${dept.slug}`}
          onClick={onNavigate}
          className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-primary-hover"
        >
          View all <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-5">
        {dept.children.length > 0 && (
          <div className="col-span-2">
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">Shop by Type</p>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
              {dept.children.map((c) => (
                <li key={c.slug}>
                  <Link
                    to={`/category/${c.slug}`}
                    onClick={onNavigate}
                    className="block truncate rounded px-2 py-1.5 text-[13px] font-medium text-slate-700 transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {dept.brands.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">Popular Brands</p>
            <ul className="space-y-1">
              {dept.brands.slice(0, 8).map((b) => (
                <li key={b}>
                  <Link
                    to={`/shop?category=${dept.slug}&brand=${encodeURIComponent(b.toLowerCase())}`}
                    onClick={onNavigate}
                    className="block truncate rounded px-2 py-1.5 text-[13px] font-medium text-slate-700 transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    {b}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {dept.children.length === 0 && dept.brands.length === 0 && (
        <p className="text-xs text-muted">Browse all {dept.name.toLowerCase()} in this department.</p>
      )}
    </div>
  )
}