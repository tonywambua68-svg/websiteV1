import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// Secrets (never exposed to the client):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json',
}

interface PushRow {
  id: string
  category: string
  priority: string
  title: string
  body: string
  href: string | null
}

// Categories the owner wants by default; per-owner opt-out is in business_settings.
const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, normal: 2, low: 3 }

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
    const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@oremitech.co.ke'
    if (!supabaseUrl || !serviceKey) throw new Error('Push dispatch is not configured')
    if (!vapidPublic || !vapidPrivate) throw new Error('VAPID keys are not configured')

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Optional body: explicit notification ids; otherwise dispatch unseen rows.
    let body: { ids?: string[]; notification?: PushRow } = {}
    try { body = await req.json() } catch { /* empty body */ }

    let rows: PushRow[]
    if (body.notification?.id) {
      rows = [body.notification]
    } else if (body.ids && body.ids.length) {
      const { data } = await supabase.from('admin_notifications').select('id,category,priority,title,body,href').in('id', body.ids)
      rows = (data ?? []) as PushRow[]
    } else {
      // Fallback: most recent unread, non-archived notifications (last 20).
      const { data } = await supabase
        .from('admin_notifications')
        .select('id,category,priority,title,body,href')
        .is('read_at', null)
        .is('archived_at', null)
        .order('created_at', { ascending: false })
        .limit(20)
      rows = (data ?? []) as PushRow[]
    }

    if (!rows.length) return new Response(JSON.stringify({ sent: 0, pruned: 0 }), { headers: corsHeaders })

    // Owner/manager preferences (opt-out categories). Missing = all enabled.
    const { data: prefRows } = await supabase.from('business_settings').select('key,value')
    const prefMap = new Map<string, string>((prefRows ?? []).map((r: any) => [r.key, r.value]))
    const disabled = new Set<string>(
      (prefMap.get('push_disabled_categories') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    const pushEnabled = prefMap.get('push_enabled') !== 'false'

    // Active subscriptions for owner + manager staff only (no customer data).
    const { data: staff } = await supabase.from('profiles').select('id').in('role', ['owner', 'manager'])
    const staffIds = (staff ?? []).map((s: any) => s.id)
    if (!pushEnabled || !staffIds.length) {
      return new Response(JSON.stringify({ sent: 0, pruned: 0, reason: 'disabled' }), { headers: corsHeaders })
    }

    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('id,endpoint,p256dh,auth,user_id')
      .in('user_id', staffIds)
      .eq('is_active', true)
    const subscriptions = subs ?? []

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate)

    let sent = 0
    const toPrune: string[] = []
    const seen = new Set<string>()

    for (const n of rows) {
      if (disabled.has(n.category)) continue
      const dedupeKey = `${n.id}`
      if (seen.has(dedupeKey)) continue // duplicate prevention within batch
      seen.add(dedupeKey)

      const payload = JSON.stringify({
        id: n.id,
        title: n.title,
        body: n.body,
        href: n.href || '/admin',
        priority: n.priority,
        tag: `oremitech-${n.id}`,
        icon: '/logo.svg?v=5',
      })

      for (const s of subscriptions) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 3600, urgency: n.priority === 'critical' ? 'high' : 'normal' },
          )
          sent += 1
        } catch (err: any) {
          // 404/410 => subscription gone => prune.
          if (err?.statusCode === 404 || err?.statusCode === 410) toPrune.push(s.id)
        }
      }
    }

    if (toPrune.length) {
      await supabase.from('push_subscriptions').delete().in('id', toPrune)
    }

    // Opportunistic stale cleanup.
    try { await supabase.rpc('prune_push_subscriptions') } catch { /* best-effort */ }

    return new Response(JSON.stringify({ sent, pruned: toPrune.length }), { headers: corsHeaders })
  } catch (e) {
    // Log detail server-side only (never in the response).
    try { console.error('dispatch-push error:', e?.message, e?.stack) } catch { /* ignore */ }
    return new Response(JSON.stringify({ error: 'Push dispatch failed' }), { status: 500, headers: corsHeaders })
  }
})