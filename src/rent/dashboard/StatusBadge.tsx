const STATUS_STYLES: Record<string, { bg: string; color: string }> = {
  PAID: { bg: 'color-mix(in srgb, #059669 18%, transparent)', color: '#059669' },
  UNPAID: { bg: 'color-mix(in srgb, #dc2626 16%, transparent)', color: '#dc2626' },
  PARTIAL: { bg: 'color-mix(in srgb, #d97706 18%, transparent)', color: '#d97706' },
  OVERDUE: { bg: 'color-mix(in srgb, #e11d48 16%, transparent)', color: '#e11d48' },
  WAIVED: { bg: 'color-mix(in srgb, var(--muted-foreground) 14%, transparent)', color: 'var(--muted-foreground)' },
}

export function StatusBadge({ status, isVacant }: { status: string; isVacant?: boolean }) {
  const s = STATUS_STYLES[status] ?? { bg: 'color-mix(in srgb, var(--muted-foreground) 14%, transparent)', color: 'var(--muted-foreground)' }
  
  // Override with red styling for vacant units
  const finalStyle = isVacant 
    ? { bg: 'rgb(254, 226, 226)', color: 'rgb(239, 68, 68)' }
    : s
  
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 700,
        background: finalStyle.bg,
        color: finalStyle.color,
        border: isVacant ? '1px solid rgb(239, 68, 68)' : 'none',
      }}
    >
      {status}
    </span>
  )
}
