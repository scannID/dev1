import type { BusinessType } from '../api/types'

/**
 * Backend {@code BusinessType} serializes as UPPER_SNAKE (HOTEL, RESTAURANT).
 * Older clients and DTOs used PascalCase (Hotel, Restaurant). Normalize once
 * at the edge so the rest of the UI can keep using PascalCase.
 */
export function normalizeBusinessType(raw: string | null | undefined): BusinessType {
  const key = String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_')

  switch (key) {
    case 'HOTEL':
      return 'Hotel'
    case 'BAR':
      return 'Bar'
    case 'SCHOOL':
      return 'School'
    case 'BOUTIQUE':
    case 'RETAIL':
      return 'Boutique'
    case 'RESTAURANT':
    default:
      return 'Restaurant'
  }
}

export function isHotelBusiness(type: string | null | undefined): boolean {
  return normalizeBusinessType(type) === 'Hotel'
}

/** First-visit offers / CRM gifts — restaurants only (not hotels). */
export function businessSupportsOffers(type: string | null | undefined): boolean {
  return normalizeBusinessType(type) === 'Restaurant'
}
