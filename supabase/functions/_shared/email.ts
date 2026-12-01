// Provider-agnostic transactional email sender for OREMITECH edge functions.
// Switch providers with the EMAIL_PROVIDER secret — no code changes required.
//
// Supported EMAIL_PROVIDER values: resend | sendgrid | mailgun | postmark | generic
// Required secrets per provider (all server-side):
//   resend:    RESEND_API_KEY
//   sendgrid:  SENDGRID_API_KEY
//   mailgun:   MAILGUN_API_KEY, MAILGUN_DOMAIN
//   postmark:  POSTMARK_SERVER_TOKEN
//   generic:   EMAIL_WEBHOOK_URL (optional EMAIL_WEBHOOK_TOKEN)

export type SenderIdentityKey = 'orders' | 'support' | 'updates'

export const SENDER_IDENTITIES: Record<SenderIdentityKey, { name: string; email: string; formatted: string }> = {
  orders: {
    name: 'OREMITECH Orders',
    email: 'orders@mail.oremitech.co.ke',
    formatted: 'OREMITECH Orders <orders@mail.oremitech.co.ke>',
  },
  support: {
    name: 'OREMITECH Support',
    email: 'support@mail.oremitech.co.ke',
    formatted: 'OREMITECH Support <support@mail.oremitech.co.ke>',
  },
  updates: {
    name: 'OREMITECH Updates',
    email: 'updates@mail.oremitech.co.ke',
    formatted: 'OREMITECH Updates <updates@mail.oremitech.co.ke>',
  },
}

export const DEFAULT_SUPPORT_CONTACT_EMAIL = 'oremitechsolutions@gmail.com'

export interface EmailMessage {
  to: string
  subject: string
  html: string
  from?: string
  senderIdentity?: SenderIdentityKey
  replyTo?: string
  idempotencyKey?: string
  headers?: Record<string, string>
  tags?: Array<{ name: string; value: string }>
  /** Resend hosted template id/alias. When set, html is not sent to Resend. */
  templateId?: string
  /** Hosted-template variables (uppercase keys, no reserved names). */
  variables?: Record<string, string | number>
  /** File attachments (e.g. generated invoice PDF). */
  attachments?: Array<{ filename: string; contentBase64: string; contentType?: string }>
}

export interface EmailResult {
  ok: boolean
  provider: string
  id?: string
  status?: number
  permanent?: boolean
  error?: string
}

export function resolveSender(identity?: string, explicitFrom?: string): {
  identity: SenderIdentityKey
  email: string
  formatted: string
} {
  if (identity === 'orders' || identity === 'support' || identity === 'updates') {
    return { identity, ...SENDER_IDENTITIES[identity] }
  }
  const fallback = explicitFrom || Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM_EMAIL') || SENDER_IDENTITIES.orders.formatted
  const match = fallback.match(/<([^>]+)>/)
  const email = (match ? match[1] : fallback).trim()
  const inferred: SenderIdentityKey = email.startsWith('updates@')
    ? 'updates'
    : email.startsWith('support@')
    ? 'support'
    : 'orders'
  return { identity: inferred, email, formatted: fallback }
}

export function defaultReplyTo(explicit?: string): string {
  return explicit || Deno.env.get('SUPPORT_CONTACT_EMAIL') || DEFAULT_SUPPORT_CONTACT_EMAIL
}

function sanitizeTagValue(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) || 'general'
}

function base64ToBytes(b64: string): number[] {
  const clean = b64.replace(/\s+/g, '')
  const binary = atob(clean)
  const bytes = new Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function viaResend(msg: EmailMessage, from: string, replyTo: string): Promise<EmailResult> {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return { ok: false, provider: 'resend', error: 'RESEND_API_KEY is not set.' }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  }
  if (msg.idempotencyKey) headers['Idempotency-Key'] = msg.idempotencyKey

  const payload: Record<string, unknown> = {
    from,
    to: [msg.to],
    subject: msg.subject,
  }
  // Resend hosted template: template is mutually exclusive with html/text/react.
  if (msg.templateId) {
    payload.template = { id: msg.templateId, variables: msg.variables || {} }
    if (replyTo) payload.reply_to = replyTo
  } else {
    payload.html = msg.html
    if (replyTo) payload.reply_to = replyTo
  }
  if (msg.headers && Object.keys(msg.headers).length > 0) {
    payload.headers = msg.headers
  }
  if (msg.attachments && msg.attachments.length > 0) {
    payload.attachments = msg.attachments.map((a) => ({
      filename: a.filename,
      content: base64ToBytes(a.contentBase64),
      content_type: a.contentType || 'application/octet-stream',
    }))
  }
  if (msg.tags && msg.tags.length > 0) {
    payload.tags = msg.tags.map((t) => ({ name: sanitizeTagValue(t.name), value: sanitizeTagValue(t.value) }))
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const reason = typeof data?.message === 'string' && data.message ? `: ${data.message}` : ''
    const permanent = res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 408
    return {
      ok: false,
      provider: 'resend',
      status: res.status,
      permanent,
      error: `Resend rejected the email (${res.status})${reason}`,
    }
  }
  return { ok: true, provider: 'resend', id: data?.id }
}

async function viaSendGrid(msg: EmailMessage, from: string, replyTo: string): Promise<EmailResult> {
  const key = Deno.env.get('SENDGRID_API_KEY')
  if (!key) return { ok: false, provider: 'sendgrid', error: 'SENDGRID_API_KEY is not set.' }
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: msg.to }] }],
      from: { email: from },
      subject: msg.subject,
      content: [{ type: 'text/html', value: msg.html }],
      reply_to: { email: replyTo },
    }),
  })
  if (!res.ok) return { ok: false, provider: 'sendgrid', status: res.status, error: `SendGrid rejected the email (${res.status}).` }
  return { ok: true, provider: 'sendgrid', id: res.headers.get('X-Message-Id') || undefined }
}

async function viaMailgun(msg: EmailMessage, from: string, replyTo: string): Promise<EmailResult> {
  const key = Deno.env.get('MAILGUN_API_KEY')
  const domain = Deno.env.get('MAILGUN_DOMAIN')
  if (!key || !domain) return { ok: false, provider: 'mailgun', error: 'MAILGUN_API_KEY / MAILGUN_DOMAIN are not set.' }
  const form = new FormData()
  form.append('from', from)
  form.append('to', msg.to)
  form.append('subject', msg.subject)
  form.append('html', msg.html)
  form.append('h:Reply-To', replyTo)
  const res = await fetch(`https://api.mailgun.net/v3/${domain}/messages`, {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`api:${key}`)}` },
    body: form,
  })
  if (!res.ok) return { ok: false, provider: 'mailgun', status: res.status, error: `Mailgun rejected the email (${res.status}).` }
  const data = await res.json().catch(() => ({}))
  return { ok: true, provider: 'mailgun', id: data?.id }
}

async function viaPostmark(msg: EmailMessage, from: string, replyTo: string): Promise<EmailResult> {
  const token = Deno.env.get('POSTMARK_SERVER_TOKEN')
  if (!token) return { ok: false, provider: 'postmark', error: 'POSTMARK_SERVER_TOKEN is not set.' }
  const res = await fetch('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: { 'X-Postmark-Server-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ From: from, To: msg.to, Subject: msg.subject, HtmlBody: msg.html, ReplyTo: replyTo }),
  })
  if (!res.ok) return { ok: false, provider: 'postmark', status: res.status, error: `Postmark rejected the email (${res.status}).` }
  const data = await res.json().catch(() => ({}))
  return { ok: true, provider: 'postmark', id: data?.MessageID }
}

async function viaGeneric(msg: EmailMessage, from: string, replyTo: string): Promise<EmailResult> {
  const url = Deno.env.get('EMAIL_WEBHOOK_URL')
  if (!url) return { ok: false, provider: 'generic', error: 'EMAIL_WEBHOOK_URL is not set.' }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = Deno.env.get('EMAIL_WEBHOOK_TOKEN')
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ from, to: msg.to, subject: msg.subject, html: msg.html, replyTo, idempotencyKey: msg.idempotencyKey || null }),
  })
  if (!res.ok) return { ok: false, provider: 'generic', status: res.status, error: `Email webhook rejected the request (${res.status}).` }
  return { ok: true, provider: 'generic' }
}

/** Send an email through the configured provider. Never throws. */
export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  const provider = (Deno.env.get('EMAIL_PROVIDER') || 'resend').toLowerCase()
  const sender = resolveSender(msg.senderIdentity, msg.from)
  const replyTo = defaultReplyTo(msg.replyTo)
  if (!sender.formatted) return { ok: false, provider, error: 'No from address configured.' }
  try {
    switch (provider) {
      case 'sendgrid': return await viaSendGrid(msg, sender.formatted, replyTo)
      case 'mailgun': return await viaMailgun(msg, sender.formatted, replyTo)
      case 'postmark': return await viaPostmark(msg, sender.formatted, replyTo)
      case 'generic': return await viaGeneric(msg, sender.formatted, replyTo)
      case 'resend':
      default: return await viaResend(msg, sender.formatted, replyTo)
    }
  } catch (err) {
    return { ok: false, provider, error: (err as Error).message || 'Email send failed.' }
  }
}
