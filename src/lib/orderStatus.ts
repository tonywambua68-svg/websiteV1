export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  awaiting_supplier_confirmation: 'Awaiting supplier confirmation',
  confirmed: 'Confirmed',
  awaiting_payment: 'Awaiting payment',
  paid: 'Paid',
  processing: 'Processing',
  ready_for_delivery: 'Packed — Ready for dispatch',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

export function orderStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Pending'
  return ORDER_STATUS_LABELS[status] || status.replace(/_/g, ' ')
}

export const ORDER_STATUS_TONE: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  awaiting_supplier_confirmation: 'bg-yellow-100 text-yellow-800',
  confirmed: 'bg-blue-100 text-blue-800',
  awaiting_payment: 'bg-blue-100 text-blue-800',
  paid: 'bg-blue-100 text-blue-800',
  processing: 'bg-purple-100 text-purple-800',
  ready_for_delivery: 'bg-indigo-100 text-indigo-800',
  dispatched: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  refunded: 'bg-red-100 text-red-800',
}