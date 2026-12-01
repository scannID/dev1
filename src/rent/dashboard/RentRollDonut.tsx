import { useState } from 'react'

export type RentRollSlice = {
  name: string
  value: number
  color: string
}

type Props = {
  slices: RentRollSlice[]
}

function polarToXY(angleDeg: number, r: number, cx: number, cy: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function arcPath(
  startDeg: number,
  endDeg: number,
  outerR: number,
  innerR: number,
  cx: number,
  cy: number,
): string {
  const GAP = 2
  const s = startDeg + GAP / 2
  const e = endDeg - GAP / 2
  if (e - s <= 0) return ''
  const largeArc = e - s > 180 ? 1 : 0
  const o1 = polarToXY(s, outerR, cx, cy)
  const o2 = polarToXY(e, outerR, cx, cy)
  const i1 = polarToXY(e, innerR, cx, cy)
  const i2 = polarToXY(s, innerR, cx, cy)
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${o2.x} ${o2.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${i2.x} ${i2.y}`,
    'Z',
  ].join(' ')
}

/** Original Rent Roll donut — hover slices + legend + payment rate. */
export function RentRollDonut({ slices }: Props) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const chartData = slices.filter((d) => d.value > 0)
  const total = chartData.reduce((s, d) => s + d.value, 0)
  const paidCount = slices.find((s) => s.name === 'Paid')?.value ?? 0
  const paidPct = total > 0 ? Math.round((paidCount / total) * 100) : 0

  const SIZE = 160
  const CX = SIZE / 2
  const CY = SIZE / 2
  const OUTER_R = 68
  const INNER_R = 44

  if (total === 0) {
    return (
      <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 13, textAlign: 'center', width: '100%' }}>
        No tenant charges this period.
      </p>
    )
  }

  let cursor = 0
  const arcs = chartData.map((seg, i) => {
    const frac = seg.value / total
    const start = cursor * 360
    cursor += frac
    return { ...seg, i, frac, start, end: cursor * 360 }
  })

  const active = hoveredIdx !== null ? arcs[hoveredIdx] : null
  const centreLabel = active ? active.name : `${paidPct}%`
  const centreValue = active ? active.value.toLocaleString() : total.toLocaleString()
  const centreSub = active ? 'units' : 'total units'

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', width: '100%' }}>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{ display: 'block', overflow: 'visible' }}
          role="img"
          aria-label="Payment status donut chart"
        >
          {arcs.map((seg) => {
            const isHovered = hoveredIdx === seg.i
            const isAny = hoveredIdx !== null
            return (
              <path
                key={seg.name}
                d={arcPath(seg.start, seg.end, OUTER_R, INNER_R, CX, CY)}
                fill={seg.color}
                opacity={isAny && !isHovered ? 0.4 : 1}
                style={{
                  transformOrigin: `${CX}px ${CY}px`,
                  transform: `scale(${isHovered ? 1.05 : 1})`,
                  transition: 'opacity 0.15s, transform 0.15s',
                  cursor: 'pointer',
                }}
                onPointerEnter={() => setHoveredIdx(seg.i)}
                onPointerLeave={() => setHoveredIdx(null)}
              >
                <title>
                  {seg.name}: {seg.value.toLocaleString()} units
                </title>
              </path>
            )
          })}

          <text
            x={CX}
            y={CY - 10}
            textAnchor="middle"
            fontSize="8"
            fill="var(--muted-foreground)"
            fontFamily="'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
            fontWeight="500"
          >
            {centreLabel}
          </text>
          <text
            x={CX}
            y={CY + 6}
            textAnchor="middle"
            fontSize="13"
            fill="var(--foreground)"
            fontFamily="'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
            fontWeight="700"
          >
            {centreValue}
          </text>
          <text
            x={CX}
            y={CY + 18}
            textAnchor="middle"
            fontSize="7"
            fill="var(--muted-foreground)"
            fontFamily="'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
          >
            {centreSub}
          </text>
        </svg>
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {arcs.map((seg) => {
          const isHovered = hoveredIdx === seg.i
          return (
            <div
              key={seg.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 6px',
                borderRadius: 7,
                background: isHovered ? 'var(--muted)' : 'transparent',
                cursor: 'pointer',
                transition: 'background 0.12s',
              }}
              onPointerEnter={() => setHoveredIdx(seg.i)}
              onPointerLeave={() => setHoveredIdx(null)}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 3,
                  background: seg.color,
                  flexShrink: 0,
                  opacity: hoveredIdx !== null && !isHovered ? 0.4 : 1,
                  transition: 'opacity 0.15s',
                }}
              />
              <span
                style={{
                  fontSize: 12,
                  color: isHovered ? 'var(--foreground)' : 'var(--muted-foreground)',
                  fontWeight: isHovered ? 600 : 400,
                  transition: 'color 0.12s',
                  flex: 1,
                }}
              >
                {seg.name}
              </span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: isHovered ? seg.color : 'var(--foreground)',
                  fontVariantNumeric: 'tabular-nums',
                  transition: 'color 0.12s',
                }}
              >
                {seg.value.toLocaleString()}
              </span>
            </div>
          )
        })}

        <div style={{ marginTop: 4, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 500,
                color: 'var(--muted-foreground)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              Payment rate
            </span>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#10b981' }}>{paidPct}%</span>
          </div>
          <div
            style={{
              height: 5,
              background: 'var(--muted)',
              borderRadius: 3,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${paidPct}%`,
                height: '100%',
                background: '#10b981',
                borderRadius: 3,
                transition: 'width 0.6s cubic-bezier(0.4,0,0.2,1)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
