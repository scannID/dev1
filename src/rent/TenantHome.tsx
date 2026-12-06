import { useMemo, useState } from 'react'
import { CreditCard, ChevronLeft, ChevronRight, Check, Inbox } from 'lucide-react'
import type { TenantPayContext } from './types'
import './TenantHome.css'

// Optional fields: if your backend sends them, they are used automatically.
type Ctx = TenantPayContext & {
  periodStart?: string | null
  tenancyStart?: string | null
}

const DAY = 86_400_000
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const diffDays = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY)
const sameDay = (a: Date, b: Date) => diffDays(a, b) === 0
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString([], o)
const money = (n: number, c: string) => `${n.toLocaleString()} ${c}`

function monthsBetween(a: Date, b: Date) {
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
}

/** Inbox body for a notice to vacate. Only mount when a notice exists. */
export function NoticeInbox({ ctx: rawCtx }: { ctx: TenantPayContext }) {
  const ctx = rawCtx as Ctx
  if (!ctx.noticeEffectiveDate) return null

  const today = startOfDay(new Date())
  const noticeDate = startOfDay(new Date(ctx.noticeEffectiveDate))
  const daysLeft = diffDays(today, noticeDate)
  const moveOut = fmt(noticeDate, { day: 'numeric', month: 'long', year: 'numeric' })
  const timing =
    daysLeft > 0
      ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} from now`
      : daysLeft === 0
        ? 'today'
        : 'passed'

  return (
    <section className="th-inbox" aria-label="Notice to vacate">
      <article className="th-inbox-item">
        <div className="th-inbox-item-head">
          <span className="th-inbox-mark" aria-hidden>
            <Inbox size={16} />
          </span>
          <div>
            <strong>Notice to vacate</strong>
            {ctx.noticeGivenAt && (
              <small>
                Issued {fmt(new Date(ctx.noticeGivenAt), { day: 'numeric', month: 'short', year: 'numeric' })}
              </small>
            )}
          </div>
        </div>
        <p>
          Move-out date: <b>{moveOut}</b>
          {timing ? ` (${timing})` : ''}.
        </p>
        {ctx.noticeReason?.trim() && (
          <p className="th-inbox-reason">
            <span>Reason</span>
            {ctx.noticeReason.trim()}
          </p>
        )}
      </article>
    </section>
  )
}

export default function TenantHome({
  ctx: rawCtx, statusLabel, statusKey, onPay,
}: {
  ctx: TenantPayContext
  statusLabel: string
  statusKey: 'paid' | 'overdue' | 'partial' | 'unpaid'
  onPay: () => void
}) {
  const ctx = rawCtx as Ctx
  const today = startOfDay(new Date())

  // ── Cycle dates ──────────────────────────────────────────────────────────
  const { start, end } = useMemo(() => {
    if (ctx.dueDate) {
      const e = startOfDay(new Date(ctx.dueDate))
      const s = ctx.periodStart
        ? startOfDay(new Date(ctx.periodStart))
        : new Date(e.getFullYear(), e.getMonth() - 1, e.getDate())
      return { start: s, end: e }
    }
    const [y, m] = (ctx.periodLabel ?? '').split('-').map(Number)
    const base = y && m ? new Date(y, m - 1, 1) : new Date(today.getFullYear(), today.getMonth(), 1)
    return { start: base, end: new Date(base.getFullYear(), base.getMonth() + 1, 0) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.dueDate, ctx.periodStart, ctx.periodLabel])

  // Use backend-computed daysRemaining when available (property timezone + grace).
  const remaining = ctx.daysRemaining != null
    ? ctx.daysRemaining
    : ctx.dueDate
      ? diffDays(today, startOfDay(new Date(ctx.dueDate)))
      : diffDays(today, end)

  const overdue = remaining < 0
  const isPaid = statusKey === 'paid'

  // When a unit has a tenant but no charge has been generated yet (balance = null / 0
  // and status is not explicitly set), don't show an alarming "X days left" countdown.
  const hasNoCharge = ctx.totalRent == null || (ctx.balance === 0 && ctx.paidAmount === 0 && !ctx.chargeStatus)
  const effectiveRemaining = hasNoCharge ? null : remaining

  // ── Month title: "Month X of Y" when lease info is available ──────────────
  const monthNo = ctx.tenancyStart ? monthsBetween(new Date(ctx.tenancyStart), start) + 1 : null
  const leaseMonth = ctx.monthNumber ?? monthNo
  const monthTitle = leaseMonth && leaseMonth > 0
    ? (ctx.leaseTermMonths
        ? `Month ${leaseMonth} of ${ctx.leaseTermMonths}`
        : `Month ${leaseMonth}`)
    : fmt(start, { month: 'long' })

  // ── Money ────────────────────────────────────────────────────────────────
  const balance = ctx.balance ?? 0
  const totalRent = ctx.totalRent ?? 0
  const paidAmount = ctx.paidAmount ?? 0
  const pct = totalRent > 0 ? Math.min(100, Math.round((paidAmount / totalRent) * 100)) : 0
  // Term length for total: lease months, else prepaid months at move-in.
  const termMonths =
    (ctx.leaseTermMonths != null && ctx.leaseTermMonths > 0
      ? ctx.leaseTermMonths
      : null)
    ?? ((ctx.prepaidMonths ?? 0) > 0 ? ctx.prepaidMonths! : null)
  const monthsForTotal = termMonths ?? 1
  // Security deposit = one month of rent from the months paid (not a separate unit.depositAmount).
  const depositIncluded = ctx.securityDepositReceived === true
  const depositSummary = ctx.depositSummary ?? null
  const depositAmount =
    depositSummary?.received && depositSummary.received > 0
      ? depositSummary.received
      : depositIncluded && totalRent > 0
        ? totalRent
        : (ctx.depositAmount ?? null)
  const showDeposit = depositIncluded || (depositSummary != null && depositSummary.received > 0)
  const rentTimesMonths = totalRent > 0 ? totalRent * monthsForTotal : 0
  const grandTotal =
    rentTimesMonths + (showDeposit && depositAmount != null ? depositAmount : 0)

  const depositStatus = depositSummary?.status ?? (depositIncluded ? 'HELD' : 'NONE')
  const depositEvents = depositSummary?.events ?? []
  const refundEvents = depositEvents.filter((e) => e.entryType === 'REFUND')
  const deductionEvents = depositEvents.filter((e) => e.entryType === 'DEDUCTION')
  const latestRefund = refundEvents[0] ?? null

  function depositStatusHint() {
    if (depositStatus === 'REFUNDED') {
      const when = latestRefund?.createdAt
        ? fmt(new Date(latestRefund.createdAt), { day: 'numeric', month: 'short', year: 'numeric' })
        : null
      const note = latestRefund?.note?.trim()
      return [
        when ? `Fully refunded on ${when}` : 'Fully refunded',
        note || null,
      ].filter(Boolean).join(' · ')
    }
    if (depositStatus === 'PARTIAL') {
      const parts = [
        depositSummary && depositSummary.refunded > 0
          ? `${money(depositSummary.refunded, ctx.currency)} refunded`
          : null,
        depositSummary && depositSummary.deducted > 0
          ? `${money(depositSummary.deducted, ctx.currency)} deducted`
          : null,
        depositSummary && depositSummary.held > 0
          ? `${money(depositSummary.held, ctx.currency)} still held`
          : null,
      ].filter(Boolean)
      return parts.join(' · ') || 'Partially settled'
    }
    if (depositStatus === 'HELD') {
      return 'Held · refunded when you vacate, minus damage'
    }
    return '1 month · refunded on vacate, minus damage'
  }

  const lateFeeType = (ctx.lateFeeType || 'NONE').toUpperCase()
  const hasLateFee = lateFeeType === 'FLAT' || lateFeeType === 'PERCENT'
  const lateFeeAmount = ctx.lateFeeAmount ?? 0
  const lateFeeLabel = hasLateFee
    ? lateFeeType === 'PERCENT'
      ? `${(lateFeeAmount / 100).toFixed(2).replace(/\.?0+$/, '')}% of rent`
      : money(lateFeeAmount, ctx.currency)
    : null
  const graceDays = ctx.gracePeriodDays ?? 0
  const overdueAfter = ctx.overdueAfterDays ?? null

  // Prefer whole-lease days for the donut; fall back to current rent-cycle countdown.
  const daysLeft =
    ctx.leaseDaysRemaining != null
      ? Math.round(ctx.leaseDaysRemaining)
      : effectiveRemaining
  const daysOverdue = daysLeft != null && daysLeft < 0
  const totalDays = Math.max(1, diffDays(start, end))
  const elapsed = Math.min(totalDays, Math.max(0, diffDays(start, today)))
  const R = 54
  const C = 2 * Math.PI * R
  const ringPct = isPaid
    ? 1
    : daysLeft == null
      ? 0.5
      : daysOverdue
        ? 1
        : ctx.leaseTermMonths != null && ctx.leaseTermMonths > 0 && ctx.leaseDaysRemaining != null
          ? Math.min(1, Math.max(0, 1 - daysLeft / Math.max(1, ctx.leaseTermMonths * 30)))
          : elapsed / totalDays
  const tone = isPaid
    ? 'ok'
    : daysLeft == null
      ? 'calm'
      : daysOverdue
        ? 'bad'
        : daysLeft <= 5
          ? 'warn'
          : 'calm'

  // ── Calendar ─────────────────────────────────────────────────────────────
  // Never navigate to months before move-in / tenancy start.
  const moveIn = ctx.tenancyStart ? startOfDay(new Date(ctx.tenancyStart)) : null
  const minOffset = moveIn
    ? (moveIn.getFullYear() - today.getFullYear()) * 12 + (moveIn.getMonth() - today.getMonth())
    : -120
  const maxOffset = ctx.leaseEnd
    ? (() => {
        const end = startOfDay(new Date(ctx.leaseEnd))
        return (end.getFullYear() - today.getFullYear()) * 12 + (end.getMonth() - today.getMonth())
      })()
    : 24
  const [offset, setOffset] = useState(0)
  const clampedOffset = Math.min(maxOffset, Math.max(minOffset, offset))
  const view = new Date(today.getFullYear(), today.getMonth() + clampedOffset, 1)
  const lead = (view.getDay() + 6) % 7 // Monday-first
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1)),
  ]

  function isLivedDay(d: Date) {
    if (moveIn && diffDays(d, moveIn) > 0) return false // before move-in
    return diffDays(d, today) >= 0 // today or earlier
  }

  function isPaidWindow(d: Date) {
    const inPaidPeriod = (ctx.coveredPeriods ?? []).some((p) => {
      const ps = startOfDay(new Date(p.start))
      const pe = startOfDay(new Date(p.end))
      return diffDays(ps, d) >= 0 && diffDays(d, pe) >= 0
    })
    if (inPaidPeriod) return true
    const inCycle = diffDays(start, d) >= 0 && diffDays(d, end) >= 0
    return inCycle && isPaid
  }

  return (
    <div className="th">

      {/* ── Hero ── */}
      <section className={`th-hero th-${tone}`}>
        <div className="th-hero-top">
          <span className="th-month">{monthTitle}</span>
          <span className={`th-chip ${statusKey}`}>{statusLabel}</span>
        </div>

        <div className="th-hero-body">
          <div
            className="th-ring"
            role="img"
            aria-label={
              isPaid
                ? 'Rent fully paid'
                : daysLeft == null
                  ? 'Active tenancy'
                  : daysOverdue
                    ? `${Math.abs(daysLeft)} days overdue`
                    : `${daysLeft} days remaining`
            }
          >
            <svg viewBox="0 0 128 128">
              <circle className="th-ring-bg" cx="64" cy="64" r={R} />
              <circle
                className="th-ring-fg" cx="64" cy="64" r={R}
                strokeDasharray={C} strokeDashoffset={C * (1 - ringPct)}
                transform="rotate(-90 64 64)"
              />
            </svg>
            <div className="th-ring-label">
              {isPaid
                ? <strong>✓</strong>
                : daysLeft == null
                  ? <strong>—</strong>
                  : <strong>{Math.abs(daysLeft)}</strong>}
              <span>
                {isPaid
                  ? 'all paid'
                  : daysLeft == null
                    ? 'active'
                    : daysOverdue
                      ? 'days overdue'
                      : daysLeft === 1
                        ? 'day left'
                        : 'days left'}
              </span>
            </div>
          </div>

          <div className="th-hero-info">
            <span className="th-k">{isPaid ? 'Rent paid' : 'Balance due'}</span>
            <span className="th-amount">{money(isPaid ? totalRent : balance, ctx.currency)}</span>
            <span className="th-sub">
              {fmt(start, { day: 'numeric', month: 'short' })} → {fmt(end, { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>
            {(ctx.unitNumber || ctx.propertyName) && (
              <span className="th-sub th-hero-place">
                {[ctx.unitNumber ? `Unit ${ctx.unitNumber}` : null, ctx.propertyName].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
        </div>

        <div className="th-hero-meta">
          {totalRent > 0 && (
            <div className="th-hero-meta-row">
              <span>Monthly rent</span>
              <strong>{money(totalRent, ctx.currency)}</strong>
            </div>
          )}
          {termMonths != null && (
            <div className="th-hero-meta-row">
              <span>{depositIncluded ? 'Rent months' : 'Months'}</span>
              <strong>{termMonths}</strong>
            </div>
          )}
          {showDeposit && depositAmount != null && (
            <div className="th-hero-meta-row">
              <span>
                Security deposit
                <em>{depositStatusHint()}</em>
              </span>
              <strong>
                {depositStatus === 'REFUNDED'
                  ? money(depositSummary?.refunded ?? depositAmount, ctx.currency)
                  : depositStatus === 'PARTIAL' && depositSummary
                    ? money(depositSummary.held, ctx.currency)
                    : money(depositAmount, ctx.currency)}
              </strong>
            </div>
          )}
          {showDeposit && (refundEvents.length > 0 || deductionEvents.length > 0) && (
            <div className="th-deposit-ledger" aria-label="Security deposit history">
              {[...refundEvents, ...deductionEvents]
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .slice(0, 6)
                .map((e, i) => (
                  <div key={`${e.entryType}-${e.createdAt}-${i}`} className="th-deposit-ledger-row">
                    <span>
                      {e.entryType === 'REFUND' ? 'Refunded' : 'Deducted'}
                      {e.createdAt
                        ? ` · ${fmt(new Date(e.createdAt), { day: 'numeric', month: 'short', year: 'numeric' })}`
                        : ''}
                      {e.note?.trim() ? ` · ${e.note.trim()}` : ''}
                    </span>
                    <strong>{money(e.amount, ctx.currency)}</strong>
                  </div>
                ))}
            </div>
          )}
          {grandTotal > 0 && (
            <div className="th-hero-meta-row th-hero-meta-total">
              <span>
                Total
                <em>
                  {money(totalRent, ctx.currency)} × {monthsForTotal} rent
                  {showDeposit ? ' + deposit' : ''}
                </em>
              </span>
              <strong>{money(grandTotal, ctx.currency)}</strong>
            </div>
          )}
          {hasLateFee && lateFeeLabel && (
            <div className="th-hero-meta-row">
              <span>
                Late fee
                <em>
                  {graceDays > 0
                    ? `${graceDays}-day grace after due date`
                    : 'Applied after due date'}
                  {overdueAfter != null && overdueAfter > 0
                    ? ` · overdue after ${overdueAfter} day${overdueAfter === 1 ? '' : 's'}`
                    : ''}
                </em>
              </span>
              <strong>{lateFeeLabel}</strong>
            </div>
          )}
          {ctx.dueDate && (
            <div className="th-hero-meta-row">
              <span>Next due</span>
              <strong className={effectiveRemaining != null && effectiveRemaining <= 5 && !isPaid ? 'warn' : undefined}>
                {fmt(new Date(ctx.dueDate), { day: 'numeric', month: 'short', year: 'numeric' })}
              </strong>
            </div>
          )}
          {ctx.tenancyStart && (
            <div className="th-hero-meta-row">
              <span>Moved in</span>
              <strong>{fmt(new Date(ctx.tenancyStart), { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
            </div>
          )}
        </div>

        {(statusKey === 'partial' || isPaid) && totalRent > 0 && (
          <div className="th-progress">
            <div className="th-progress-row">
              <span>{money(paidAmount, ctx.currency)} paid</span>
              <strong>{pct}%</strong>
            </div>
            <div className="th-progress-track">
              <div style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        {!isPaid && balance > 0 && (
          <button type="button" className="th-pay" onClick={onPay}>
            <CreditCard size={18} />
            {statusKey === 'partial'
              ? `Pay remaining ${money(balance, ctx.currency)}`
              : `Pay ${money(balance, ctx.currency)}`}
          </button>
        )}

        {/* Expired / not-yet-active lease states */}
        {ctx.leaseEnd && ctx.leaseDaysRemaining !== null && ctx.leaseDaysRemaining <= 0 && !isPaid && (
          <div className="th-lease-state ended">
            Lease ended on {fmt(new Date(ctx.leaseEnd), { day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        )}
        {ctx.tenancyStart && startOfDay(new Date(ctx.tenancyStart)) > today && (
          <div className="th-lease-state pending">
            Lease starts on {fmt(new Date(ctx.tenancyStart), { day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        )}
      </section>

      {/* ── Calendar ── */}
      <section className="th-cal">
        <div className="th-cal-head">
          <button
            type="button"
            aria-label="Previous month"
            disabled={clampedOffset <= minOffset}
            onClick={() => setOffset((o) => Math.max(minOffset, o - 1))}
          >
            <ChevronLeft size={18} />
          </button>
          <h3>{fmt(view, { month: 'long', year: 'numeric' })}</h3>
          <button
            type="button"
            aria-label="Next month"
            disabled={clampedOffset >= maxOffset}
            onClick={() => setOffset((o) => Math.min(maxOffset, o + 1))}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="th-cal-grid th-cal-dow">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
        </div>

        <div className="th-cal-grid">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />
            const beforeMoveIn = moveIn ? diffDays(d, moveIn) > 0 : false
            const inCycle = !beforeMoveIn && diffDays(start, d) >= 0 && diffDays(d, end) >= 0
            // Green tick only for days the tenant has already lived (move-in → today),
            // inside a paid window — never future prepaid days.
            const livedTick = !beforeMoveIn && isLivedDay(d) && isPaidWindow(d)
            const past = inCycle && !livedTick && diffDays(d, today) > 0
            const cls = [
              'th-day',
              beforeMoveIn && 'muted',
              inCycle && 'in',
              past && 'past',
              livedTick && 'covered',
              sameDay(d, today) && 'today',
              !beforeMoveIn && sameDay(d, start) && 'start',
              !beforeMoveIn && sameDay(d, end) && 'due',
            ].filter(Boolean).join(' ')
            return (
              <span key={i} className={cls}>
                {d.getDate()}
                {livedTick && <Check className="th-day-check" size={10} strokeWidth={3} aria-hidden />}
              </span>
            )
          })}
        </div>

        <div className="th-legend">
          <span><i className="lg start" />Cycle starts</span>
          <span><i className="lg today" />Today</span>
          <span><i className="lg due" />Rent due</span>
          <span><i className="lg covered" />Days lived</span>
        </div>
      </section>

      {ctx.leaseDaysRemaining != null && ctx.leaseDaysRemaining <= 60 && ctx.leaseDaysRemaining > 0 && ctx.leaseEnd && (
        <section className="th-lease">
          <p className="th-lease-notice" style={{ margin: 0 }}>
            Ends {fmt(new Date(ctx.leaseEnd), { day: 'numeric', month: 'short', year: 'numeric' })} — talk to your manager about renewal.
          </p>
        </section>
      )}

    </div>
  )
}
