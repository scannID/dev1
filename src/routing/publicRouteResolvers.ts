import { MARKETING_SLUGS } from '../marketing/routes'

export function resolveKitchenRoute(): string | null {
  const match = window.location.pathname.match(/^\/kitchen\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveCustomerRoute(): { businessId: string; qrToken: string | null } | null {
  const url = new URL(window.location.href)
  const bid = url.searchParams.get('bid')
  const qr = url.searchParams.get('qr')

  const pathMatch = url.pathname.match(/^\/b\/([^/]+)\/?$/)
  if (pathMatch) {
    return { businessId: decodeURIComponent(pathMatch[1]), qrToken: qr }
  }

  if (bid) {
    return { businessId: bid, qrToken: qr }
  }

  return null
}

export function resolvePayRoute(): string | null {
  const match = window.location.pathname.match(/^\/pay\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveTrackRoute(): string | null {
  const match = window.location.pathname.match(/^\/track\/([^/]+)\/?$/)
  if (match) return decodeURIComponent(match[1])
  return new URL(window.location.href).searchParams.get('track')
}

export function resolveTicketViewRoute(): string | null {
  const match = window.location.pathname.match(/^\/ticket\/view\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveTicketTransferRoute(): string | null {
  const match = window.location.pathname.match(/^\/ticket\/transfer\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveTicketPurchaseRoute(): string | null {
  const match = window.location.pathname.match(/^\/ticket\/([^/]+)\/?$/)
  if (!match) return null
  const token = decodeURIComponent(match[1])
  // Reserved paths under /ticket/* — not event purchase tokens
  if (token === 'gate' || token === 'view') return null
  return token
}

export function resolveEventsRoute(): boolean {
  return /^\/events\/?$/.test(window.location.pathname)
}

export function resolveCreateEventRoute(): boolean {
  return /^\/create-event\/?$/.test(window.location.pathname)
}

export function resolveGateScanRoute(): boolean {
  return /^\/ticket\/gate\/?$/.test(window.location.pathname)
}

export function resolveReceiptRoute(): string | null {
  const match = window.location.pathname.match(/^\/receipt\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveRentPayRoute(): string | null {
  const match = window.location.pathname.match(/^\/rent\/pay\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveRentMaintenanceRoute(): string | null {
  const match = window.location.pathname.match(/^\/rent\/maintenance\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

export function resolveRentDashboardRoute(): boolean {
  const p = window.location.pathname
  // Matches /rent/dashboard or /rent/dashboard/<anything> (legacy key URLs still land here)
  return /^\/rent\/dashboard(\/.*)?$/.test(p)
}

/**
 * Returns true when the current pathname is not the root, not a known
 * functional route prefix, and not a marketing slug — i.e. genuinely unknown.
 * Used to render the 404 page instead of silently falling back to landing.
 */
export function resolveIsUnknownPath(): boolean {
  const p = window.location.pathname.replace(/\/+$/, '') || '/'
  if (p === '/') return false
  // All functional route prefixes handled earlier in main.tsx
  const knownPrefixes = [
    '/kitchen/', '/receipt/', '/b/', '/pay/', '/track/',
    '/ticket/', '/create-event', '/ticket/gate', '/events',
    '/rent/', '/portal',
  ]
  if (knownPrefixes.some((prefix) => p === prefix.replace(/\/$/, '') || p.startsWith(prefix))) return false
  // Marketing slugs
  if (MARKETING_SLUGS.some((slug) => p === `/${slug}`)) return false
  return true
}

