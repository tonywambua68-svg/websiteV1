import { getSupabase } from '@/lib/supabase'

export interface InvoiceRequest {
  order_id?: string
  order_number?: string
  invoice_number?: string
  phone?: string
}

export interface InvoiceRecord {
  id: string
  invoice_number: string
  order_id: string
  status: string
  payment_status: string
  currency: string
  total: number | string
  amount_paid: number | string
  balance: number | string
  issued_at: string
  paid_at?: string | null
  pdf_path?: string | null
}

export interface InvoiceResult {
  invoice: InvoiceRecord
  download_url: string | null
}

/** Ask the server to generate (or fetch) the immutable invoice for an order. */
export async function requestInvoice(opts: InvoiceRequest): Promise<InvoiceResult> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Invoice service is temporarily unavailable.')
  const { data, error } = await supabase.functions.invoke('generate-invoice', { body: opts })
  if (error) throw new Error(error.message || 'The invoice could not be generated.')
  if ((data as any)?.error) throw new Error((data as any).error)
  return data as InvoiceResult
}

/** Open the secure, time-limited PDF download in a new tab. */
export function openInvoiceDownload(result: InvoiceResult) {
  if (!result.download_url) throw new Error('The invoice download link is not ready yet.')
  window.open(result.download_url, '_blank', 'noopener')
}