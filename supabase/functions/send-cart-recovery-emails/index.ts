import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { renderEmailShell, esc, kes } from '../_shared/templates.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Recovery email service is unavailable.' }, 503)
  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

  // Fetch active abandoned carts with customer email and cart details.
  const { data: abandoned, error: abErr } = await service
    .from('abandoned_carts')
    .select(`
      id, cart_id, customer_id, subtotal, item_count, recovery_email_sent,
      carts ( id, user_id ),
      customers ( id, full_name, email, phone )
    `)
    .eq('status', 'active')
    .eq('recovery_email_sent', false)
    .limit(50)
  if (abErr) return json({ error: abErr.message }, 500)
  if (!abandoned || abandoned.length === 0) return json({ sent: 0, queued: 0 })

  let queued = 0
  const now = new Date().toISOString()

  for (const ac of abandoned as Array<{
    id: string; cart_id: string; customer_id: string | null; subtotal: number; item_count: number
    carts?: { id: string; user_id: string | null } | null
    customers?: { full_name: string | null; email: string | null; phone: string | null } | null
  }>) {
    const customer = ac.customers
    const email = customer?.email
    if (!email) continue

    const idempKey = `cart_recovery/${ac.cart_id}`
    // Idempotency: skip if an outbox row already exists for this cart recovery.
    const { data: existing } = await service.from('email_outbox')
      .select('id, status')
      .eq('idempotency_key', idempKey)
      .maybeSingle()
    if (existing) continue

    const customerName = customer?.full_name || 'there'
    const subject = `Hi ${esc(customerName)}, complete your OREMITECH order`
    const itemsHtml = `
      <p>You left <strong>${ac.item_count}</strong> item${ac.item_count !== 1 ? 's' : ''} in your cart.</p>
      <p><strong>Cart value:</strong> ${kes(ac.subtotal)}</p>
    `
    const html = renderEmailShell({
      title: 'Complete your order',
      bodyHtml: `
        ${itemsHtml}
        <p>Your items are still waiting. Complete your checkout before they sell out.</p>
      `,
      ctaUrl: `${siteUrl}/cart`,
      ctaLabel: 'View my cart',
      footerNote: 'If you did not add these items, you can safely ignore this email.',
    })

    const { error: insertErr } = await service.from('email_outbox').insert({
      recipient: email,
      subject,
      template: 'cart_recovery',
      status: 'queued',
      attempts: 0,
      idempotency_key: idempKey,
      meta: {
        cart_id: ac.cart_id,
        customer_id: ac.customer_id,
        cart_item_count: ac.item_count,
        cart_subtotal: ac.subtotal,
      },
    })
    if (insertErr) {
      console.error(`Failed to queue recovery for cart ${ac.cart_id}:`, insertErr.message)
      continue
    }

    // Mark the abandoned cart as recovery email sent.
    await service.from('abandoned_carts')
      .update({ recovery_email_sent: true, recovery_email_sent_at: now, updated_at: now })
      .eq('id', ac.id)

    queued++
  }

  return json({ sent: 0, queued })
})
