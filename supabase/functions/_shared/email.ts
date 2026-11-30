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
// Common: EMAIL_FROM (e.g. "OREMITECH <orders@verified-domain.co.ke>")

export interface EmailMessage {
  to: string
  subject: string
  html: string
  from?: string
  replyTo?: string
  idempotencyKey?: string
}

export interface EmailResult {
  ok: boolean
  provider: string
  id?: string
  error?: string
}

function fromAddress(explicit?: string): string {
  return explicit || Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM_EMAIL') || ''
}

async function viaResend(msg: EmailMessage, from: string): Promise<EmailResult> {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return { ok: false, provider: 'resend', error: 'RESEND_API_KEY is not set.' }
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  if (msg.idempotencyKey) headers['Idempotency-Key'] = msg.idempotencyKey
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, ...(msg.replyTo ? { reply_to: msg.replyTo } : {}) }),
  })
  if (!res.ok) return { ok: false, provider: 'resend', error: `Resend rejected the email (${res.status}).` }
  const data = await res.json().catch(() => ({}))
  return { ok: true, provider: 'resend', id: data?.id }
}

async function viaSendGrid(msg: EmailMessage, from: string): Promise<EmailResult> {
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
      ...(msg.replyTo ? { reply_to: { email: msg.replyTo } } : {}),
    }),
  })
  if (!res.ok) return { ok: false, provider: 'sendgrid', error: `SendGrid rejected the email (${res.status}).` }
  return { ok: true, provider: 'sendgrid', id: res.headers.get('X-Message-Id') || undefined }
}

async function viaMailgun(msg: EmailMessage, from: string): Promise<EmailResult> {
  const key = Deno.env.get('MAILGUN_API_KEY')
  const domain = Deno.env.get('MAILGUN_DOMAIN')
  if (!key || !domain) return { ok: false, provider: 'mailgun', error: 'MAILGUN_API_KEY / MAILGUN_DOMAIN are not set.' }
  const form = new FormData()
  form.append('from', from)
  form.append('to', msg.to)
  form.append('subject', msg.subject)
  form.append('html', msg.html)
  if (msg.replyTo) form.append('h:Reply-To', msg.replyTo)
  const res = await fetch(`https://api.mailgun.net/v3/${domain}/messages`, {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`api:${key}`)}` },
    body: form,
  })
  if (!res.ok) return { ok: false, provider: 'mailgun', error: `Mailgun rejected the email (${res.status}).` }
  const data = await res.json().catch(() => ({}))
  return { ok: true, provider: 'mailgun', id: data?.id }
}

async function viaPostmark(msg: EmailMessage, from: string): Promise<EmailResult> {
  const token = Deno.env.get('POSTMARK_SERVER_TOKEN')
  if (!token) return { ok: false, provider: 'postmark', error: 'POSTMARK_SERVER_TOKEN is not set.' }
  const res = await fetch('https://api.postmarkapp.com/email', {
    method: 'POST',
    headers: { 'X-Postmark-Server-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ From: from, To: msg.to, Subject: msg.subject, HtmlBody: msg.html, ...(msg.replyTo ? { ReplyTo: msg.replyTo } : {}) }),
  })
  if (!res.ok) return { ok: false, provider: 'postmark', error: `Postmark rejected the email (${res.status}).` }
  const data = await res.json().catch(() => ({}))
  return { ok: true, provider: 'postmark', id: data?.MessageID }
}

async function viaGeneric(msg: EmailMessage, from: string): Promise<EmailResult> {
  const url = Deno.env.get('EMAIL_WEBHOOK_URL')
  if (!url) return { ok: false, provider: 'generic', error: 'EMAIL_WEBHOOK_URL is not set.' }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const token = Deno.env.get('EMAIL_WEBHOOK_TOKEN')
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ from, to: msg.to, subject: msg.subject, html: msg.html, replyTo: msg.replyTo || null, idempotencyKey: msg.idempotencyKey || null }),
  })
  if (!res.ok) return { ok: false, provider: 'generic', error: `Email webhook rejected the request (${res.status}).` }
  return { ok: true, provider: 'generic' }
}

/** Send an email through the configured provider. Never throws. */
export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  const provider = (Deno.env.get('EMAIL_PROVIDER') || 'resend').toLowerCase()
  const from = fromAddress(msg.from)
  if (!from) return { ok: false, provider, error: 'No from address configured (set EMAIL_FROM).' }
  try {
    switch (provider) {
      case 'sendgrid': return await viaSendGrid(msg, from)
      case 'mailgun': return await viaMailgun(msg, from)
      case 'postmark': return await viaPostmark(msg, from)
      case 'generic': return await viaGeneric(msg, from)
      case 'resend':
      default: return await viaResend(msg, from)
    }
  } catch (err) {
    return { ok: false, provider, error: (err as Error).message || 'Email send failed.' }
  }
}