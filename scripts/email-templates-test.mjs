globalThis.Deno = { env: { get: () => undefined } }
const t = await import('../supabase/functions/_shared/templates.ts')

let passed = 0, failed = 0
const check = (n, c) => { if (c) { passed++; console.log('PASS ', n) } else { failed++; console.log('FAIL ', n) } }

const expected = {
  ORDER_CONFIRMATION: 'f0ddbcad-d1a4-4456-8fe4-dbfc5e16f554',
  PAYMENT_CONFIRMATION: 'f1364938-25b6-4fb0-862d-6c1cf4f014e1',
  INVOICE: '27dbc36a-8cf5-4beb-8e37-ea0de22b9e20',
  ORDER_PROCESSING: '9a5bc082-5df4-4e7e-97cc-88c6f3bec7db',
  ORDER_DISPATCHED: 'e6f2e1d9-2a68-4ab4-91a1-891fa7ea9693',
  ORDER_DELIVERED: '70a4fee2-716f-4360-ac03-d7db2772037c',
  ORDER_CANCELLED: 'fd17ce74-0fd3-4a34-a805-d068c00537ff',
  REFUND_CONFIRMATION: '99ba4dea-f5de-49c8-a00d-4d15a91ca920',
  WELCOME: '0be6c2b4-55c8-45ee-92f6-32630d6b7347',
  ADMIN_NEW_ORDER: '164d17fa-23ac-4979-86bd-190d01bcf708',
  ADMIN_PAYMENT_NOTIFICATION: 'fa8249e1-4836-499c-b495-ab6af3433fc1',
  NEWSLETTER_WELCOME: '780057f5-472b-497d-9cd4-e505cd57c530',
}
for (const [ev, id] of Object.entries(expected)) check(`templateIdFor(${ev})`, t.templateIdFor(ev) === id)

check('eventForTemplate(customer_registration)=WELCOME', t.eventForTemplate('customer_registration') === 'WELCOME')
check('eventForTemplate(order_shipped)=ORDER_DISPATCHED', t.eventForTemplate('order_shipped') === 'ORDER_DISPATCHED')
check('eventForTemplate(admin_payment_verified)=ADMIN_PAYMENT_NOTIFICATION', t.eventForTemplate('admin_payment_verified') === 'ADMIN_PAYMENT_NOTIFICATION')
check('eventForTemplate(invoice)=INVOICE', t.eventForTemplate('invoice') === 'INVOICE')

const order = { order_number: 'ORD-1', guest_name: 'Jane', subtotal: 100, delivery_fee: 10, total: 110, payment_method: 'mpesa_paybill', created_at: new Date().toISOString() }
const ctx = { order, items: [{ product_name: 'Widget', quantity: 1, unit_price: 100, line_total: 100 }], payment: { status: 'pending' }, siteUrl: 'https://x' }
const vPending = t.buildVariables('PAYMENT_CONFIRMATION', ctx)
check('pending not reported paid', vPending.PAYMENT_STATUS === 'Pending confirmation')
check('payment ref empty when pending', !vPending.PAYMENT_REFERENCE)
const vPaid = t.buildVariables('PAYMENT_CONFIRMATION', { ...ctx, payment: { status: 'confirmed', amount: 110, reference: 'TCH1' } })
check('confirmed reported paid', vPaid.PAYMENT_STATUS === 'Paid and confirmed')
check('amount paid populated', String(vPaid.AMOUNT_PAID).includes('110'))
check('reference populated', vPaid.PAYMENT_REFERENCE === 'TCH1')
check('invoice number var', t.buildVariables('INVOICE', ctx).INVOICE_NUMBER === 'INV-ORD-1')

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)