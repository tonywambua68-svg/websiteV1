import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { generateInvoiceForOrder } from '../_shared/invoice.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const normalizePhone = (raw: string) => {
  const d = String(raw || '').replace(/\D/g, '')
  if (/^254\d{9}$/.test(d)) return d
  if (/^0\d{9}$/.test(d)) return `254${d.slice(1)}`
  return d
}


serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')
  if (!supabaseUrl || !serviceKey) return json({ error: 'Invoice service is unavailable.' }, 503)
  const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  let body: Record<string, unknown> = {}
  try { body = await request.json() } catch { body = {} }

  try {
    const orderId = typeof body.order_id === 'string' ? body.order_id : null
    const invoiceNumber = typeof body.invoice_number === 'string' ? String(body.invoice_number).trim() : ''
    const orderNumber = typeof body.order_number === 'string' ? String(body.order_number).trim().toUpperCase() : ''
    const phone = normalizePhone(String(body.phone || ''))

    // Authorization: staff (owner/manager) by JWT, the owning customer by JWT,
    // or a guest with matching order number + phone.
    let staff = false
    let userId: string | null = null
    let userEmail: string | null = null
    const authHeader = request.headers.get('Authorization') || ''
    const token = authHeader.replace(/^Bearer\s+/i, '')
    if (token && anonKey) {
      const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } })
      const { data: authData } = await authClient.auth.getUser(token)
      if (authData.user) {
        userId = authData.user.id
        const { data: profile } = await service.from('profiles').select('role, email').eq('id', authData.user.id).maybeSingle()
        userEmail = profile?.email ?? authData.user.email ?? null
        staff = !!profile && ['owner', 'manager'].includes(profile.role)
      }
    }

    let order: any = null
    if (invoiceNumber) {
      // Stable-route resolution: look up the invoice, then authorize by staff,
      // owning customer (JWT), or guest phone matching the invoice's guest phone.
      const { data: inv } = await service.from('invoices').select('order_id, guest_phone').eq('invoice_number', invoiceNumber).maybeSingle()
      if (inv) {
        if (staff) {
          const { data } = await service.from('orders').select('*').eq('id', inv.order_id).maybeSingle()
          order = data
        } else if (userId) {
          const { data } = await service.from('orders').select('*').eq('id', inv.order_id).maybeSingle()
          if (data && (data.customer_id === userId || (userEmail && data.guest_email && data.guest_email === userEmail))) order = data
        } else if (phone && inv.guest_phone === phone) {
          const { data } = await service.from('orders').select('*').eq('id', inv.order_id).maybeSingle()
          order = data
        }
      }
    } else if (orderId && staff) {
      const { data } = await service.from('orders').select('*').eq('id', orderId).maybeSingle()
      order = data
    } else if (orderId && userId) {
      const { data } = await service.from('orders').select('*').eq('id', orderId).maybeSingle()
      if (data && (data.customer_id === userId || (userEmail && data.guest_email && data.guest_email === userEmail))) order = data
    } else if (orderNumber && phone) {
      const { data } = await service.from('orders').select('*').eq('order_number', orderNumber).eq('guest_phone', phone).maybeSingle()
      order = data
    }
    if (!order) return json({ error: 'Invoice access denied or order not found.' }, 404)

    const invoice = await generateInvoiceForOrder(service, siteUrl, order)
    const filename = `${invoice.invoice_number}.pdf`
    const { data: signed } = await service.storage.from('invoices').createSignedUrl(invoice.pdf_path || filename, 120, { download: filename })
    return json({ invoice, download_url: signed?.signedUrl ?? null })
  } catch (err) {
    return json({ error: (err as Error).message || 'Invoice could not be generated.' }, 500)
  }
})