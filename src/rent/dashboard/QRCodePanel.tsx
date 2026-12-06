import { useEffect, useState } from 'react'
import { merchantQrDataUrl } from '../../merchant/qr'
import { rewriteLocalScanUrl } from '../../lib/scanBase'

export function QRCodePanel({
  url,
  label,
  sublabel,
  defaultExpanded: _defaultExpanded = true,
  size = 180,
}: {
  url: string
  label: string
  sublabel?: string
  defaultExpanded?: boolean
  size?: number
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [genError, setGenError] = useState<string | null>(null)

  const scanUrl = rewriteLocalScanUrl(url)

  useEffect(() => {
    let cancelled = false

    if (!scanUrl) {
      setDataUrl(null)
      setGenError('No QR URL')
      return
    }

    setDataUrl(null)
    setGenError(null)

    // Same proven path as restaurant QR — never hangs waiting on qr-code-styling + logo.
    const renderSize = Math.max(size, 280)
    merchantQrDataUrl(scanUrl, '/koddlylogo3.png', renderSize)
      .then((image) => {
        if (!cancelled) setDataUrl(image)
      })
      .catch(() => {
        if (!cancelled) setGenError('Could not generate QR image')
      })

    return () => {
      cancelled = true
    }
  }, [scanUrl, size])

  function handlePrint() {
    if (!dataUrl) return
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(
      `<html><head><title>QR — ${label}</title><style>body{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;gap:12px;}img{width:260px;height:260px;}p{margin:0;font-size:14px;color:#111;}small{font-size:12px;color:#6b7280;word-break:break-all;max-width:280px;text-align:center;}</style></head><body><p><strong>${label}</strong></p>${sublabel ? `<p style="font-size:13px;color:#6b7280">${sublabel}</p>` : ''}<img src="${dataUrl}" alt="QR code" /><small>${scanUrl}</small><script>window.onload=()=>{window.print();window.close()}</scr` + `ipt></body></html>`,
    )
    w.document.close()
  }

  return (
    <div>
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR code for ${label}`}
          style={{
            width: size,
            height: size,
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: '#fff',
            display: 'block',
            margin: '0 auto',
          }}
        />
      ) : (
        <p style={{ color: genError ? 'var(--destructive)' : 'var(--muted-foreground)', fontSize: 13, textAlign: 'center' }}>
          {genError ?? 'Generating…'}
        </p>
      )}

      {dataUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14, paddingInline: 2 }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{ fontSize: 12, padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--card)', cursor: 'pointer', color: 'var(--foreground)' }}
          >
            Print
          </button>
          <a
            href={dataUrl}
            download={`${label.replace(/\s+/g, '-')}.png`}
            style={{ fontSize: 12, padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--card)', textDecoration: 'none', color: 'var(--foreground)', textAlign: 'center' }}
          >
            Download PNG
          </a>
        </div>
      )}
    </div>
  )
}
