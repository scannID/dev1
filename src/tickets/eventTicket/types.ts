import { EVENT_CATEGORIES } from './constants'

/* ─── Types ─────────────────────────────────────────────────────────── */
export type TemplateId = 'classic' | 'festival' | 'minimal' | 'gold'

export type TicketClass = {
  id: string
  name: string
  fee: string
  /** Max tickets for this class; empty = unlimited */
  capacity: string
  saleEndsAt?: string
  presaleCode?: string
}

export type TableOption = {
  id: string
  name: string
  seats: string
  price: string
  /** How many of this table package can sell; empty = unlimited */
  capacity: string
  saleEndsAt?: string
}

export type EventTicketVisual = {
  eventName: string
  date: string
  time?: string
  saleStartsDate?: string
  saleStartsTime?: string
  saleEndsDate?: string
  saleEndsTime?: string
  location?: string
  host?: string
  hostContact?: string
  paymentDetails: string
  template: TemplateId
  ticketClasses: TicketClass[]
  tables: TableOption[]
  ticketId: string
  /** "Event ID" on the event shell, "Ticket ID" on an attendee's purchased pass. */
  idLabel?: string
  selectedClass: string
  purchaseUrl?: string
  managerUrl?: string
  eventImageUrl?: string
  queueEnabled?: boolean
}

export type TicketData = EventTicketVisual

export type PromoteStep =
  | 'idle'
  | 'form'      // collecting phone + category + venue coords
  | 'paying'    // waiting for MoMo confirmation
  | 'active'    // promotion confirmed
  | 'error'

export type EventCategory = typeof EVENT_CATEGORIES[number]

/* ─── Form ──────────────────────────────────────────────────────────── */
export type PaymentMethod = 'MOBILE_MONEY' | 'BANK_ACCOUNT'

export type FormState = {
  eventName: string
  date: string
  time: string
  saleStartsDate?: string
  saleStartsTime?: string
  saleEndsDate?: string
  saleEndsTime?: string
  location: string
  host: string
  hostContact: string
  category: EventCategory | ''
  paymentMethod: PaymentMethod | ''
  mobileProvider: 'MTN' | 'Airtel'
  mobileNumber: string
  bankName: string
  bankAccountNumber: string
  template: TemplateId
  ticketClasses: TicketClass[]
  tables: TableOption[]
  eventImageUrl: string
  queueEnabled?: boolean
  /** 'standard' = free creation only; 'promoted' = pay to push into restaurant feeds */
  eventMode: 'standard' | 'promoted'
  /** MoMo number to charge the promotion fee (promoted mode only) */
  promoPhone: string
  promoProvider: 'MTN' | 'Airtel'
  /** Which promotion tier: LOCAL (5 km) | CITY (20 km) | BOOST (all restaurants) */
  promoTier: 'LOCAL' | 'CITY' | 'BOOST'
}
