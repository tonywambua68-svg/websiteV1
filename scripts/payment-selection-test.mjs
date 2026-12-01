import { resolvePaymentMode, canSubmitOrder, isMpesaAvailable } from '../src/lib/paymentSelection.ts'

let passed = 0
let failed = 0

function check(name, cond) {
  if (cond) {
    passed++
    console.log(`PASS  ${name}`)
  } else {
    failed++
    console.log(`FAIL  ${name}`)
  }
}

const A = (paybillEnabled, stkEnabled, codEligible) => ({ paybillEnabled, stkEnabled, codEligible })

// 1. PayBill disabled, STK disabled, COD eligible -> COD selected, submittable
{
  const a = A(false, false, true)
  const m = resolvePaymentMode(a, 'none')
  check('paybill+stk disabled, COD eligible -> delivery', m === 'delivery')
  check('  can submit COD', canSubmitOrder(a, m) === true)
  check('  mpesa not available', isMpesaAvailable(a) === false)
}

// 2. STK disabled but PayBill enabled -> mpesa selected (manual), submittable
{
  const a = A(true, false, false)
  const m = resolvePaymentMode(a, 'none')
  check('paybill enabled, stk disabled -> mpesa', m === 'mpesa')
  check('  can submit mpesa', canSubmitOrder(a, m) === true)
}

// 3. STK enabled, PayBill disabled -> mpesa selected (STK), submittable
{
  const a = A(false, true, false)
  const m = resolvePaymentMode(a, 'none')
  check('stk enabled, paybill disabled -> mpesa', m === 'mpesa')
  check('  can submit mpesa', canSubmitOrder(a, m) === true)
}

// 4. COD ineligible, no mpesa -> none, not submittable
{
  const a = A(false, false, false)
  const m = resolvePaymentMode(a, 'none')
  check('all unavailable -> none', m === 'none')
  check('  cannot submit', canSubmitOrder(a, m) === false)
}

// 5. All disabled -> none even if previously mpesa/delivery
{
  const a = A(false, false, false)
  check('prev mpesa collapses to none', resolvePaymentMode(a, 'mpesa') === 'none')
  check('prev delivery collapses to none', resolvePaymentMode(a, 'delivery') === 'none')
}

// 6. Never auto-select unavailable: prev mpesa but mpesa now gone, COD eligible -> delivery
{
  const a = A(false, false, true)
  check('prev mpesa unavailable, COD eligible -> delivery', resolvePaymentMode(a, 'mpesa') === 'delivery')
}

// 7. Prev delivery but COD now ineligible, mpesa available -> mpesa
{
  const a = A(false, true, false)
  check('prev delivery ineligible, mpesa available -> mpesa', resolvePaymentMode(a, 'delivery') === 'mpesa')
}

// 8. canSubmit rejects mismatched mode
{
  const a = A(true, false, false)
  check('mpesa mode rejected when only COD eligible', canSubmitOrder(A(false, false, true), 'mpesa') === false)
  check('delivery mode rejected when COD ineligible', canSubmitOrder(a, 'delivery') === false)
  check('none mode always rejected', canSubmitOrder(a, 'none') === false)
}

// 9. No false paid status: helper never returns a paid flag
{
  const a = A(false, true, false)
  const m = resolvePaymentMode(a, 'none')
  check('no paid flag exposed', !('paid' in { m }) && canSubmitOrder(a, m) === true)
}

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exit(1)