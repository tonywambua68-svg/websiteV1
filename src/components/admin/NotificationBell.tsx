import { useState, useRef, useEffect } from 'react'
import { Bell, X, Mail, RotateCcw, AlertTriangle, Package, CreditCard, MessageSquare, Users, Zap, Check, ChevronRight } from 'lucide-react'
import { useAdminNotifications } from '@/hooks/useAdminNotifications'
import { formatNairobi } from '@/lib/commerce'
import { useNavigate } from 'react-router-dom'

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  order: Package,
  payment: CreditCard,
  support: MessageSquare,
  return: RotateCcw,
  customer: Users,
  product: Package,
  system: Zap,
}

const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-slate-500',
  normal: 'bg-blue-500',
  high: 'bg-amber-500',
  critical: 'bg-red-500',
}

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  critical: 'Critical',
}

export default function NotificationBell() {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, archive } = useAdminNotifications()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const bellRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (open && bellRef.current && !bellRef.current.contains(event.target as Node) && panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const filteredNotifications = notifications.filter((n) => filter === 'all' || !n.read_at)

  const getCategoryLabel = (cat: string) => cat.charAt(0).toUpperCase() + cat.slice(1)

  if (loading) {
    return (
      <button type="button" ref={bellRef} className="relative p-2 text-slate-400 hover:text-white transition-colors" aria-label="Notifications (loading)">
        <Bell className="h-5 w-5 animate-pulse" />
      </button>
    )
  }

  return (
    <>
      <button
        ref={bellRef}
        type="button"
        onClick={() => setOpen(!open)}
        className="relative p-2 text-slate-400 hover:text-white transition-colors"
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'No new notifications'}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-extrabold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          className="fixed right-4 top-full z-50 mt-2 w-full max-w-sm sm:max-w-md lg:max-w-lg rounded-xl border border-line bg-card shadow-xl overflow-hidden"
          role="dialog"
          aria-label="Notifications"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              <h3 className="font-display text-sm font-bold text-ink">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">{unreadCount}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
                className="input !h-8 text-xs px-2"
                aria-label="Filter notifications"
              >
                <option value="all">All</option>
                <option value="unread">Unread only</option>
              </select>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="btn btn-outline !h-8 text-[10px] font-bold px-2"
                  title="Mark all as read"
                >
                  <Check className="h-3 w-3 mr-1" /> Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white hover:bg-line transition-colors"
                aria-label="Close notifications"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[60vh] overflow-y-auto">
            {filteredNotifications.length === 0 ? (
              <div className="p-6 text-center text-slate-400">
                <Bell className="mx-auto h-8 w-8 text-slate-600" />
                <p className="mt-2 text-sm">No notifications</p>
                <p className="text-[11px]">You're all caught up!</p>
              </div>
            ) : (
              <ul className="divide-y divide-line" role="list">
                {filteredNotifications.map((n) => {
                  const Icon = CATEGORY_ICONS[n.category] || Bell
                  const priorityColor = PRIORITY_COLORS[n.priority]
                  const timeAgo = formatRelativeTime(n.created_at)

                  return (
                    <li key={n.id} role="listitem">
                      <button
                        type="button"
                        onClick={() => {
                          if (n.href) navigate(n.href)
                          if (!n.read_at) markAsRead(n.id)
                          setOpen(false)
                        }}
                        className={`w-full px-4 py-3 text-left transition-colors ${
                          !n.read_at ? 'bg-blue-500/5' : 'hover:bg-mist/50'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`flex shrink-0 items-center justify-center rounded-lg ${priorityColor} p-1.5`}>
                            <Icon className="h-4 w-4 text-white" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className={`font-bold text-sm ${!n.read_at ? 'text-ink' : 'text-muted'}`}>
                                {n.title}
                              </p>
                              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${priorityColor}/10 text-white`}>
                                {PRIORITY_LABELS[n.priority]}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-muted line-clamp-2">{n.body}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                              <span className="flex items-center gap-1">
                                <span className="rounded px-1 py-0.5 bg-slate-100 text-slate-600">{getCategoryLabel(n.category)}</span>
                              </span>
                              <span>{timeAgo}</span>
                              {n.reference_code && (
                                <span className="font-mono text-slate-400">{n.reference_code}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-line px-4 py-3">
            <button
              type="button"
              onClick={() => { navigate('/admin/activity-centre'); setOpen(false); }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors"
            >
              <Mail className="h-4 w-4" />
              View All Notifications
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })
}