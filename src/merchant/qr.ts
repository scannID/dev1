import type { CSSProperties } from 'react'
import QRCode from 'qrcode'
import type { Business } from '../api/types'
import { rewriteLocalScanUrl, scanBaseOrigin } from '../lib/scanBase'

export const SCAN_BASE_URL =
  import.meta.env.VITE_SCAN_BASE_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173')

export type QrStyle = CSSProperties & {
  '--accent': string
}

/** Prefer live LAN origin; fall back to VITE_SCAN_BASE_URL when UI is on localhost. */
export function scanOrigin() {
  return scanBaseOrigin()
}

export function customerUrl(business: Business) {
  const origin = scanOrigin()
  if (business.id && business.qrToken) {
    return `${origin}/b/${business.id}?qr=${encodeURIComponent(business.qrToken)}`
  }
  if (business.customerUrl) {
    return rewriteLocalScanUrl(business.customerUrl)
  }
  return origin
}

function loadQrLogo(src: string, timeoutMs = 2500): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const timer = window.setTimeout(() => reject(new Error('Logo load timed out')), timeoutMs)
    const done = (fn: () => void) => () => {
      window.clearTimeout(timer)
      fn()
    }
    img.onload = done(() => resolve(img))
    img.onerror = done(() => reject(new Error('Failed to load logo')))
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous'
    }
    img.src = src
  })
}

/** QR with merchant logo nested in the center (high error correction keeps it scannable). */
export async function merchantQrDataUrl(url: string, logoUrl: string | null | undefined, size: number) {
  const canvas = document.createElement('canvas')
  await QRCode.toCanvas(canvas, url, {
    errorCorrectionLevel: 'H',
    margin: 1,
    width: size,
    color: {
      dark: '#18211f',
      light: '#ffffff',
    },
  })

  const ctx = canvas.getContext('2d')
  if (!ctx || !logoUrl) return canvas.toDataURL('image/png')

  try {
    const logo = await loadQrLogo(logoUrl)
    const logoSize = Math.round(size * 0.22)
    const pad = Math.max(4, Math.round(logoSize * 0.18))
    const box = logoSize + pad * 2
    const boxX = (size - box) / 2
    const boxY = (size - box) / 2
    const radius = Math.max(3, Math.round(box * 0.12))

    ctx.beginPath()
    ctx.moveTo(boxX + radius, boxY)
    ctx.arcTo(boxX + box, boxY, boxX + box, boxY + box, radius)
    ctx.arcTo(boxX + box, boxY + box, boxX, boxY + box, radius)
    ctx.arcTo(boxX, boxY + box, boxX, boxY, radius)
    ctx.arcTo(boxX, boxY, boxX + box, boxY, radius)
    ctx.closePath()
    ctx.fillStyle = '#ffffff'
    ctx.fill()

    const scale = Math.min(logoSize / logo.width, logoSize / logo.height)
    const drawW = logo.width * scale
    const drawH = logo.height * scale
    const drawX = (size - drawW) / 2
    const drawY = (size - drawH) / 2
    ctx.drawImage(logo, drawX, drawY, drawW, drawH)
  } catch {
    // Keep plain QR if logo can't load
  }

  return canvas.toDataURL('image/png')
}
