import type { InvoiceView } from '@/components/invoice/InvoiceDocument'

function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

function decodeHtmlEntities(text: string): string {
  const textarea = document.createElement('textarea')
  textarea.innerHTML = text
  return textarea.value
}

function safeText(text: string): string {
  const decoded = decodeHtmlEntities(text)
  const div = document.createElement('div')
  div.textContent = decoded
  return div.innerHTML
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function formatKenyanPhone(raw: string): string {
  const d = String(raw || '').replace(/\D/g, '')
  if (/^254\d{9}$/.test(d)) return `+254 ${d.slice(3, 6)} ${d.slice(6, 9)}`
  if (/^0\d{9}$/.test(d)) return `+254 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
  return raw
}

function formatKES(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function methodLabel(method?: string): string {
  if (method === 'mpesa_paybill') return 'M-PESA'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  return (method || '').replace(/_/g, ' ') || '—'
}

function dateLabel(value?: string | null): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(new Date(value))
}

export function printInvoice(view: InvoiceView & { isProforma?: boolean }): void {
  const printWindow = window.open('', '_blank', 'width=800,height=600')
  if (!printWindow) {
    alert('Please allow pop-ups to print/save the invoice.')
    return
  }

  const paid = view.paymentStatus === 'paid'
  const isProforma = view.isProforma || view.paymentStatus === 'pending'

  const today = new Date()
  const dateStr = today.toISOString().split('T')[0].replace(/-/g, '-')
  const pdfTitle = `${safeText(view.business.name)}-Invoice-${dateStr}`

  const customerName = toTitleCase(view.customer.name || 'Customer')
  const customerPhone = view.customer.phone ? formatKenyanPhone(view.customer.phone) : '—'
  const customerAddress = view.customer.deliveryAddress || view.customer.billingAddress || '—'

  const paymentStatusLabel = paid ? 'PAID' : 'PENDING'
  const amountPaid = paid ? (view.amountPaid ?? view.total) : 0
  const balanceDue = paid ? 0 : (view.balance ?? view.total)

  const itemsRows = view.items.map((it, i) => `
    <tr class="${i % 2 ? 'bg-[#f5f7fa]' : ''}">
      <td class="border-b border-[#e5eeeb] px-3 py-2 font-semibold">
        ${safeText(it.name)}${it.model ? ` <span class="text-[#58716a]">(${safeText(it.model)})</span>` : ''}
      </td>
      <td class="border-b border-[#e5eeeb] px-3 py-2 text-right">${it.quantity}</td>
      <td class="border-b border-[#e5eeeb] px-3 py-2 text-right invoice-print-money">${formatKES(it.unitPrice)}</td>
      <td class="border-b border-[#e5eeeb] px-3 py-2 text-right font-bold invoice-print-money">${formatKES(it.lineTotal)}</td>
    </tr>
  `).join('')

  const invoiceHtml = `
    <article class="invoice-doc mx-auto w-full max-w-[820px] bg-white text-[#101d38] shadow-sm print:max-w-none print:shadow-none" style="font-family: system-ui, -apple-system, sans-serif;">
      <header class="flex items-start justify-between gap-4 bg-[#101d38] px-8 py-7 text-white print:px-8 invoice-print-header">
        <div class="flex items-center gap-3">
          <div class="relative flex items-center justify-center" style="width: 48px; height: 48px;">
            <svg viewBox="0 0 32 32" class="h-12 w-12" role="img" aria-label="OREMITECH">
              <rect width="32" height="32" rx="7" fill="#101820" />
              <path d="M10 22V10h4v12z" fill="#087BFF" />
              <path d="M18 10l6 12h-4.5L15 13z" fill="#00C8E8" />
            </svg>
          </div>
          <div>
            <p class="font-display text-xl font-black tracking-tight">${safeText(view.business.name)}</p>
            <p class="text-[10px] text-slate-300">${safeText(view.business.website)}</p>
          </div>
        </div>
        <div class="text-right">
          <p class="font-display text-2xl font-black tracking-wide invoice-print-title">INVOICE</p>
          <p class="text-[11px] text-slate-300">${safeText(view.invoiceNumber)}</p>
        </div>
      </header>

      <div class="border-b border-[#e5eeeb] px-8 py-3 invoice-print-date">
        <p class="text-sm font-semibold text-[#101d38]">Invoice date: ${dateLabel(view.issuedAt)}</p>
      </div>

      <div class="border-b border-[#e5eeeb] px-8 py-5 invoice-print-parties">
        <p class="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">CUSTOMER</p>
        <p class="mt-1 font-bold">${safeText(customerName)}</p>
        ${view.customer.email ? `<p class="text-[#58716a]">${safeText(view.customer.email)}</p>` : ''}
        ${view.customer.phone ? `<p class="text-[#58716a]">${safeText(customerPhone)}</p>` : ''}
        <p class="mt-1 text-[#58716a]">${safeText(customerAddress)}</p>
      </div>

      <div class="px-8 py-5 invoice-print-table">
        <table class="w-full border-collapse text-sm" style="table-layout: fixed;">
          <thead>
            <tr class="bg-[#101d38] text-white">
              <th class="px-3 py-2 text-left font-bold" style="width: 45%">PRODUCT</th>
              <th class="px-3 py-2 text-right font-bold" style="width: 10%">QTY</th>
              <th class="px-3 py-2 text-right font-bold" style="width: 20%">UNIT PRICE</th>
              <th class="px-3 py-2 text-right font-bold" style="width: 25%">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <div class="ml-auto mt-5 max-w-xs space-y-1.5 text-sm invoice-print-totals">
          <div class="flex justify-between"><span class="text-[#58716a]">Subtotal</span><span class="font-semibold">${formatKES(view.subtotal)}</span></div>
          <div class="flex justify-between"><span class="text-[#58716a]">Delivery</span><span class="font-semibold">${formatKES(view.deliveryFee)}</span></div>
          <div class="flex justify-between border-t border-[#e5eeeb] pt-2 text-base font-extrabold"><span>Grand total</span><span class="text-[#1674e8]">${formatKES(view.total)}</span></div>
        </div>
      </div>

      <div class="border-t border-[#e5eeeb] px-8 py-4 text-sm invoice-print-payment">
        <p class="text-[10px] font-extrabold uppercase tracking-wide text-[#1674e8]">PAYMENT</p>
        <p class="mt-1">Method: ${methodLabel(view.payment.method)} · Status: ${paymentStatusLabel}</p>
        <div class="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div>
            <p class="text-[#58716a]">Amount paid</p>
            <p class="font-semibold">${formatKES(amountPaid)}</p>
          </div>
          <div>
            <p class="text-[#58716a]">Balance due</p>
            <p class="font-semibold ${balanceDue > 0 ? 'text-[#b45309]' : 'text-[#16a34a]'}">${formatKES(balanceDue)}</p>
          </div>
        </div>
        ${paid && view.payment.reference ? `<p class="mt-1 text-[#58716a]">Transaction reference: ${safeText(view.payment.reference)}</p>` : ''}
      </div>

      <footer class="border-t border-[#e5eeeb] bg-[#f5f7fa] px-8 py-4 text-[10px] text-[#58716a] invoice-print-footer">
        <p>${safeText(view.business.name)}${view.business.location ? ` · ${safeText(view.business.location)}` : ''}${view.business.email ? ` · ${safeText(view.business.email)}` : ''}${view.business.phone ? ` · ${safeText(view.business.phone)}` : ''}</p>
      </footer>
    </article>
  `

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${pdfTitle}</title>
  <style>
    @media print {
      @page {
        margin: 12mm 15mm;
        size: A4 portrait;
      }
      body {
        margin: 0;
        padding: 0;
        background: white;
        color: #101828;
        font-size: 10.5pt;
        line-height: 1.4;
      }
      .invoice-doc {
        max-width: none;
        margin: 0;
        padding: 0;
        box-shadow: none;
        border: none;
      }
      .invoice-doc header {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        background: #101d38 !important;
        color: white !important;
        page-break-after: avoid;
        page-break-inside: avoid;
      }
      .invoice-doc header svg {
        display: block;
      }
      .invoice-print-title {
        color: white !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .invoice-doc > div.border-b,
      .invoice-print-info {
        page-break-inside: avoid;
      }
      .invoice-doc .grid,
      .invoice-print-parties {
        page-break-inside: avoid;
      }
      .invoice-print-parties > div {
        page-break-inside: avoid;
      }
      .invoice-doc table,
      .invoice-print-table {
        page-break-inside: auto;
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
      }
      .invoice-doc thead,
      .invoice-print-table thead {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        background: #101d38 !important;
        color: white !important;
        display: table-header-group;
      }
      .invoice-doc th,
      .invoice-print-table th {
        border-bottom: 1px solid #e5eeeb;
      }
      .invoice-doc tbody tr,
      .invoice-print-table tbody tr {
        page-break-inside: avoid;
      }
      .invoice-doc td,
      .invoice-print-table td {
        border-bottom: 1px solid #e5eeeb;
      }
      .invoice-print-money {
        white-space: nowrap;
        text-align: right;
      }
      .invoice-print-totals {
        page-break-inside: avoid;
      }
      .invoice-print-payment {
        page-break-inside: avoid;
      }
      .invoice-doc footer,
      .invoice-print-footer {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        background: #f5f7fa !important;
        color: #58716a !important;
        border-top: 1px solid #e5eeeb;
        page-break-inside: avoid;
      }
      a[href]::after {
        content: '';
      }
    }
    .invoice-doc {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .invoice-doc td:last-child,
    .invoice-doc td:nth-last-child(2) {
      white-space: nowrap;
    }
    .invoice-doc tbody tr {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <div id="invoice-root">${invoiceHtml}</div>
  <script>
    window.onload = function() {
      // Small delay to ensure content is fully rendered before printing
      setTimeout(function() {
        window.print();
        // Do not auto-close - let user save as PDF or close manually
      }, 300);
    };
  <\/script>
</body>
</html>
  `

  printWindow.document.write(html)
  printWindow.document.close()
}