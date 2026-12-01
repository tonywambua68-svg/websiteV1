const KEY = process.env.RESEND_KEY
const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    from: 'OREMITECH Orders <orders@mail.oremitech.co.ke>',
    to: ['support@oremitech.co.ke'],
    subject: 'OREMITECH email integration test',
    html: '<div style="font-family:Arial;padding:20px"><h2 style="color:#0f172a">OREMITECH email test</h2><p style="color:#1677FF">If you received this, Resend + mail.oremitech.co.ke are working.</p></div>',
  }),
})
console.log('status', res.status)
console.log(JSON.stringify(await res.json()).slice(0, 400))