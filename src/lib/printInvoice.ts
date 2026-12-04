import type { InvoiceView } from '@/components/invoice/InvoiceDocument'

function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

function formatKenyanPhone(raw: string): string {
  const d = String(raw || '').replace(/\D/g, '')
  if (/^254\d{9}$/.test(d)) return `+254 ${d.slice(3, 6)} ${d.slice(6, 9)}`
  if (/^0\d{9}$/.test(d)) return `+254 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
  return raw
}

function dateLabel(value?: string | null): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(new Date(value))
}

function methodLabel(method?: string): string {
  if (method === 'mpesa_paybill') return 'M-Pesa'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  if (method === 'card') return 'Card'
  return (method || '').replace(/_/g, ' ') || '—'
}

function formatKES(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

const LOGO_DATA_URI = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAzMiAzMiIgcm9sZT0iaW1nIiBhcmlhLWxhYmVsbGVkYnk9InRpdGxlIj4NCiAgPHRpdGxlIGlkPSJ0aXRsZT4T1JFTUlURUNIPC90aXRsZT4NCiAgPHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiByeD0iNyIgZmlsbD0iIzEwMTgyMCIgLz4NCiAgPHBhdGggZD0iTTEwIDIyVjEwaDR2MTJ6IiBmaWxsPSIjMDg3QkZGIiAvPg0KICA8cGF0aCBkPSJNMTggMTBsNiAxMmgtNC41TDE1IDEzeiIgZmlsbD0iIzAwQzhFOCIgLz4NCjwvc3ZnPg=='

const BUSINESS_NAME = 'OREMITECH'
const BUSINESS_WEBSITE = 'oremitech.co.ke'
const BUSINESS_EMAIL = 'support@oremitech.co.ke'
const BUSINESS_PHONE = '+254 143 198 930'
const BUSINESS_LOCATION = 'Nairobi, Kenya'

export function printInvoice(view: InvoiceView & { isProforma?: boolean }): void {
  const printWindow = window.open('', '_blank', 'width=800,height=600')
  if (!printWindow) {
    alert('Please allow pop-ups to print/save the invoice.')
    return
  }

  const paid = view.paymentStatus === 'paid'
  const isProforma = view.isProforma || view.paymentStatus === 'pending'

  const docTitle = paid ? 'TAX INVOICE / RECEIPT' : 'PROFORMA INVOICE'
  const statusLabel = paid ? 'PAID' : 'PENDING'
  const statusColor = paid ? '#16a34a' : '#f59e0b'
  const statusBg = paid ? '#DCFCE7' : '#FEF3C7'
  const statusTextColor = paid ? '#FFFFFF' : '#0A192F'
  const headerBg = isProforma ? '#FFFFFF' : '#0A192F'
  const headerColor = isProforma ? '#111827' : '#FFFFFF'
  const contactColor = isProforma ? '#4B5563' : '#94a3b8'
  const borderColor = isProforma ? '#D1D5DB' : '#1674E8'

  const invoiceNumber = view.invoiceNumber
  const invoiceDate = dateLabel(view.issuedAt)
  const customerName = view.customer.name || 'Customer'
  const customerEmail = view.customer.email || '—'
  const customerPhone = view.customer.phone ? formatKenyanPhone(view.customer.phone) : '—'
  const customerAddress = view.customer.deliveryAddress || view.customer.billingAddress || '—'
  const orderRef = view.orderNumber || '—'
  const paymentMethod = methodLabel(view.payment.method)
  const deliveryMethod = 'Door Delivery'
  const paymentStatusText = paid ? 'PAID' : 'PENDING'
  const paymentStatusColor = paid ? '#16a34a' : '#f59e0b'
  const amountPaid = paid ? (view.amountPaid ?? view.total) : 0
  const balanceDue = paid ? 0 : (view.balance ?? view.total)
  const balanceColor = balanceDue > 0 ? '#b45309' : '#16a34a'

  const itemsRows = view.items.map((it, i) => {
    const bg = i % 2 === 1 ? 'background:#F8FAFC;' : ''
    const initial = it.name.charAt(0).toUpperCase()
    const imageHtml = it.imageUrl
      ? `<img src="${escapeHtml(it.imageUrl)}" alt="${escapeHtml(it.name)}" style="width:32px;height:32px;object-fit:cover;border:1px solid #D1D5DB;border-radius:4px;" />`
      : `<div style="width:32px;height:32px;background:#F1F5F9;border:1px solid #D1D5DB;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:bold;color:#4B5563;">${initial}</div>`
    return `
      <tr style="${bg} border-bottom:1px solid #E5E7EB; page-break-inside:avoid;">
        <td style="padding:10px 12px; vertical-align:top;">
          <div style="display:flex; align-items:flex-start; gap:10px;">
            <div style="flex-shrink:0;">${imageHtml}</div>
            <div>
              <div style="font-weight:bold; color:#111827; font-size:12px;">${escapeHtml(it.name)}</div>
              ${it.model ? '<div style="font-size:10px; color:#6B7280; margin-top:1px;">' + escapeHtml(it.model) + '</div>' : ''}
            </div>
          </div>
        </td>
        <td style="padding:10px 12px; text-align:center; color:#111827; font-size:12px;">${it.quantity}</td>
        <td style="padding:10px 12px; text-align:right; font-weight:bold; color:#111827; white-space:nowrap; font-size:12px;">${formatKES(it.unitPrice)}</td>
        <td style="padding:10px 12px; text-align:right; font-weight:bold; color:#111827; white-space:nowrap; font-size:12px;">${formatKES(it.lineTotal)}</td>
      </tr>
    `
  }).join('')

  const invoiceHtml = `
    <article style="font-family:'Inter','Roboto',system-ui,-apple-system,sans-serif; color:#111827; max-width:820px; margin:0 auto; background:#FFFFFF;">
      <header style="display:flex; flex-direction:column; gap:14px; padding:20px; border-bottom:3px solid ${borderColor}; background:${headerBg}; color:${headerColor};">
        <div style="display:flex; align-items:flex-start; gap:10px;">
          <img src="${LOGO_DATA_URI}" alt="OREMITECH" style="width:40px;height:40px;" />
          <div style="display:flex; flex-direction:column;">
            <div style="font-weight:900; font-size:18px; letter-spacing:0.5px; line-height:1.2;">OREMITECH</div>
            <div style="margin-top:4px; font-size:9px; line-height:1.4; color:${contactColor};">
              <div>${BUSINESS_WEBSITE}</div>
              <div>${BUSINESS_EMAIL}</div>
              <div>${BUSINESS_PHONE}</div>
              <div>${BUSINESS_LOCATION}</div>
            </div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:900; font-size:20px; letter-spacing:0.5px; line-height:1.2;">${docTitle}</div>
          <div style="display:inline-block; padding:3px 8px; border-radius:4px; font-size:9px; font-weight:bold; text-transform:uppercase; margin-top:6px; background:${statusBg}; color:${statusTextColor}; border:1px solid ${statusColor};">${statusLabel}</div>
          <div style="margin-top:10px; font-size:9px; font-weight:bold;">
            <div style="margin-bottom:2px;">Invoice #: ${invoiceNumber}</div>
            <div>Invoice Date: ${invoiceDate}</div>
          </div>
        </div>
      </header>

      <div style="display:flex; flex-direction:column; gap:16px; padding:20px 20px 0 20px;">
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="font-size:9px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#1674E8;">BILLED TO</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:12px;">
            <div><span style="font-weight:bold; color:#111827;">Customer Name:</span> ${escapeHtml(customerName)}</div>
            <div><span style="font-weight:bold; color:#111827;">Email:</span> <span style="color:#6B7280;">${escapeHtml(customerEmail)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Phone:</span> <span style="color:#6B7280;">${escapeHtml(customerPhone)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Delivery Address:</span> <span style="color:#6B7280;">${escapeHtml(customerAddress)}</span></div>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:12px;">
          <div style="font-size:9px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#1674E8;">ORDER DETAILS</div>
          <div style="display:flex; flex-direction:column; gap:6px; font-size:12px;">
            <div><span style="font-weight:bold; color:#111827;">Order ID:</span> ${escapeHtml(orderRef)}</div>
            <div><span style="font-weight:bold; color:#111827;">Payment Method:</span> <span style="color:#6B7280;">${escapeHtml(paymentMethod)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Delivery Method:</span> <span style="color:#6B7280;">${escapeHtml(deliveryMethod)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Payment Status:</span> <span style="font-weight:bold; color:${paymentStatusColor};">${escapeHtml(paymentStatusText)}</span></div>
          </div>
        </div>
      </div>

      <div style="padding:0 20px 0 20px;">
        <table style="width:100%; border-collapse:collapse; font-size:12px; table-layout:fixed;">
          <thead>
            <tr style="background:#0A192F; color:#FFFFFF; page-break-inside:avoid;">
              <th style="padding:10px 12px; text-align:left; font-weight:bold; font-size:9px; text-transform:uppercase; width:44%;">ITEM</th>
              <th style="padding:10px 12px; text-align:center; font-weight:bold; font-size:9px; text-transform:uppercase; width:8%;">QTY</th>
              <th style="padding:10px 12px; text-align:right; font-weight:bold; font-size:9px; text-transform:uppercase; width:20%; white-space:nowrap;">UNIT PRICE</th>
              <th style="padding:10px 12px; text-align:right; font-weight:bold; font-size:9px; text-transform:uppercase; width:28%; white-space:nowrap;">TOTAL</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>
      </div>

      <div style="padding:16px 20px; border-top:1px solid #D1D5DB; page-break-inside:avoid;">
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div style="font-weight:bold; font-size:16px; color:#0A192F;">${formatKES(view.total)}</div>
          <div style="font-size:9px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#6B7280;">GRAND TOTAL</div>
        </div>
        <table style="width:100%; margin-top:12px; font-size:12px; border-collapse:collapse; page-break-inside:avoid;">
          <tr><td style="padding:4px 0; color:#6B7280;">Subtotal:</td><td style="text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">${formatKES(view.subtotal)}</td></tr>
          ${Number(view.discount) > 0 ? '<tr><td style="padding:4px 0; color:#6B7280;">Discount:</td><td style="text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">−' + formatKES(view.discount) + '</td></tr>' : ''}
          <tr><td style="padding:4px 0; color:#6B7280;">Delivery Fee:</td><td style="text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">${formatKES(view.deliveryFee)}</td></tr>
          <tr><td style="padding:4px 0; color:#6B7280;">Amount Paid:</td><td style="text-align:right; font-weight:bold; color:' + (paid ? '#16a34a' : '#111827') + '; white-space:nowrap;">${formatKES(amountPaid)}</td></tr>
          <tr><td style="padding:4px 0; font-size:9px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#6B7280;">Balance Due:</td><td style="text-align:right; font-weight:bold; color:' + balanceColor + '; white-space:nowrap;">${formatKES(balanceDue)}</td></tr>
        </table>
        ${paid && view.payment.reference ? '<div style="margin-top:12px; padding-top:12px; border-top:1px solid #D1D5DB; font-size:9px; color:#6B7280;">Transaction reference: ' + escapeHtml(view.payment.reference) + '</div>' : ''}
      </div>

      <footer style="padding:16px 20px; border-top:1px solid #D1D5DB; page-break-inside:avoid;">
        <div style="background:#F1F5F9; border-radius:6px; padding:12px; margin-bottom:16px;">
          <p style="font-size:9px; color:#6B7280; line-height:1.5; margin:0;">
            Thank you for your purchase. This OREMITECH invoice represents our commitment to quality. For your convenience,
            returns are accepted within 30 days with the original receipt. Warranty covers defects in materials and workmanship
            for 1 year. Please retain this document for your records. For support, contact us at the details below.
          </p>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; font-size:9px; color:#6B7280; border-top:1px solid #D1D5DB; padding-top:8px; flex-wrap:wrap;">
          <div style="display:flex; flex-direction:column; gap:2px;">
            <span>${BUSINESS_WEBSITE}</span>
            <span>${BUSINESS_EMAIL}</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:2px;">
            <span>${BUSINESS_PHONE}</span>
            <span>${BUSINESS_LOCATION}</span>
          </div>
        </div>
      </footer>
    </article>
  `

  const today = new Date()
  const dateStr = today.toISOString().split('T')[0].replace(/-/g, '-')
  const pdfTitle = `${BUSINESS_NAME}-Invoice-${dateStr}`

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pdfTitle)}</title>
  <style>
    @page {
      margin: 10mm 12mm;
      size: A4 portrait;
    }
    @media print {
      body {
        margin: 0;
        padding: 0;
        background: #FFFFFF !important;
        color: #111827 !important;
        font-size: 10pt !important;
        line-height: 1.4 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      article {
        max-width: none !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        border: none !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      header {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        page-break-inside: avoid !important;
      }
      table {
        width: 100% !important;
        border-collapse: collapse !important;
        table-layout: fixed !important;
      }
      thead {
        display: table-header-group !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        background: #0A192F !important;
        color: #FFFFFF !important;
      }
      tbody tr {
        page-break-inside: avoid !important;
        border-bottom: 1px solid #E5E7EB !important;
      }
      td, th {
        border-bottom: 1px solid #E5E7EB !important;
        vertical-align: top !important;
      }
      button, .no-print, [role="button"] {
        display: none !important;
      }
      a[href]::after {
        content: '' !important;
      }
    }
    body { margin: 0; padding: 0; background: #FFFFFF; color: #111827; font-family: 'Inter','Roboto',system-ui,-apple-system,sans-serif; }
  </style>
</head>
<body>
  <div id="invoice-root">${invoiceHtml}</div>
  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 300);
    };
  </script>
</body>
</html>
  `

  printWindow.document.write(html)
  printWindow.document.close()
}
