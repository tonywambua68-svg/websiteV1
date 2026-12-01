export type PaymentMode = 'mpesa' | 'delivery' | 'none'

export interface PaymentAvailability {
  paybillEnabled: boolean
  stkEnabled: boolean
  codEligible: boolean
}

export function isMpesaAvailable(a: PaymentAvailability): boolean {
  return a.paybillEnabled || a.stkEnabled
}

export function resolvePaymentMode(a: PaymentAvailability, prev: PaymentMode = 'none'): PaymentMode {
  const mpesa = isMpesaAvailable(a)
  if (prev === 'mpesa' && mpesa) return 'mpesa'
  if (prev === 'delivery' && a.codEligible) return 'delivery'
  if (mpesa) return 'mpesa'
  if (a.codEligible) return 'delivery'
  return 'none'
}

export function canSubmitOrder(a: PaymentAvailability, mode: PaymentMode): boolean {
  if (mode === 'none') return false
  if (mode === 'mpesa') return isMpesaAvailable(a)
  if (mode === 'delivery') return a.codEligible
  return false
}