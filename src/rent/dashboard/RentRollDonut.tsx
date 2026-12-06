import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { currentPeriod, periodDisplay } from './format'

const MONTH_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
]

function yearOptions(maxPeriod: string): number[] {
  const maxYear = Number(maxPeriod.slice(0, 4)) || new Date().getFullYear()
  const years: number[] = []
  for (let y = maxYear; y >= maxYear - 8; y--) years.push(y)
  return years
}

function parsePeriod(period: string): { year: string; month: string } {
  const [y, m] = (period || currentPeriod()).split('-')
  return { year: y || String(new Date().getFullYear()), month: m || '01' }
}

const selectStyle: CSSProperties = {
  height: 32,
  padding: '0 28px 0 10px',
  borderRadius: 8,
  border: '1.5px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'inherit',
  cursor: 'pointer',
  appearance: 'none' as const,
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 8px center',
}

export type RentRollSlice = {
  name: string
  value: number
  color: string
}

/** Kept for call-site compat. */
export type RidgeObservation = {
  status: string
  amount: number
  color: string
}

export type RentRollSeriesPoint = {
  label: string
  allUnits: number
  occupied: number
  arrears: number
  /** All-units rent − occupied (vacant / unleased book). */
  vacant: number
}

type Props = {
  slices?: RentRollSlice[]
  observations?: RidgeObservation[]
  /** Month points from backend rent-book series (portfolio totals). */
  series?: RentRollSeriesPoint[]
  currency?: string
  /** YYYY-MM — drives backend dashboard period. */
  period?: string
  onPeriodChange?: (period: string) => void
  loading?: boolean
}

const VW = 600
const VH = 220
const PL = 44
const PR = 12
const PT = 16
const PB = 28
const CW = VW - PL - PR
const CH = VH - PT - PB

const SERIES_META = [
  { key: 'allUnits' as const, label: 'All units', color: '#5ac8fa' },
  { key: 'occupied' as const, label: 'Occupied', color: '#34d399' },
  { key: 'arrears' as const, label: 'Arrears', color: '#f07848' },
  { key: 'vacant' as const, label: 'Vacant rent', color: '#94a3b8' },
]

function tx(i: number, n: number) {
  return PL + (i / Math.max(n - 1, 1)) * CW
}
function ty(v: number, max: number) {
  return PT + CH - (v / Math.max(max, 1)) * CH
}

function smooth(pts: [number, number][]) {
  if (pts.length < 2) return ''
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const mx = (pts[i - 1][0] + pts[i][0]) / 2
    d += ` C${mx},${pts[i - 1][1]} ${mx},${pts[i][1]} ${pts[i][0]},${pts[i][1]}`
  }
  return d
}

function areaPath(pts: [number, number][]) {
  const last = pts[pts.length - 1]
  const first = pts[0]
  return `${smooth(pts)} L${last[0]},${VH - PB} L${first[0]},${VH - PB} Z`
}

function fmt(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(v >= 10_000 ? 0 : 1)}k`
  return String(Math.round(v))
}

function moneyLabel(amount: number, currency: string) {
  return `${amount.toLocaleString()} ${currency}`
}

function xStep(n: number) {
  if (n <= 7) return 1
  if (n <= 16) return 2
  return Math.ceil(n / 7)
}

/** MetricsHero-style chart — live period from backend, month/year selector. */
function RentBookActivityChart({
  points,
  currency,
  period,
  onPeriodChange,
  loading,
}: {
  points: RentRollSeriesPoint[]
  currency: string
  period: string
  onPeriodChange?: (period: string) => void
  loading?: boolean
}) {
  const gid = useId().replace(/:/g, '')
  const chartRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const data = useMemo(() => {
    if (points.length === 0) {
      return [
        { label: '—', allUnits: 0, occupied: 0, arrears: 0, vacant: 0 },
        { label: '—', allUnits: 0, occupied: 0, arrears: 0, vacant: 0 },
      ]
    }
    if (points.length === 1) {
      const p = points[0]
      return [p, { ...p }]
    }
    return points
  }, [points])

  const n = data.length
  const yMax = Math.max(
    1,
    ...data.flatMap((p) => [p.allUnits, p.occupied, p.arrears, p.vacant]),
  )

  const paths = SERIES_META.map((meta) => {
    const pts = data.map((p, i): [number, number] => [tx(i, n), ty(p[meta.key], yMax)])
    return { ...meta, pts, line: smooth(pts), area: areaPath(pts) }
  })

  // Header totals = selected end-month (last point), not sum across the series.
  const endPoint = points.length > 0 ? points[points.length - 1] : null
  const totals = SERIES_META.map((meta) => ({
    ...meta,
    total: endPoint ? endPoint[meta.key] : 0,
  }))

  const yTicks = [0.25, 0.5, 0.75, 1].map((f) => Math.round(yMax * f))
  const step = xStep(n)

  const indexFromClientX = useCallback(
    (clientX: number) => {
      const el = chartRef.current
      if (!el || n < 1) return null
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0) return null
      const svgX = ((clientX - rect.left) / rect.width) * VW
      const plotX = Math.min(Math.max(svgX, PL), VW - PR)
      const t = (plotX - PL) / Math.max(CW, 1)
      return Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))))
    },
    [n],
  )

  const onChartPointer = useCallback(
    (e: ReactPointerEvent) => {
      const idx = indexFromClientX(e.clientX)
      if (idx !== null) setActiveIndex(idx)
    },
    [indexFromClientX],
  )

  const active =
    activeIndex !== null && activeIndex >= 0 && activeIndex < n
      ? {
          i: activeIndex,
          label: data[activeIndex].label,
          row: data[activeIndex],
          x: tx(activeIndex, n),
        }
      : null

  const tooltipLeftPct = active ? (active.x / VW) * 100 : 0
  const tooltipSide = tooltipLeftPct > 62 ? 'right' : 'left'
  const maxPeriod = currentPeriod()
  const { year, month } = parsePeriod(period)
  const years = yearOptions(maxPeriod)
  const maxMonthForYear = year === maxPeriod.slice(0, 4) ? maxPeriod.slice(5, 7) : '12'

  function setMonth(nextMonth: string) {
    const m = nextMonth > maxMonthForYear && year === maxPeriod.slice(0, 4) ? maxMonthForYear : nextMonth
    onPeriodChange?.(`${year}-${m}`)
    setActiveIndex(null)
  }

  function setYear(nextYear: string) {
    let m = month
    if (nextYear === maxPeriod.slice(0, 4) && m > maxPeriod.slice(5, 7)) {
      m = maxPeriod.slice(5, 7)
    }
    onPeriodChange?.(`${nextYear}-${m}`)
    setActiveIndex(null)
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 260,
        background: 'var(--card)',
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--border)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          padding: '12px 16px 0',
        }}
      >
        <div>
          <p
            style={{
              margin: 0,
              fontSize: 9,
              fontWeight: 600,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'var(--muted-foreground)',
            }}
          >
            Rent book
          </p>
          <p style={{ margin: '2px 0 0', fontSize: 13, fontWeight: 700, color: 'var(--foreground)' }}>
            {periodDisplay(period)}
            {loading ? ' · Loading…' : ''}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ display: 'grid', gap: 2 }}>
            <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--muted-foreground)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Month
            </span>
            <select
              aria-label="Month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              style={selectStyle}
            >
              {MONTH_OPTIONS.filter((opt) => year !== maxPeriod.slice(0, 4) || opt.value <= maxMonthForYear).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 2 }}>
            <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--muted-foreground)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Year
            </span>
            <select
              aria-label="Year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              style={selectStyle}
            >
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: '8px 16px 0' }}>
        {totals.map((t) => (
          <div key={t.key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 18, height: 1.5, borderRadius: 2, background: t.color, display: 'inline-block' }} />
            <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{t.label}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: t.color, marginLeft: 2 }}>{fmt(t.total)}</span>
          </div>
        ))}
      </div>

      <div
        ref={chartRef}
        style={{
          flex: 1,
          minHeight: 180,
          padding: '4px 0 0',
          position: 'relative',
          touchAction: 'none',
          cursor: 'crosshair',
          opacity: loading ? 0.55 : 1,
          transition: 'opacity 0.2s',
        }}
        onPointerMove={onChartPointer}
        onPointerDown={onChartPointer}
        onPointerLeave={() => setActiveIndex(null)}
        role="img"
        aria-label={`Rent book for ${periodDisplay(period)}`}
      >
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          style={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            {SERIES_META.map((m) => (
              <linearGradient key={m.key} id={`rb-fill-${gid}-${m.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={m.color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={m.color} stopOpacity="0.02" />
              </linearGradient>
            ))}
            <filter id={`rb-glow-${gid}`} x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {yTicks.map((v, idx) => {
            const y = ty(v, yMax)
            return (
              <g key={`yt-${idx}`}>
                <line
                  x1={PL}
                  y1={y}
                  x2={VW - PR}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth="1"
                  strokeDasharray="4 5"
                />
                <text
                  x={PL - 5}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="8"
                  fill="var(--muted-foreground)"
                  fontFamily="'Outfit Variable', ui-sans-serif, sans-serif"
                >
                  {fmt(v)}
                </text>
              </g>
            )
          })}

          {data.map((p, i) => {
            if (i % step !== 0 && i !== data.length - 1) return null
            return (
              <text
                key={`${p.label}-${i}`}
                x={tx(i, n)}
                y={VH - 6}
                textAnchor="middle"
                fontSize="8"
                fill="var(--muted-foreground)"
                fontFamily="'Outfit Variable', ui-sans-serif, sans-serif"
              >
                {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
              </text>
            )
          })}

          {paths.map((p) => (
            <g key={p.key}>
              <path d={p.area} fill={`url(#rb-fill-${gid}-${p.key})`} />
              <path
                d={p.line}
                fill="none"
                stroke={p.color}
                strokeWidth="1.15"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          ))}

          {active &&
            paths.map((p) => {
              const pt = p.pts[active.i]
              if (!pt) return null
              return (
                <g key={`dot-${p.key}`} filter={`url(#rb-glow-${gid})`}>
                  <circle cx={pt[0]} cy={pt[1]} r="4" fill={p.color} opacity="0.18" />
                  <circle cx={pt[0]} cy={pt[1]} r="2.2" fill={p.color} stroke="#fff" strokeWidth="0.9" />
                </g>
              )
            })}

          {active && (
            <line
              x1={active.x}
              y1={PT}
              x2={active.x}
              y2={VH - PB}
              stroke="var(--foreground)"
              strokeOpacity="0.18"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          )}
        </svg>

        {active && (
          <div
            style={{
              position: 'absolute',
              top: 8,
              ...(tooltipSide === 'left'
                ? { left: `calc(${tooltipLeftPct}% + 10px)` }
                : { right: `calc(${100 - tooltipLeftPct}% + 10px)` }),
              zIndex: 2,
              minWidth: 168,
              maxWidth: 220,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'color-mix(in oklab, var(--card) 92%, var(--foreground) 8%)',
              border: '1px solid var(--border)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.14)',
              pointerEvents: 'none',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: 9,
                fontWeight: 600,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--muted-foreground)',
              }}
            >
              Month
            </p>
            <p style={{ margin: '2px 0 8px', fontSize: 13, fontWeight: 700 }}>{active.label}</p>
            <div style={{ display: 'grid', gap: 5 }}>
              {SERIES_META.map((m) => (
                <div
                  key={m.key}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--muted-foreground)' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: m.color }} />
                    {m.label}
                  </span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 650,
                      color: m.color,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {moneyLabel(active.row[m.key], currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Rent Roll card — period-backed activity graph. */
export function RentRollDonut({
  series = [],
  currency = 'UGX',
  period = currentPeriod(),
  onPeriodChange,
  loading,
}: Props) {
  return (
    <RentBookActivityChart
      points={series}
      currency={currency}
      period={period}
      onPeriodChange={onPeriodChange}
      loading={loading}
    />
  )
}
