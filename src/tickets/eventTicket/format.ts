import QRCode from 'qrcode'
import { type FormState } from './types'

/* ─── Helpers ───────────────────────────────────────────────────────── */
export function currency(val: string) {
  const n = Number(String(val).replace(/[^0-9]/g, ''))
  if (!n) return 'UGX —'
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(n)
}

export function fmtDate(d: string) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-UG', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })
}

export function fmtDateShort(d: string) {
  if (!d) return 'TBD'
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fmtTime(t: string) {
  if (!t) return 'TBD'
  const [h, m] = t.split(':').map(Number)
  if (Number.isNaN(h)) return t
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hour = ((h + 11) % 12) + 1
  return `${String(hour).padStart(2, '0')}:${String(m || 0).padStart(2, '0')} ${ampm}`
}

export function parseJsonObject(raw?: string): Record<string, unknown> {
  if (!raw) return {}
  const parse = (input: string): unknown => {
    try {
      return JSON.parse(input) as unknown
    } catch {
      return null
    }
  }
  try {
    const parsed = parse(raw)
    if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>
    if (typeof parsed === 'string') {
      const nested = parse(parsed)
      if (nested && typeof nested === 'object') return nested as Record<string, unknown>
    }
    const normalized = raw
      .replace(/([{,]\s*)'([^']+)'\s*:/g, '$1"$2":')
      .replace(/:\s*'([^']*)'/g, ': "$1"')
    const lenient = parse(normalized)
    return lenient && typeof lenient === 'object' ? (lenient as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Phone can't open localhost or a different LAN IP — rewrite to the current scan base. */
export function rewriteScanUrl(url: string) {
  if (!url) return url
  try {
    const parsed = new URL(url)
    const configured = String(import.meta.env.VITE_SCAN_BASE_URL || '').replace(/\/$/, '')
    const preferConfigured = configured && !/localhost|127\.0\.0\.1/i.test(configured)
    const isLocal =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      /^10\.\d+\.\d+\.\d+$/.test(parsed.hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(parsed.hostname) ||
      /^192\.168\.\d+\.\d+$/.test(parsed.hostname)
    if (isLocal) {
      const origin = preferConfigured
        ? configured
        : typeof window !== 'undefined'
          ? window.location.origin
          : 'http://localhost:5173'
      return `${origin}${parsed.pathname}${parsed.search}${parsed.hash}`
    }
    return url
  } catch {
    return url
  }
}

export async function makeEventQrDataUrl(link: string, size = 320, darkColor = '#000000') {
  return QRCode.toDataURL(link, {
    color: { dark: darkColor, light: '#ffffff' },
    margin: 4,
    width: size,
    errorCorrectionLevel: 'H',
  })
}

export function uid() {
  return 'ERI-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase()
}

export function shortId() {
  return Math.random().toString(36).slice(2, 8)
}

export const CLASS_ACCENT: Record<string, string> = {
  Ordinary: '#0f766e',
  VIP: '#7c3aed',
  VVIP: '#b45309',
}

export function classAccent(name: string) {
  return CLASS_ACCENT[name] ?? '#2563eb'
}

export function moneyUgx(amount: number, currency = 'UGX') {
  return new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: currency || 'UGX',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function normalizeTrackQuery(raw: string) {
  const cleaned = raw.trim()
  if (!cleaned) return ''
  const fromText = cleaned.match(/\b(ERI-[A-Z0-9-]{5,}|TKT-[A-Z0-9-]{5,})\b/i)
  const fromPath = cleaned.match(/(?:^|\/)(ERI-[A-Z0-9-]{5,}|TKT-[A-Z0-9-]{5,})(?:$|[/?#])/i)
  const token = fromText?.[1] ?? fromPath?.[1] ?? cleaned
  return token.replace(/^#/, '').toUpperCase()
}

export function hostInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SC'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function formatPaymentDetails(form: FormState): string {
  if (form.paymentMethod === 'MOBILE_MONEY') {
    return `${form.mobileProvider} · ${form.mobileNumber.trim()}`
  }
  if (form.paymentMethod === 'BANK_ACCOUNT') {
    return `${form.bankName.trim()} · ${form.bankAccountNumber.trim()}`
  }
  return ''
}
