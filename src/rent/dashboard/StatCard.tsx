export function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div
      style={{
        background: 'var(--card)',
        borderRadius: 8,
        border: '1px solid var(--border)',
        padding: '12px 14px',
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--muted-foreground)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
        }}
      >
        {label}
      </p>
      <p style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 800, color: color ?? 'var(--foreground)' }}>
        {value}
      </p>
    </div>
  )
}
