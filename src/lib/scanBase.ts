/** Prefer LAN scan base so phone QRs work even if the UI is open on localhost. */
export function scanBaseOrigin(): string {
  const configured = String(import.meta.env.VITE_SCAN_BASE_URL || '').replace(/\/$/, '')

  // If the UI is already opened via a phone-reachable host (LAN IP / public DNS),
  // prefer that origin so QRs match the network the manager is on right now.
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname
    if (host !== 'localhost' && host !== '127.0.0.1') {
      return window.location.origin
    }
  }

  // Localhost UI: bake the configured LAN scan base into QR payloads.
  if (configured && !/localhost|127\.0\.0\.1/i.test(configured)) {
    return configured
  }

  return configured || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173')
}

/** Returns true for loopback, private IPv4, or a bare LAN computer name (not a public DNS name). */
function isLocalHostname(hostname: string): boolean {
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    // private IPv4 ranges: 10.x, 172.16-31.x, 192.168.x
    /^10\.\d+\.\d+\.\d+$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(hostname) ||
    /^192\.168\.\d+\.\d+$/.test(hostname)
  ) {
    return true
  }
  // Bare NetBIOS / LLMNR names like "TopG" (no dots) — rewrite so stale DHCP IPs heal on regenerate.
  if (/^[a-zA-Z][a-zA-Z0-9-]{0,62}$/.test(hostname)) {
    return true
  }
  // mDNS .local
  if (/\.local$/i.test(hostname)) {
    return true
  }
  return false
}

/**
 * Rewrite localhost / private-LAN / PC-name QR payloads to the current phone-openable origin.
 * Keeps path/query/hash so /rent/pay/:token stays intact.
 *
 * Note: this runs when *showing/printing* a QR. A phone scanning an already-baked
 * dead IP still cannot reach the PC — regenerate that QR after the host changes.
 */
export function rewriteLocalScanUrl(url: string): string {
  if (!url) return url
  try {
    const parsed = new URL(url)
    if (isLocalHostname(parsed.hostname)) {
      return `${scanBaseOrigin()}${parsed.pathname}${parsed.search}${parsed.hash}`
    }
    return url
  } catch {
    return url
  }
}

/** Paid ticket QR must be a phone-openable gate URL (never a hardcoded LAN IP). */
export function buildTicketGateUrl(qrPayload: string): string {
  const payload = qrPayload.trim()
  if (!payload) return `${scanBaseOrigin()}/ticket/gate`
  if (payload.startsWith('http://') || payload.startsWith('https://')) {
    try {
      const parsed = new URL(payload)
      // Always rewrite LAN/local IPs so the URL works regardless of which
      // network the viewer is on — same behaviour as the restaurant QR.
      if (isLocalHostname(parsed.hostname)) {
        return `${scanBaseOrigin()}${parsed.pathname}${parsed.search}${parsed.hash}`
      }
      return payload
    } catch {
      // fall through
    }
  }
  return `${scanBaseOrigin()}/ticket/gate?p=${encodeURIComponent(payload)}`
}

/** Event manager QR opens gate setup with event prefilled (must still start session). */
export function buildEventManagerGateUrl(eventId: string): string {
  const normalized = eventId.trim().replace(/^#/, '').toUpperCase()
  if (!normalized) return `${scanBaseOrigin()}/ticket/gate`
  return `${scanBaseOrigin()}/ticket/gate?eventId=${encodeURIComponent(normalized)}`
}
