/** Shared UGX money helpers for merchant/admin/customer surfaces. */
export function currency(amount: number) {
  return new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    maximumFractionDigits: 0,
  }).format(amount)
}

/** What the merchant receives on MoMo (subtotal). Falls back to total for legacy orders. */
export function merchantPayoutOf(order: { merchantPayout?: number; subtotal?: number; total: number }) {
  if (typeof order.merchantPayout === 'number' && order.merchantPayout > 0) return order.merchantPayout
  if (typeof order.subtotal === 'number' && order.subtotal > 0) return order.subtotal
  return order.total
}
