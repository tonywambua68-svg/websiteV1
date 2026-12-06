import { useState, useRef, useEffect } from 'react'
import {
  Bell,
  ShoppingCart,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  RotateCcw,
  Users,
  Zap,
  ChevronRight,
} from 'lucide-react'
import { useAdminNotifications } from '@/hooks/useAdminNotifications'
import { useNavigate } from 'react-router-dom'

const CATEGORY_STYLE: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; bg: string; fg: string; dot: string }
> = {
  order: { icon: ShoppingCart, bg: 'bg-emerald-50', fg: 'text-emerald-600', dot: 'bg-red-500' },
  payment: { icon: CheckCircle2, bg: 'bg-blue-50', fg: 'text-blue-600', dot: 'bg-blue-500' },
  product: { icon: AlertTriangle, bg: 'bg-amber-50', fg: 'text-amber-600', dot: 'bg-amber-500' },
  support: { icon: MessageSquare, bg: 'bg-purple-50', fg: 'text-purple-600', dot: 'bg-purple-500' },
  return: { icon: RotateCcw, bg: 'bg-orange-50', fg: 'text-orange-600', dot: 'bg-orange-500' },
  customer: { icon: Users, bg: 'bg-indigo-50', fg: 'text-indigo-600', dot: 'bg-indigo-500' },
  system: { icon: Zap, bg: 'bg-red-50', fg: 'text-red-600', dot: 'bg-red-500' },
}

export default function NotificationBell({ dark = false }: { dark?: boolean }) {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useAdminNotifications()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const previewItems = notifications.slice(0, 6)

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`relative grid h-9 w-9 place-items-center rounded-lg transition-colors ${
          dark
            ? 'text-slate-200 hover:bg-white/10 hover:text-white'
            : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
        }`}
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className={`h-5 w-5 ${loading ? 'animate-pulse' : ''}`} />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold leading-none text-white shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed left-3 right-3 top-16 z-50 rounded-2xl border border-line bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 overflow-hidden"
          role="dialog"
          aria-label="Notifications"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-extrabold text-ink">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#087BFF] hover:underline"
              >
                Mark all as read <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
            {previewItems.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-xs font-bold text-ink">You&rsquo;re all caught up!</p>
                <p className="mt-0.5 text-[11px] text-muted">New orders, payments, and alerts will appear here.</p>
              </div>
            ) : (
              previewItems.map((n) => {
                const style = CATEGORY_STYLE[n.category] || CATEGORY_STYLE.system
                const Icon = style.icon
                const isUnread = !n.read_at
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (!n.read_at) void markAsRead(n.id)
                      if (n.href) navigate(n.href)
                      setOpen(false)
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                      isUnread ? 'bg-blue-50/35' : ''
                    }`}
                  >
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${style.bg} ${style.fg}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-xs ${isUnread ? 'font-extrabold text-ink' : 'font-semibold text-slate-600'}`}>
                        {n.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">
                        {n.body} · {formatRelativeTime(n.created_at)}
                      </p>
                    </div>
                    {isUnread && (
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${style.dot}`} aria-label="Unread" />
                    )}
                  </button>
                )
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-line bg-slate-50/70 px-4 py-2.5 text-center">
            <button
              type="button"
              onClick={() => {
                navigate('/admin/activity-centre')
                setOpen(false)
              }}
              className="inline-flex items-center justify-center gap-1 text-xs font-bold text-[#087BFF] hover:underline"
            >
              View All Notifications <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  if (isNaN(date.getTime())) return ''
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins} min ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })
}
