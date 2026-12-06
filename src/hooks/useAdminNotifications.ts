import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { formatKES } from '@/lib/commerce'
import type { RealtimeChannel } from '@supabase/supabase-js'

export interface AdminNotification {
  id: string
  category: 'order' | 'payment' | 'support' | 'return' | 'customer' | 'product' | 'system'
  priority: 'low' | 'normal' | 'high' | 'critical'
  title: string
  body: string
  href: string | null
  reference_type: string | null
  reference_id: string | null
  reference_code: string | null
  actor_name: string | null
  actor_email: string | null
  actor_phone: string | null
  meta: Record<string, unknown>
  read_at: string | null
  archived_at: string | null
  created_at: string
  isSynthetic?: boolean
}

interface UseAdminNotificationsReturn {
  notifications: AdminNotification[]
  unreadCount: number
  loading: boolean
  error: string | null
  markAsRead: (id: string) => Promise<void>
  markAllAsRead: () => Promise<void>
  archive: (id: string) => Promise<void>
  refetch: () => Promise<void>
}

const LOCAL_READ_KEY = 'oremitech_admin_read_notifs_v1'
const LOCAL_ARCHIVE_KEY = 'oremitech_admin_archived_notifs_v1'

function loadIdSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key)
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set()
  } catch {
    return new Set()
  }
}

function saveIdSet(key: string, set: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-300)))
  } catch {
    // ignore storage errors
  }
}

/**
 * Derive live operational alerts from orders, enquiries, returns, and inventory
 * so the dashboard notification bell always surfaces real store events even if
 * older records predated the admin_notifications triggers.
 */
async function buildLiveOperationalAlerts(existingRefs: Set<string>): Promise<AdminNotification[]> {
  const supabase = getSupabase()
  if (!supabase) return []

  const alerts: AdminNotification[] = []
  try {
    const [ordersRes, inqRes, retRes, invRes] = await Promise.all([
      supabase
        .from('orders')
        .select('id, order_number, guest_name, total, status, created_at, payment_records(status)')
        .in('status', ['pending', 'awaiting_payment', 'awaiting_supplier_confirmation'])
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('customer_inquiries')
        .select('id, name, email, phone, message, status, created_at')
        .in('status', ['new', 'open'])
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('returns')
        .select('id, reference_code, reason, status, created_at')
        .eq('status', 'requested')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase
        .from('inventory_balances')
        .select('product_id, owned_qty, reserved_qty, reorder_level, updated_at, products!inner(name, deleted_at, publication_status)')
        .limit(50),
    ])

    for (const o of (ordersRes.data || []) as any[]) {
      const refKey = `order:${o.id}`
      if (existingRefs.has(refKey)) continue
      const paid = (o.payment_records || []).some((p: any) => p.status === 'confirmed')
      alerts.push({
        id: `live-order-${o.id}`,
        category: paid ? 'payment' : 'order',
        priority: 'high',
        title: `New Order #${o.order_number}`,
        body: `${formatKES(Number(o.total || 0))} · ${o.guest_name || 'Customer'}`,
        href: `/admin/orders/${o.id}`,
        reference_type: 'order',
        reference_id: o.id,
        reference_code: o.order_number,
        actor_name: o.guest_name || null,
        actor_email: null,
        actor_phone: null,
        meta: { total: Number(o.total || 0) },
        read_at: null,
        archived_at: null,
        created_at: o.created_at,
        isSynthetic: true,
      })
    }

    for (const q of (inqRes.data || []) as any[]) {
      const refKey = `inquiry:${q.id}`
      if (existingRefs.has(refKey)) continue
      alerts.push({
        id: `live-inq-${q.id}`,
        category: 'support',
        priority: 'normal',
        title: 'New Customer Enquiry',
        body: q.message ? String(q.message).slice(0, 90) : `From ${q.name || 'Customer'}`,
        href: '/admin/support',
        reference_type: 'inquiry',
        reference_id: q.id,
        reference_code: null,
        actor_name: q.name || null,
        actor_email: q.email || null,
        actor_phone: q.phone || null,
        meta: {},
        read_at: null,
        archived_at: null,
        created_at: q.created_at,
        isSynthetic: true,
      })
    }

    for (const r of (retRes.data || []) as any[]) {
      const refKey = `return:${r.id}`
      if (existingRefs.has(refKey)) continue
      alerts.push({
        id: `live-ret-${r.id}`,
        category: 'return',
        priority: 'high',
        title: `Return Request ${r.reference_code || ''}`.trim(),
        body: r.reason || 'Awaiting review',
        href: '/admin/returns',
        reference_type: 'return',
        reference_id: r.id,
        reference_code: r.reference_code || null,
        actor_name: null,
        actor_email: null,
        actor_phone: null,
        meta: {},
        read_at: null,
        archived_at: null,
        created_at: r.created_at,
        isSynthetic: true,
      })
    }

    for (const inv of (invRes.data || []) as any[]) {
      const p = inv.products
      if (!p || p.deleted_at !== null || p.publication_status !== 'published') continue
      const avail = Math.max(0, Number(inv.owned_qty || 0) - Number(inv.reserved_qty || 0))
      const reorder = Number(inv.reorder_level ?? 1)
      if (avail <= reorder) {
        const refKey = `product:${inv.product_id}`
        if (existingRefs.has(refKey)) continue
        alerts.push({
          id: `live-stock-${inv.product_id}`,
          category: 'product',
          priority: avail === 0 ? 'critical' : 'high',
          title: 'Low Stock Alert',
          body: `${p.name} (${avail} left)`,
          href: '/admin/inventory',
          reference_type: 'product',
          reference_id: inv.product_id,
          reference_code: null,
          actor_name: p.name,
          actor_email: null,
          actor_phone: null,
          meta: { available: avail },
          read_at: null,
          archived_at: null,
          created_at: inv.updated_at || new Date().toISOString(),
          isSynthetic: true,
        })
      }
    }
  } catch {
    // Non-fatal fallback
  }

  return alerts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 20)
}

export function useAdminNotifications(): UseAdminNotificationsReturn {
  const [notifications, setNotifications] = useState<AdminNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [localReads, setLocalReads] = useState<Set<string>>(() => loadIdSet(LOCAL_READ_KEY))
  const [localArchives, setLocalArchives] = useState<Set<string>>(() => loadIdSet(LOCAL_ARCHIVE_KEY))
  const channelRef = useRef<RealtimeChannel | null>(null)
  const mountedRef = useRef(true)

  const fetchNotifications = useCallback(async () => {
    const supabase = getSupabase()
    if (!supabase) {
      setError('Database not configured')
      setLoading(false)
      return
    }
    try {
      const { data, error: err } = await supabase
        .from('admin_notifications')
        .select('*')
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .limit(100)

      const dbRows = (err ? [] : (data ?? [])) as AdminNotification[]
      const existingRefs = new Set(
        dbRows
          .filter((n) => n.reference_type && n.reference_id)
          .map((n) => `${n.reference_type}:${n.reference_id}`),
      )

      const liveAlerts = dbRows.length < 5 ? await buildLiveOperationalAlerts(existingRefs) : []
      const merged = [...dbRows, ...liveAlerts].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )

      if (mountedRef.current) {
        setNotifications(merged)
        setError(err && merged.length === 0 ? err.message : null)
      }
    } catch (err: any) {
      if (mountedRef.current) setError(err.message)
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [])

  const markAsRead = async (id: string) => {
    const now = new Date().toISOString()
    setLocalReads((prev) => {
      const next = new Set(prev)
      next.add(id)
      saveIdSet(LOCAL_READ_KEY, next)
      return next
    })
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read_at: n.read_at || now } : n)))

    const target = notifications.find((n) => n.id === id)
    if (!target || target.isSynthetic) return

    const supabase = getSupabase()
    if (!supabase) return
    try {
      await supabase.from('admin_notifications').update({ read_at: now }).eq('id', id)
    } catch {
      // Keep local read state so the UI never gets stuck unread
    }
  }

  const markAllAsRead = async () => {
    const now = new Date().toISOString()
    setLocalReads((prev) => {
      const next = new Set(prev)
      notifications.forEach((n) => next.add(n.id))
      saveIdSet(LOCAL_READ_KEY, next)
      return next
    })
    setNotifications((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })))

    const supabase = getSupabase()
    if (!supabase) return
    try {
      await supabase
        .from('admin_notifications')
        .update({ read_at: now })
        .is('read_at', null)
        .is('archived_at', null)
    } catch {
      // Keep local read state
    }
  }

  const archive = async (id: string) => {
    const now = new Date().toISOString()
    setLocalArchives((prev) => {
      const next = new Set(prev)
      next.add(id)
      saveIdSet(LOCAL_ARCHIVE_KEY, next)
      return next
    })
    setNotifications((prev) => prev.filter((n) => n.id !== id))

    const target = notifications.find((n) => n.id === id)
    if (!target || target.isSynthetic) return

    const supabase = getSupabase()
    if (!supabase) return
    try {
      await supabase.from('admin_notifications').update({ archived_at: now }).eq('id', id)
    } catch {
      // Keep local archive state
    }
  }

  useEffect(() => {
    mountedRef.current = true
    void fetchNotifications()

    const timer = setInterval(fetchNotifications, 45000)

    const supabase = getSupabase()
    if (!supabase) return () => { mountedRef.current = false; clearInterval(timer) }

    const channel = supabase
      .channel('admin_notifications_realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'admin_notifications' },
        (payload) => {
          if (!mountedRef.current) return
          const newNotif = payload.new as AdminNotification
          setNotifications((prev) => {
            if (prev.some((n) => n.id === newNotif.id)) return prev
            return [newNotif, ...prev].slice(0, 100)
          })
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'admin_notifications' },
        (payload) => {
          if (!mountedRef.current) return
          const updated = payload.new as AdminNotification
          setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)))
        },
      )
      .subscribe()

    channelRef.current = channel

    return () => {
      mountedRef.current = false
      clearInterval(timer)
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [fetchNotifications])

  const effectiveNotifications = useMemo(
    () =>
      notifications
        .filter((n) => !n.archived_at && !localArchives.has(n.id))
        .map((n) => (n.read_at || !localReads.has(n.id) ? n : { ...n, read_at: 'read' })),
    [notifications, localReads, localArchives],
  )

  const unreadCount = useMemo(
    () => effectiveNotifications.filter((n) => !n.read_at).length,
    [effectiveNotifications],
  )

  return {
    notifications: effectiveNotifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    archive,
    refetch: fetchNotifications,
  }
}

export function useNotificationSound() {
  const { user } = useAuthStore()
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase || !user) return
    ;(async () => {
      try {
        const { data } = await supabase
          .from('admin_notification_preferences')
          .select('sound_enabled')
          .eq('user_id', user.id)
          .maybeSingle()
        if (data) setEnabled(data.sound_enabled)
      } catch {
        // ignore
      }
    })()
  }, [user])

  const play = useCallback(() => {
    if (!enabled) return
    try {
      const audio = new Audio('/sounds/notification.mp3')
      audio.volume = 0.3
      audio.play().catch(() => {})
    } catch {
      // ignore
    }
  }, [enabled])

  return { enabled, setEnabled, play }
}
