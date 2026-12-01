import { useEffect, useRef, useState } from 'react'
import QRCodeStyling from 'qr-code-styling'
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
  const qrCodeRef = useRef<QRCodeStyling | null>(null)

  const scanUrl = rewriteLocalScanUrl(url)

  useEffect(() => {
    if (!scanUrl) {
      setDataUrl(null)
      setGenError('No QR URL')
      return
    }
    
    try {
      setGenError(null)
      
      // Create Instagram-style QR code with rounded dots
      const qrCode = new QRCodeStyling({
        width: Math.max(size, 400),
        height: Math.max(size, 400),
        data: scanUrl,
        margin: 10,
        qrOptions: {
          errorCorrectionLevel: 'M',
        },
        dotsOptions: {
          type: 'rounded',
          color: '#18211f', // Match restaurant QR dark ink
        },
        cornersSquareOptions: {
          type: 'extra-rounded',
          color: '#18211f',
        },
        cornersDotOptions: {
          type: 'dot',
          color: '#18211f',
        },
        backgroundOptions: {
          color: '#ffffff',
        },
        imageOptions: {
          crossOrigin: 'anonymous',
          margin: 10,
          imageSize: 0.3,
        },
        image: '/koddlylogo3.png',
      })
      
      qrCodeRef.current = qrCode
      
      // Generate data URL for printing and display
      qrCode.getRawData('png').then((blob) => {
        if (blob) {
          const reader = new FileReader()
          reader.onload = () => {
            setDataUrl(reader.result as string)
          }
          // Convert Buffer to Blob if needed (in browser, getRawData returns Blob)
          const blobData = blob instanceof Blob ? blob : new Blob([new Uint8Array(blob)])
          reader.readAsDataURL(blobData)
        }
      }).catch(() => {
        setGenError('Could not generate QR image')
      })
      
    } catch {
      setGenError('Could not generate QR image')
    }
    
    return () => {
      qrCodeRef.current = null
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
      {/* QR image */}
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

      {/* Buttons below QR */}
      {dataUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{ fontSize: 11, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', cursor: 'pointer', color: 'var(--foreground)' }}
          >
            Print
          </button>
          <a
            href={dataUrl}
            download={`${label.replace(/\s+/g, '-')}.png`}
            style={{ fontSize: 11, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', textDecoration: 'none', color: 'var(--foreground)', textAlign: 'center' }}
          >
            Download PNG
          </a>
        </div>
      )}
    </div>
  )
}
