/**
 * Uganda phone display / validate helpers.
 * Storage and API payloads stay caller-owned (trim / digits-only as today).
 */

export type MoMoProvider = 'MTN' | 'Airtel' | null

const MTN_PREFIXES = ['077', '078', '079', '076']
const AIRTEL_PREFIXES = ['075', '070', '074']

export function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, '')
}

/** Digits → local `0…` display hint (strips 256, caps 10). */
export function toUgLocalHint(value: string): string {
  const digits = digitsOnly(value)
  if (!digits) return ''
  if (digits.startsWith('256')) {
    const local = digits.slice(3)
    if (local.startsWith('0')) return local.slice(0, 10)
    return `0${local}`.slice(0, 10)
  }
  if (digits.startsWith('7')) {
    return `0${digits}`.slice(0, 10)
  }
  return digits.slice(0, 10)
}

/** @deprecated Prefer toUgLocalHint — kept for existing imports. */
export const formatUgPhoneHint = toUgLocalHint

/** Customer checkout local UG format: 07XXXXXXXX / 06XXXXXXXX. */
export function isValidUgLocal(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter your mobile money number'
  const digits = digitsOnly(trimmed)
  if (digits.length === 10 && /^0[67]\d{8}$/.test(digits)) return null
  if (digits.length < 10) return 'Enter a valid UG number starting with 0 (07XXXXXXXX)'
  return 'Use a valid UG number starting with 0 (07XXXXXXXX)'
}

/** Stricter history lookup check (same regex, shorter message). */
export function isValidUgLocalStrict(value: string): string | null {
  const digits = digitsOnly(value)
  if (!/^0[67]\d{8}$/.test(digits)) {
    return 'Use a UG number that starts with 0 (07XXXXXXXX)'
  }
  return null
}

export function detectMoMoProvider(phone: string): MoMoProvider {
  const digits = digitsOnly(phone)
  const local = digits.startsWith('256') ? '0' + digits.slice(3) : digits
  const prefix3 = local.slice(0, 3)
  if (MTN_PREFIXES.includes(prefix3)) return 'MTN'
  if (AIRTEL_PREFIXES.includes(prefix3)) return 'Airtel'
  return null
}

/** Admin / merchant destination APIs often expect AIRTEL (uppercase). */
export function toApiMoMoProvider(provider: MoMoProvider): 'MTN' | 'AIRTEL' | null {
  if (provider === 'MTN') return 'MTN'
  if (provider === 'Airtel') return 'AIRTEL'
  return null
}

export function maskUgPhone(phone: string): string {
  const digits = digitsOnly(phone)
  if (digits.length < 6) return phone
  return `${digits.slice(0, 3)}•••${digits.slice(-3)}`
}
