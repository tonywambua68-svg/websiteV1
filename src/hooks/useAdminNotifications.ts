import { useEffect, useRef, useState, useCallback } from 'react'
import { getSupabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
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

export function useAdminNotifications(): UseAdminNotificationsReturn {
  const { user } = useAuthStore()
  const [notifications, setNotifications] = useState<AdminNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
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
      if (err) throw err
      if (mountedRef.current) {
        setNotifications((data ?? []) as AdminNotification[])
        setError(null)
      }
    } catch (err: any) {
      if (mountedRef.current) setError(err.message)
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [])

  const markAsRead = async (id: string) => {
    const supabase = getSupabase()
    if (!supabase) return
    const now = new Date().toISOString()
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: now } : n))
    )
    await supabase.from('admin_notifications').update({ read_at: now }).eq('id', id)
  }

  const markAllAsRead = async () => {
    const supabase = getSupabase()
    if (!supabase) return
    const now = new Date().toISOString()
    setNotifications((prev) =>
      prev.map((n) => (n.read_at ? n : { ...n, read_at: now }))
    )
    await supabase
      .from('admin_notifications')
      .update({ read_at: now })
      .is('read_at', null)
      .is('archived_at', null)
  }

  const archive = async (id: string) => {
    const supabase = getSupabase()
    if (!supabase) return
    const now = new Date().toISOString()
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, archived_at: now } : n))
    )
    await supabase.from('admin_notifications').update({ archived_at: now }).eq('id', id)
  }

  useEffect(() => {
    mountedRef.current = true
    void fetchNotifications()

    // Refresh notifications every 60 seconds
    const timer = setInterval(fetchNotifications, 60000)

    const supabase = getSupabase()
    if (!supabase) return

    // Subscribe to realtime notifications via postgres_changes
    const channel = supabase
      .channel('admin_notifications_realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'admin_notifications',
        },
        (payload) => {
          if (!mountedRef.current) return
          const newNotif = payload.new as AdminNotification
          setNotifications((prev) => {
            if (prev.some((n) => n.id === newNotif.id)) return prev
            return [newNotif, ...prev].slice(0, 100)
          })
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'admin_notifications',
        },
        (payload) => {
          if (!mountedRef.current) return
          const updated = payload.new as AdminNotification
          setNotifications((prev) =>
            prev.map((n) => (n.id === updated.id ? updated : n))
          )
        }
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

  const unreadCount = notifications.filter((n) => !n.read_at).length

  return {
    notifications,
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
    supabase
      .from('admin_notification_preferences')
      .select('sound_enabled')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setEnabled(data.sound_enabled)
      })
  }, [user])

  const play = useCallback(() => {
    if (!enabled) return
    try {
      const audio = new Audio('/sounds/notification.mp3')
      audio.volume = 0.3
      audio.play().catch(() => {})
    } catch {}
  }, [enabled])

  return { enabled, setEnabled, play }
}