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

function deliveryMethodLabel(deliveryMethod?: string): string {
  if (!deliveryMethod) return 'Door Delivery'
  const m = deliveryMethod.toLowerCase()
  if (m.includes('door') || m.includes('delivery')) return 'Door Delivery'
  if (m.includes('pickup') || m.includes('station')) return 'Pickup Station'
  if (m.includes('parcel')) return 'Parcel Delivery'
  return deliveryMethod.replace(/_/g, ' ')
}

function formatKES(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

const LOGO_DATA_URI = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iNTYiIHZpZXdCb3g9IjAgMCAyMDAgNTYiIGZpbGw9Im5vbmUiPjxkZWZzPjxsaW5lYXJHcmFkaWVudCBpZD0ibG9nb0dyYWQiIHgxPSIwJSIgeTE9IjAlIiB4Mj0iMTAwJSIgeTI9IjAlIj48c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjMEExOTJGIi8+PHN0b3Agb2Zmc2V0PSIxMDAlIiBzdG9wLWNvbG9yPSIjMTY3NEU4Ii8+PC9saW5lYXJHcmFkaWVudD48L2RlZnM+PGcgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMTIsIDYpIj48cmVjdCB4PSIwIiB5PSIwIiB3aWR0aD0iNDQiIGhlaWdodD0iNDQiIHJ4PSI4IiBmaWxsPSIjMEExOTJGIi8+PHBhdGggZD0iTTYgNiBMNiAzOCBNNiAyMiBMMjIgNiBNMjIgNiBMMjIgMzggTTIyIDIyIEwzOCA2IE0zOCA2IEwzOCAzOCIgc3Ryb2tlPSIjMTY3NEU4IiBzdHJva2Utd2lkdGg9IjMuNSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9nPjx0ZXh0IHg9IjY0IiB5PSIzNiIgZm9udC1mYW1pbHk9IlNlZ29lIFVJLCBSb2JvdG8sIHN5c3RlbS11aSwgLWFwcGxlLXN5c3RlbSwgc2Fucy1zZXJpZiIgZm9udC1zaXplPSIxOCIgZm9udC13ZWlnaHQ9IjkwMCIgZmlsbD0iIzBBMTkyRiIgbGV0dGVyLXNwYWNpbmc9IjAuNSI+T1JFTUlURUNIPC90ZXh0Pjwvc3ZnPg=='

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
  const statusTextColor = paid ? '#FFFFFF' : '#0A192F'
  const headerBg = isProforma ? '#FFFFFF' : '#0A192F'
  const headerColor = isProforma ? '#111827' : '#FFFFFF'
  const contactColor = isProforma ? '#4B5563' : '#94a3b8'

  const invoiceNumber = view.invoiceNumber
  const invoiceDate = dateLabel(view.issuedAt)
  const customerName = view.customer.name || 'Customer'
  const customerEmail = view.customer.email || '—'
  const customerPhone = view.customer.phone ? formatKenyanPhone(view.customer.phone) : '—'
  const customerAddress = view.customer.deliveryAddress || view.customer.billingAddress || '—'
  const orderRef = view.orderNumber || '—'
  const paymentMethod = methodLabel(view.payment.method)
  const deliveryMethod = deliveryMethodLabel(view.deliveryMethod) || 'Door Delivery'
  const paymentStatusText = paid ? 'PAID' : 'PENDING'
  const paymentStatusColor = paid ? '#16a34a' : '#f59e0b'
  const amountPaid = paid ? (view.amountPaid ?? view.total) : 0
  const balanceDue = paid ? 0 : (view.balance ?? view.total)
  const balanceColor = balanceDue > 0 ? '#b45309' : '#16a34a'

  const itemsRows = view.items.map((it, i) => {
    const bg = i % 2 === 1 ? 'background:#F8FAFC;' : ''
    const imageHtml = it.imageUrl
      ? `<img src="${escapeHtml(it.imageUrl)}" alt="${escapeHtml(it.name)}" style="width:40px;height:40px;object-fit:cover;border:1px solid #D1D5DB;border-radius:4px;" />`
      : `<div style="width:40px;height:40px;background:#F8FAFC;border:1px solid #D1D5DB;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:bold;color:#4B5563;">I</div>`
    return `
      <tr style="${bg} border-bottom:1px solid #D1D5DB; page-break-inside:avoid;">
        <td style="padding:16px; vertical-align:top;">
          <div style="display:flex; align-items:flex-start; gap:12px;">
            <div style="flex-shrink:0;">${imageHtml}</div>
            <div>
              <div style="font-weight:bold; color:#111827; font-size:13px;">${escapeHtml(it.name)}</div>
              ${it.model ? '<div style="font-size:11px; color:#4B5563; margin-top:2px;">' + escapeHtml(it.model) + '</div>' : ''}
            </div>
          </div>
        </td>
        <td style="padding:16px; text-align:center; color:#111827;">${it.quantity}</td>
        <td style="padding:16px; text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">${formatKES(it.unitPrice)}</td>
        <td style="padding:16px; text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">${formatKES(it.lineTotal)}</td>
      </tr>
    `
  }).join('')

  const invoiceHtml = `
    <article style="font-family:'Inter','Roboto',system-ui,-apple-system,sans-serif; color:#111827; max-width:820px; margin:0 auto; background:#FFFFFF;">
      <header style="display:flex; flex-direction:column; md:flex-direction:row; gap:16px; padding:32px; border-bottom:${isProforma ? '1px solid #D1D5DB' : '3px solid #1674E8'}; background:${headerBg}; color:${headerColor};">
        <div style="display:flex; align-items:flex-start; gap:12px;">
          <img src="${LOGO_DATA_URI}" alt="OREMITECH" style="width:48px;height:48px;" />
          <div style="display:flex; flex-direction:column;">
            <div style="font-weight:900; font-size:20px; letter-spacing:0.5px; line-height:1.2;">OREMITECH</div>
            <div style="margin-top:6px; font-size:10px; line-height:1.5; color:${contactColor};">
              <div>${BUSINESS_WEBSITE}</div>
              <div>${BUSINESS_EMAIL}</div>
              <div>${BUSINESS_PHONE}</div>
              <div>${BUSINESS_LOCATION}</div>
            </div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:900; font-size:24px; letter-spacing:0.5px; line-height:1.2;">${docTitle}</div>
          <div style="display:inline-block; padding:4px 10px; border-radius:4px; font-size:10px; font-weight:bold; text-transform:uppercase; margin-top:8px; background:${statusColor === '#f59e0b' ? '#FEF3C7' : '#DCFCE7'}; color:${statusTextColor}; border:1px solid ${statusColor};">${statusLabel}</div>
          <div style="margin-top:12px; font-size:10px; font-weight:bold;">
            <div>Invoice #: INV-${invoiceNumber}</div>
            <div>Invoice Date: ${invoiceDate}</div>
          </div>
        </div>
      </header>

      <div style="display:flex; flex-direction:column; gap:24px; padding:32px 32px 0 32px;">
        <div style="display:flex; flex-direction:column; gap:16px;">
          <div style="font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#1674E8;">BILLED TO</div>
          <div style="display:flex; flex-direction:column; gap:8px; font-size:13px;">
            <div><span style="font-weight:bold; color:#111827;">Customer Name:</span> ${escapeHtml(customerName)}</div>
            <div><span style="font-weight:bold; color:#111827;">Email:</span> <span style="color:#4B5563;">${escapeHtml(customerEmail)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Phone:</span> <span style="color:#4B5563;">${escapeHtml(customerPhone)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Delivery Address:</span> <span style="color:#4B5563;">${escapeHtml(customerAddress)}</span></div>
          </div>
        </div>
        <div style="display:flex; flex-direction:column; gap:16px;">
          <div style="font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#1674E8;">ORDER DETAILS</div>
          <div style="display:flex; flex-direction:column; gap:8px; font-size:13px;">
            <div><span style="font-weight:bold; color:#111827;">Order ID:</span> ${escapeHtml(orderRef)}</div>
            <div><span style="font-weight:bold; color:#111827;">Payment Method:</span> <span style="color:#4B5563;">${escapeHtml(paymentMethod)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Delivery Method:</span> <span style="color:#4B5563;">${escapeHtml(deliveryMethod)}</span></div>
            <div><span style="font-weight:bold; color:#111827;">Payment Status:</span> <span style="font-weight:bold; color:${paymentStatusColor};">${escapeHtml(paymentStatusText)}</span></div>
          </div>
        </div>
      </div>

      <div style="padding:0 32px 0 32px;">
        <table style="width:100%; border-collapse:collapse; font-size:13px; table-layout:fixed;">
          <thead>
            <tr style="background:#0A192F; color:#FFFFFF; page-break-inside:avoid;">
              <th style="padding:16px; text-align:left; font-weight:bold; font-size:10px; text-transform:uppercase; width:44%;">ITEM</th>
              <th style="padding:16px; text-align:center; font-weight:bold; font-size:10px; text-transform:uppercase; width:8%;">QTY</th>
              <th style="padding:16px; text-align:right; font-weight:bold; font-size:10px; text-transform:uppercase; width:20%; white-space:nowrap;">UNIT PRICE</th>
              <th style="padding:16px; text-align:right; font-weight:bold; font-size:10px; text-transform:uppercase; width:28%; white-space:nowrap;">TOTAL</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>
      </div>

      <div style="padding:24px 32px; border-top:1px solid #D1D5DB;">
        <div style="display:flex; flex-direction:column; gap:8px;">
          <div style="font-weight:bold; font-size:20px; color:#0A192F;">${formatKES(view.total)}</div>
          <div style="font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#4B5563;">GRAND TOTAL</div>
        </div>
        <table style="width:100%; margin-top:16px; font-size:13px; border-collapse:collapse;">
          <tr><td style="padding:6px 0; color:#4B5563;">Subtotal</td><td style="text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">${formatKES(view.subtotal)}</td></tr>
          ${Number(view.discount) > 0 ? '<tr><td style="padding:6px 0; color:#4B5563;">Discount</td><td style="text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">−' + formatKES(view.discount) + '</td></tr>' : ''}
          <tr><td style="padding:6px 0; color:#4B5563;">Delivery Fee</td><td style="text-align:right; font-weight:bold; color:#111827; white-space:nowrap;">${formatKES(view.deliveryFee)}</td></tr>
          <tr><td style="padding:6px 0; color:#4B5563;">Amount Paid</td><td style="text-align:right; font-weight:bold; color:${paid ? '#16a34a' : '#111827'}; white-space:nowrap;">${formatKES(amountPaid)}</td></tr>
          <tr><td style="padding:6px 0; font-size:10px; font-weight:900; text-transform:uppercase; letter-spacing:1px; color:#4B5563;">Balance Due</td><td style="text-align:right; font-weight:bold; color:${balanceColor}; white-space:nowrap;">${formatKES(balanceDue)}</td></tr>
        </table>
        ${paid && view.payment.reference ? '<div style="margin-top:16px; padding-top:16px; border-top:1px solid #D1D5DB; font-size:10px; color:#4B5563;">Transaction reference: ' + escapeHtml(view.payment.reference) + '</div>' : ''}
      </div>

      <footer style="padding:24px 32px; border-top:1px solid #D1D5DB; page-break-inside:avoid;">
        <div style="background:#F1F5F9; border-radius:6px; padding:16px; margin-bottom:20px;">
          <p style="font-size:10px; color:#4B5563; line-height:1.6; margin:0;">
            Thank you for your purchase. This OREMITECH invoice represents our commitment to quality. For your convenience,
            returns are accepted within 30 days with the original receipt. Warranty covers defects in materials and workmanship
            for 1 year. Please retain this document for your records. For support, contact us at the details below.
          </p>
        </div>
        <div style="display:flex; justify-content:center; align-items:center; gap:12px; font-size:10px; color:#4B5563; border-top:1px solid #D1D5DB; padding-top:12px;">
          <span>${BUSINESS_WEBSITE}</span>
          <span style="width:1px;height:10px;background:#D1D5DB;display:inline-block;margin:0 4px;"></span>
          <span>${BUSINESS_EMAIL}</span>
          <span style="width:1px;height:10px;background:#D1D5DB;display:inline-block;margin:0 4px;"></span>
          <span>${BUSINESS_PHONE}</span>
          <span style="width:1px;height:10px;background:#D1D5DB;display:inline-block;margin:0 4px;"></span>
          <span>${BUSINESS_LOCATION}</span>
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
      margin: 12mm 15mm;
      size: A4 portrait;
    }
    @media print {
      body {
        margin: 0;
        padding: 0;
        background: #FFFFFF !important;
        color: #111827 !important;
        font-size: 10.5pt !important;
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
        page-break-inside: auto !important;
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
        border-bottom: 1px solid #D1D5DB !important;
      }
      td, th {
        border-bottom: 1px solid #D1D5DB !important;
        padding: 16px !important;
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
