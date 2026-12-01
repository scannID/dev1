export function money(n: number, currency = 'UGX') {
  return `${n.toLocaleString()} ${currency}`
}

export function periodDisplay(label: string) {
  try {
    const [year, month] = label.split('-').map(Number)
    return new Date(year, month - 1).toLocaleDateString([], { month: 'long', year: 'numeric' })
  } catch {
    return label
  }
}

export function currentPeriod(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function daysUntil(iso: string | null): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return null
  return Math.ceil((t - Date.now()) / (1000 * 60 * 60 * 24))
}
