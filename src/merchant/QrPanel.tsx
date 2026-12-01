import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { Business } from '../api/types'
import { customerUrl, merchantQrDataUrl, type QrStyle } from './qr'

export function QrPanel({ business, compact = false }: { business: Business; compact?: boolean }) {
  const [qrImage, setQrImage] = useState('')
  const url = customerUrl(business)
  const size = compact ? 110 : 220
  const logoUrl = business.logoUrl || null

  useEffect(() => {
    let cancelled = false

    merchantQrDataUrl(url, logoUrl, size)
      .then((image) => {
        if (!cancelled) setQrImage(image)
      })
      .catch(() => {
        if (!cancelled) setQrImage('')
      })

    return () => {
      cancelled = true
    }
  }, [business.id, compact, logoUrl, size, url])

  async function shareQr() {
    if (!qrImage) {
      toast.error('QR image is still loading')
      return
    }

    const shareTitle = `${business.name} QR code`
    const fileName = `${business.name.replace(/[^\w-]+/g, '_').slice(0, 40) || 'Koddly'}-qr.png`

    try {
      const imageResponse = await fetch(qrImage)
      const imageBlob = await imageResponse.blob()
      const imageFile = new File([imageBlob], fileName, { type: 'image/png' })

      if (
        typeof navigator !== 'undefined'
        && typeof navigator.share === 'function'
        && (!navigator.canShare || navigator.canShare({ files: [imageFile] }))
      ) {
        await navigator.share({
          title: shareTitle,
          files: [imageFile],
        })
        return
      }

      // Fallback for browsers that cannot share files directly.
      const a = document.createElement('a')
      a.href = qrImage
      a.download = fileName
      a.click()
      toast.success('QR image downloaded. Share the PNG from your files.')
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return
      toast.error(err instanceof Error ? err.message : 'Could not share QR image')
    }
  }

  return (
    <div className={compact ? 'qr-panel compact' : 'qr-panel large'} style={{ '--accent': business.accent } as QrStyle}>
      <div className="print-card">
        <div className="print-brand">Koddly</div>
        <h3>{business.name}</h3>
        <p>Scan to view prices, browse the menu, and place orders.</p>
        {qrImage ? <img src={qrImage} alt={`${business.name} QR code`} /> : <div className="qr-loading" />}
      </div>

      <div className="qr-details">
        {!compact && (
          <>
            <dl>
              <div>
                <dt>Business</dt>
                <dd>{business.name}</dd>
              </div>
              <div>
                <dt>How it works</dt>
                <dd>Customers scan this code to open your menu and place an order</dd>
              </div>
            </dl>
            <div className="qr-actions">
              <button type="button" onClick={() => window.print()}>
                Print QR
              </button>
              <button
                type="button"
                disabled={!qrImage}
                onClick={() => {
                  if (!qrImage) return
                  const a = document.createElement('a')
                  a.href = qrImage
                  a.download = `${business.name.replace(/[^\w-]+/g, '_').slice(0, 40) || 'Koddly'}-qr.png`
                  a.click()
                }}
              >
                Download QR
              </button>
              <button type="button" onClick={() => void shareQr()}>
                Share QR
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

