/**
 * One place for how the security deposit is explained, so managers, tenants and
 * prospects all read the same rule:
 *
 *   When someone pays for N months and the security deposit is checked, ONE of those
 *   months is held as the deposit (not rent). It is refunded when they vacate, minus
 *   the cost of any damage to the house.
 */

/** Short rule, for tenants and prospects. */
export const SECURITY_DEPOSIT_RULE =
  'One month is held as a security deposit. It is refunded when you vacate, minus the cost of any damage to the house.'

/** Refund sentence for tenants. */
export const SECURITY_DEPOSIT_REFUND =
  'It is refunded when you vacate, minus the cost of any damage to the house.'

/** Same rule, from the manager's point of view. */
export const SECURITY_DEPOSIT_RULE_MANAGER =
  'One of the months paid is held as the security deposit — it is not rent. Refund it when the tenant vacates, minus the cost of any damage to the house.'

/** Split months paid into rent months and the deposit month. */
export function splitMonthsPaid(monthsPaid: number, depositChecked: boolean): { rentMonths: number; depositMonths: number } {
  const paid = Math.max(0, Math.floor(monthsPaid) || 0)
  if (!depositChecked || paid < 1) return { rentMonths: paid, depositMonths: 0 }
  return { rentMonths: paid - 1, depositMonths: 1 }
}

/** e.g. "5 months paid = 4 months rent + 1 month security deposit" */
export function monthsPaidBreakdown(monthsPaid: number, depositChecked: boolean): string {
  const { rentMonths, depositMonths } = splitMonthsPaid(monthsPaid, depositChecked)
  const m = (n: number) => `${n} month${n === 1 ? '' : 's'}`
  if (depositMonths === 0) return `${m(rentMonths)} paid`
  return `${m(monthsPaid)} paid = ${m(rentMonths)} rent + ${m(depositMonths)} security deposit`
}
