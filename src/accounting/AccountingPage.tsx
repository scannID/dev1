import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowDownToLine,
  BadgeDollarSign,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import scannyApi from '../api/services'
import type {
  AccountingSummary,
  AccountingLedgerResponse,
  AccountingDailyRevenueSeries,
} from '../api/types'
import { currency } from '../customer/utils'

const FONT = "'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
const PAGE_SIZE = 50

type DateRange = 'today' | 'week' | 'month' | 'quarter' | 'year' | 'all' | 'custom'
type PayFilter = 'all' | 'PAYMENT' | 'REFUND'

const RANGES: { key: DateRange; label: string }[] = [
  { key: 'today',   label: 'Today' },
  { key: 'week',    label: 'Last 7 days' },
  { key: 'month',   label: 'This month' },
  { key: 'quarter', label: 'This quarter' },
  { key: 'year',    label: 'This year' },
  { key: 'all',     label: 'All time' },
  { key: 'custom',  label: 'Custom…' },
]

function toIsoDate(d: Date) {
  return d.toISOString().slice(0, 10)
}

function rangeToFromTo(range: DateRange, customFrom: string, customTo: string): [string | undefined, string | undefined] {
  const now = new Date()
  const today = toIsoDate(now)

  if (range === 'all')    return [undefined, undefined]
  if (range === 'custom') return [customFrom || undefined, customTo || undefined]
  if (range === 'today')  return [today, today]

  if (range === 'week') {
    const d = new Date(now); d.setDate(d.getDate() - 6)
    return [toIsoDate(d), today]
  }
  if (range === 'month') {
    return [`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`, today]
  }
  if (range === 'quarter') {
    const q = Math.floor(now.getMonth() / 3)
    const qStart = new Date(now.getFullYear(), q * 3, 1)
    return [toIsoDate(qStart), today]
  }
  if (range === 'year') {
    return [`${now.getFullYear()}-01-01`, today]
  }
  return [undefined, undefined]
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleString('en-UG', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function PayBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    PAYMENT:  { bg: 'oklch(0.97 0.04 145)', color: '#059669' },
    Paid:     { bg: 'oklch(0.97 0.04 145)', color: '#059669' },
    REFUND:   { bg: 'oklch(0.97 0.04 30)',  color: '#dc2626' },
    Refunded: { bg: 'var(--muted)',          color: 'var(--muted-foreground)' },
    Unpaid:   { bg: 'oklch(0.97 0.06 75)',  color: '#b45309' },
  }
  const s = styles[status] ?? styles['Unpaid']
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 4,
      background: s.bg, color: s.color, letterSpacing: '0.04em',
    }}>
      {status}
    </span>
  )
}

function MoneyRow({
  label,
  value,
  tone = 'default',
  hint,
}: {
  label: string
  value: string
  tone?: 'default' | 'in' | 'out' | 'net'
  hint?: string
}) {
  return (
    <div className={`acct-money-row acct-money-row--${tone}`}>
      <div>
        <span>{label}</span>
        {hint ? <em>{hint}</em> : null}
      </div>
      <strong>{value}</strong>
    </div>
  )
}

/** Responsive daily-net sparkline — fills container width on resize. */
function DailyNetChart({ labels, values }: { labels: string[]; values: number[] }) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const update = () => setWidth(el.clientWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const paths = useMemo(() => {
    if (values.length < 2 || width < 40) return null
    const max = Math.max(...values, 1)
    const H = 72
    const PAD_X = 4
    const PAD_Y = 6
    const innerW = Math.max(width - PAD_X * 2, 1)
    const pts: [number, number][] = values.map((v, i) => [
      PAD_X + (i / (values.length - 1)) * innerW,
      H - PAD_Y - (v / max) * (H - PAD_Y * 2),
    ])
    let line = `M${pts[0][0]},${pts[0][1]}`
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1][0] + pts[i][0]) / 2
      line += ` C${mx},${pts[i - 1][1]} ${mx},${pts[i][1]} ${pts[i][0]},${pts[i][1]}`
    }
    const area = `${line} L${pts[pts.length - 1][0]},${H} L${pts[0][0]},${H} Z`
    return { line, area, H, last: pts[pts.length - 1] }
  }, [values, width])

  return (
    <div className="acct-chart" ref={wrapRef}>
      {paths ? (
        <svg
          className="acct-chart-svg"
          width={width}
          height={paths.H}
          viewBox={`0 0 ${width} ${paths.H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Daily net revenue from ${labels[0]} to ${labels[labels.length - 1]}`}
        >
          <defs>
            <linearGradient id="acct-daily-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.3" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={paths.area} fill="url(#acct-daily-fill)" />
          <path
            d={paths.line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={paths.last[0]} cy={paths.last[1]} r="3.5" fill="currentColor" />
        </svg>
      ) : (
        <div className="acct-chart-placeholder" aria-hidden />
      )}
    </div>
  )
}

export function AccountingPage({ businessId, refreshKey = 0 }: { businessId: string; refreshKey?: number }) {
  const [range, setRange]           = useState<DateRange>('month')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo]     = useState('')

  const [summary, setSummary]       = useState<AccountingSummary | null>(null)
  const [ledger, setLedger]         = useState<AccountingLedgerResponse | null>(null)
  const [series, setSeries]         = useState<AccountingDailyRevenueSeries | null>(null)

  const [summaryLoading, setSummaryLoading] = useState(false)
  const [ledgerLoading, setLedgerLoading]   = useState(false)
  const [summaryError, setSummaryError]     = useState<string | null>(null)
  const [ledgerError, setLedgerError]       = useState<string | null>(null)
  const [payFilter, setPayFilter]           = useState<PayFilter>('all')
  const [ledgerPage, setLedgerPage]         = useState(0)

  const [fromStr, toStr] = rangeToFromTo(range, customFrom, customTo)

  const fetchSummary = useCallback(async () => {
    if (!businessId) return
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    setSummaryLoading(true)
    setSummaryError(null)
    try {
      const sum = await scannyApi.accounting.getSummary(businessId, fromStr, toStr, tz)
      setSummary(sum)
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Failed to load summary')
    } finally {
      setSummaryLoading(false)
    }
    try {
      const srv = await scannyApi.accounting.getDailyRevenue(businessId, 30, tz)
      setSeries(srv)
    } catch {
      // optional chart
    }
  }, [businessId, fromStr, toStr, refreshKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchLedger = useCallback(async () => {
    if (!businessId) return
    setLedgerLoading(true)
    setLedgerError(null)
    try {
      const result = await scannyApi.accounting.getLedger(businessId, {
        from: fromStr,
        to: toStr,
        entryType: payFilter === 'all' ? undefined : payFilter,
        page: ledgerPage,
        size: PAGE_SIZE,
      })
      setLedger(result)
    } catch (err) {
      setLedgerError(err instanceof Error ? err.message : 'Failed to load ledger')
    } finally {
      setLedgerLoading(false)
    }
  }, [businessId, fromStr, toStr, payFilter, ledgerPage, refreshKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setLedgerPage(0) }, [businessId, fromStr, toStr, payFilter])
  useEffect(() => { void fetchSummary() }, [fetchSummary])
  useEffect(() => { void fetchLedger()  }, [fetchLedger])

  function handleExport() {
    scannyApi.accounting.triggerCsvExport(businessId, fromStr, toStr)
  }

  const totalLedgerPages = ledger ? Math.max(1, ledger.totalPages) : 1
  const canPrev = ledgerPage > 0
  const canNext = ledgerPage < totalLedgerPages - 1
  const rangeLabel = RANGES.find((r) => r.key === range)?.label ?? range

  return (
    <section className="acct-page" style={{ fontFamily: FONT }}>
      <header className="acct-header">
        <div className="acct-title">
          <Landmark size={18} />
          <div>
            <h2>Books & ledger</h2>
            <p>Net payout, fees, COGS, and every money movement.</p>
          </div>
        </div>
        <div className="acct-actions">
          <Button
            variant="outline" size="sm" className="h-8 gap-1.5"
            onClick={() => { void fetchSummary(); void fetchLedger() }}
            disabled={summaryLoading || ledgerLoading}
          >
            <RefreshCw size={13} className={summaryLoading || ledgerLoading ? 'animate-spin' : ''} />
            Refresh
          </Button>
          <Button
            variant="outline" size="sm" className="h-8 gap-1.5"
            onClick={() => void handleExport()}
          >
            <ArrowDownToLine size={13} />
            Export CSV
          </Button>
        </div>
      </header>

      <div className="acct-range">
        <div className="acct-range-tabs" aria-label="Accounting range">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              className={range === r.key ? 'active' : ''}
              onClick={() => setRange(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <div className="acct-custom-dates">
            <label>
              From
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </label>
            <label>
              To
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </label>
          </div>
        )}
      </div>

      {summaryError && (
        <div className="acct-error">
          <AlertCircle size={15} />
          {summaryError}
        </div>
      )}

      {summaryLoading && !summary ? (
        <div className="acct-loading">
          <Loader2 size={24} className="animate-spin" />
        </div>
      ) : summary ? (
        <div className="acct-body">
          <aside className="acct-statement">
            <div className="acct-statement-head">
              <span>Profit & loss</span>
              <em>{rangeLabel}</em>
            </div>
            <MoneyRow label="Gross billed" value={currency(summary.grossRevenue)} hint="Incl. service fees" />
            <MoneyRow label="Service fees" value={`− ${currency(summary.totalServiceFees)}`} tone="out" hint={`PSO ${currency(summary.totalPsoFees)} · Platform ${currency(summary.totalPlatformFees)}`} />
            <MoneyRow label="Net to you" value={currency(summary.netRevenue)} tone="in" hint="Merchant payout" />
            <MoneyRow label="COGS" value={`− ${currency(summary.totalCogs)}`} tone="out" hint="Recipe cost" />
            <MoneyRow
              label="Gross profit"
              value={currency(summary.grossProfit)}
              tone="net"
              hint={`Margin ${summary.marginPercent.toFixed(1)}%`}
            />
            <div className="acct-statement-divider" />
            <MoneyRow
              label="Outstanding"
              value={currency(summary.outstandingRevenue)}
              tone="out"
              hint={`${summary.unpaidOrderCount} unpaid`}
            />
            <div className="acct-channels">
              <div>
                <span>MoMo</span>
                <strong>{currency(summary.momoNetRevenue)}</strong>
                <em>{summary.momoOrderCount} orders</em>
              </div>
              <div>
                <span>Cash</span>
                <strong>{currency(summary.cashNetRevenue)}</strong>
                <em>{summary.cashOrderCount} orders</em>
              </div>
            </div>
          </aside>

          <div className="acct-side">
            <div className="acct-panel">
              <div className="acct-panel-head">
                <h3>Fee split</h3>
                <span>{currency(summary.totalServiceFees)}</span>
              </div>
              <div className="acct-fee-bars">
                {[
                  { label: 'PSO (MoMo)', value: summary.totalPsoFees, color: '#b45309' },
                  { label: 'Platform', value: summary.totalPlatformFees, color: '#4338ca' },
                ].map(({ label, value, color }) => {
                  const total = summary.totalServiceFees || 1
                  const pctVal = (value / total) * 100
                  return (
                    <div key={label} className="acct-fee-row">
                      <div className="acct-fee-meta">
                        <span>{label}</span>
                        <strong>{currency(value)} · {pctVal.toFixed(0)}%</strong>
                      </div>
                      <div className="acct-fee-track">
                        <span style={{ width: `${pctVal}%`, background: color }} />
                      </div>
                    </div>
                  )
                })}
              </div>
              {(summary.totalPsoFees > 0 || summary.totalPlatformFees > 0) && (
                <p className="acct-fee-note">
                  <BadgeDollarSign size={13} />
                  Fees leave gross billed before your net payout. Sales page shows floor activity; this page shows the books.
                </p>
              )}
            </div>

            {series && series.netRevenue.some((v) => v > 0) && (
              <div className="acct-panel">
                <div className="acct-panel-head">
                  <h3>Daily net (30d)</h3>
                  <span>{series.labels[0]} – {series.labels[series.labels.length - 1]}</span>
                </div>
                <DailyNetChart labels={series.labels} values={series.netRevenue} />
              </div>
            )}
          </div>
        </div>
      ) : null}

      <div className="acct-ledger">
        <div className="acct-ledger-head">
          <div>
            <h3>Transaction ledger</h3>
            {ledger && <span>{ledger.totalEntries} entries</span>}
          </div>
          <div className="acct-ledger-filters">
            {(['all', 'PAYMENT', 'REFUND'] as PayFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                className={payFilter === f ? 'active' : ''}
                onClick={() => setPayFilter(f)}
              >
                {f === 'all' ? 'All' : f}
              </button>
            ))}
          </div>
        </div>

        {ledgerError && (
          <div className="acct-error acct-error--inline">
            <AlertCircle size={14} />
            {ledgerError}
          </div>
        )}

        {ledgerLoading ? (
          <div className="acct-loading">
            <Loader2 size={22} className="animate-spin" />
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="acct-table">
              <thead>
                <tr>
                  {['Date', 'Method', 'Gross', 'Net', 'COGS', 'Profit', 'Entry', 'Order'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(!ledger || ledger.entries.length === 0) ? (
                  <tr>
                    <td colSpan={8} className="acct-empty-cell">
                      No transactions found for this period.
                    </td>
                  </tr>
                ) : ledger.entries.map((e) => (
                  <tr key={e.orderId}>
                    <td className="acct-muted">{shortDate(e.createdAt)}</td>
                    <td>
                      <span className={`acct-method acct-method--${e.paymentMethod === 'CASH' ? 'cash' : 'momo'}`}>
                        {e.paymentMethod}
                      </span>
                    </td>
                    <td className="acct-num">{currency(e.grossAmount)}</td>
                    <td className="acct-num acct-num--in">{currency(e.netAmount)}</td>
                    <td className="acct-num acct-muted">{currency(e.cogs)}</td>
                    <td className={`acct-num ${e.profit >= 0 ? 'acct-num--in' : 'acct-num--out'}`}>
                      {currency(e.profit)}
                    </td>
                    <td><PayBadge status={e.paymentStatus} /></td>
                    <td><PayBadge status={e.orderStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {ledger && ledger.totalPages > 1 && (
          <div className="acct-pager">
            <span>
              Page {ledgerPage + 1} of {totalLedgerPages} · {ledger.totalEntries} entries
            </span>
            <div>
              <Button
                variant="outline" size="sm" className="h-7 px-2"
                disabled={!canPrev || ledgerLoading}
                onClick={() => setLedgerPage((p) => p - 1)}
              >
                <ChevronLeft size={14} />
              </Button>
              <Button
                variant="outline" size="sm" className="h-7 px-2"
                disabled={!canNext || ledgerLoading}
                onClick={() => setLedgerPage((p) => p + 1)}
              >
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
