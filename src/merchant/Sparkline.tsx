export function Sparkline({ data, color = '#10b981' }: { data: number[]; color?: string }) {
  if (data.length === 0) return null

  const max = Math.max(...data)
  const min = Math.min(...data)
  const range = max - min || 1
  const n = Math.max(data.length - 1, 1)

  const points = data.map((value, index): [number, number] => {
    const x = (index / n) * 100
    const y = 100 - ((value - min) / range) * 80 - 10
    return [x, y]
  })

  let linePath = `M${points[0][0]},${points[0][1]}`
  for (let i = 1; i < points.length; i++) {
    const mx = (points[i - 1][0] + points[i][0]) / 2
    linePath += ` C${mx},${points[i - 1][1]} ${mx},${points[i][1]} ${points[i][0]},${points[i][1]}`
  }
  const last = points[points.length - 1]
  const first = points[0]
  const areaPath = `${linePath} L${last[0]},100 L${first[0]},100 Z`

  const gradientId = `gradient-${color.replace(/[^a-z0-9]/gi, '')}`

  return (
    <svg className="sparkline-chart" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
