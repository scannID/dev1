import { type TicketClass } from './types'
import { shortId } from './format'

export const DEFAULT_CLASSES: TicketClass[] = [
  { id: shortId(), name: 'Ordinary', fee: '', capacity: '' },
  { id: shortId(), name: 'VIP', fee: '', capacity: '' },
]

export const PRESET_NAMES = ['Ordinary', 'VIP', 'VVIP']

/* ─── Event categories ───────────────────────────────────────────────── */
export const EVENT_CATEGORIES = [
  'Music, Arts & Culture',
  'Wildlife & Nature',
  'Conferences',
  'Launch Parties',
  'Networking Events',
  'Retreats',
  'Product Launches',
  'Expos & Fairs',
  'Performances',
  'Membership Tickets',
  'Sports',
] as const

export const UG_BANKS = [
  'Stanbic Bank',
  'Absa Bank',
  'Centenary Bank',
  'Equity Bank',
  'dfcu Bank',
  'Orient Bank',
  'Bank of Africa',
  'Cairo Bank',
  'Housing Finance Bank',
  'Other',
] as const
