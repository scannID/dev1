import QRCode from 'qrcode'
import { toast } from 'sonner'
import { Check, Download, Plus, Printer, Share2 } from 'lucide-react'
import { type EventTicketTrackingMetrics } from '../../api/types'
import { TICKET_FONT, MONO, CONFIRM } from './tokens'
import { type TicketData } from './types'
import { fmtDateShort, fmtTime, hostInitials } from './format'
import { EventProgressCard, PanelItem } from './BoughtTicketDetail'
import { PromoteEventSection } from './PromoteEventSection'

/* ─── Ticket output ──────────────────────────────────────────────────── */
export function TicketOutput({
  data,
  qr,
  managerQr,
  onCreateAnother,
  onRevoke,
  revoking,
  revokeMessage,
  metrics,
}: {
  data: TicketData
  qr: string
  managerQr: string
  onCreateAnother: () => void
  onRevoke: (ticketId: string) => Promise<void>
  revoking: boolean
  revokeMessage: string | null
  metrics: EventTicketTrackingMetrics | null
}) {
  const purchaseUrl = data.purchaseUrl || ''
  const hostName = data.host?.trim() || 'Koddly Events'

  async function buildPrintableQr(): Promise<string> {
    const link = purchaseUrl
    if (!link) return qr
    return QRCode.toDataURL(link, {
      color: { dark: '#000000', light: '#ffffff' },
      margin: 4,
      width: 768,
      errorCorrectionLevel: 'H',
    })
  }

  async function qrToFile(): Promise<File | null> {
    try {
      const dataUrl = await buildPrintableQr()
      if (!dataUrl) return null
      const res = await fetch(dataUrl)
      const blob = await res.blob()
      const safeName = (data.eventName || 'event').replace(/[^\w-]+/g, '_').slice(0, 40)
      return new File([blob], `${safeName}-qr.png`, { type: 'image/png' })
    } catch {
      return null
    }
  }

  async function downloadQr() {
    try {
      const file = await qrToFile()
      if (!file) {
        toast.error('QR code is not ready yet')
        return
      }
      const objectUrl = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = file.name
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(objectUrl)
      toast.success('QR downloaded — open the PNG and scan with your phone camera')
    } catch {
      toast.error('Could not download QR')
    }
  }

  async function handleShare() {
    if (!qr && !purchaseUrl) {
      toast.error('QR code is not ready yet')
      return
    }
    try {
      const file = await qrToFile()
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: data.eventName,
          text: purchaseUrl ? `Scan to get tickets: ${purchaseUrl}` : `QR code for ${data.eventName}`,
        })
        return
      }
      await downloadQr()
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      await downloadQr()
    }
  }

  function handlePrint() {
    window.print()
  }

  return (
    <div
      className="ticket-output-root"
      style={{
        minHeight: '100svh',
        width: '100%',
        background: CONFIRM.paper,
        color: CONFIRM.ink,
        fontFamily: TICKET_FONT,
        padding: '36px 24px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div className="no-print" style={{ maxWidth: 1040, width: '100%', margin: '0 auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {revokeMessage ? (
          <div
            className="et-fade-in"
            style={{ marginBottom: 14, padding: '12px 16px', borderRadius: 12, border: `1px solid ${CONFIRM.line}`, background: CONFIRM.card, fontSize: 13, flexShrink: 0 }}
          >
            {revokeMessage}
          </div>
        ) : null}

        <div
          className="confirm-ticket et-pop"
          style={{
            flex: 1,
            minHeight: 0,
            background: CONFIRM.card,
            borderRadius: 22,
            overflow: 'hidden',
            border: `1px solid ${CONFIRM.line}`,
            boxShadow: '0 1px 2px rgba(25,20,16,0.04), 0 16px 40px rgba(25,20,16,0.07)',
            display: 'grid',
            gridTemplateColumns: '1.55fr 1fr',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div
              style={{
                position: 'relative',
                height: 200,
                flexShrink: 0,
                overflow: 'hidden',
                background: data.eventImageUrl
                  ? undefined
                  : `radial-gradient(120px 120px at 12% 30%, rgba(201,139,44,0.35), transparent 60%),
                     radial-gradient(160px 160px at 85% 20%, rgba(168,25,90,0.55), transparent 65%),
                     radial-gradient(200px 200px at 60% 90%, rgba(11,95,88,0.55), transparent 65%),
                     linear-gradient(135deg, ${CONFIRM.magentaDeep}, ${CONFIRM.ink} 65%)`,
              }}
            >
              {data.eventImageUrl ? (
                <img src={data.eventImageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              ) : (
                <svg viewBox="0 0 700 200" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                  <g opacity="0.5" stroke="#E7C77A" strokeWidth="1.4" fill="none">
                    <path d="M40 180 Q60 40 90 20" />
                    <path d="M55 180 Q80 50 118 30" />
                    <path d="M600 20 Q640 90 660 175" />
                    <path d="M585 15 Q615 95 645 180" />
                  </g>
                  <g opacity="0.85" fill="#F0D89A">
                    <circle cx="90" cy="20" r="3.2" />
                    <circle cx="118" cy="30" r="2.4" />
                    <circle cx="660" cy="175" r="3" />
                    <circle cx="645" cy="180" r="2.2" />
                    <circle cx="360" cy="18" r="2.6" />
                    <circle cx="420" cy="160" r="2.2" />
                    <circle cx="250" cy="170" r="2.4" />
                  </g>
                </svg>
              )}
              <span
                style={{
                  position: 'absolute',
                  top: 20,
                  left: 20,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 15px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.94)',
                  border: '1px solid rgba(255,255,255,0.5)',
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: CONFIRM.magentaDeep,
                }}
              >
                <Check size={13} strokeWidth={2.6} />
              </span>
            </div>

            <div
              className="confirm-body"
              style={{
                padding: '28px 32px 32px',
                display: 'grid',
                gridTemplateColumns: '1fr 184px',
                gap: 30,
                flex: 1,
                minHeight: 0,
                alignContent: 'start',
              }}
            >
              <div>
                <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: CONFIRM.muted }}>
                  Event name
                </p>
                <h1
                  style={{
                    margin: '0 0 24px',
                    fontFamily: TICKET_FONT,
                    fontWeight: 700,
                    fontSize: 32,
                    lineHeight: 1.15,
                    letterSpacing: '-0.02em',
                    color: CONFIRM.ink,
                    overflowWrap: 'break-word',
                    wordBreak: 'break-word',
                  }}
                >
                  {data.eventName}
                </h1>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    rowGap: 22,
                    columnGap: 22,
                    paddingBottom: 22,
                    borderBottom: `1px solid ${CONFIRM.line}`,
                    marginBottom: 22,
                  }}
                >
                  {[
                    ['Date', fmtDateShort(data.date)],
                    ['Time', fmtTime(data.time || '')],
                    ['Location', data.location || '—'],
                    ['Event ID', `#${data.ticketId}`],
                  ].map(([label, val]) => (
                    <div key={label}>
                      <p style={{ margin: '0 0 5px', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: CONFIRM.muted }}>{label}</p>
                      <p style={{ margin: 0, fontSize: 15.5, fontWeight: 500, fontFamily: label === 'Event ID' ? MONO : 'inherit' }}>{val}</p>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: `linear-gradient(135deg, ${CONFIRM.gold}, ${CONFIRM.magenta})`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {hostInitials(hostName)}
                  </div>
                  <div>
                    <span style={{ display: 'block', fontSize: 11, color: CONFIRM.muted, lineHeight: 1.3 }}>Host name</span>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 500, lineHeight: 1.3 }}>{hostName}</span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: 18,
                  border: `1px solid ${CONFIRM.line}`,
                  borderRadius: 16,
                  background: 'var(--background)',
                }}
              >
                {qr ? (
                  <img src={qr} alt="Scan for entry QR" style={{ width: '100%', aspectRatio: '1', borderRadius: 10, display: 'block', background: '#fff' }} />
                ) : (
                  <div className="et-shimmer" style={{ width: '100%', aspectRatio: '1', borderRadius: 10 }} />
                )}
                <p style={{ margin: '13px 0 0', fontSize: 10.5, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: CONFIRM.muted, textAlign: 'center' }}>
                  Scan to buy tickets
                </p>
                {managerQr ? (
                  <>
                    <div style={{ width: '100%', height: 1, background: CONFIRM.line, margin: '14px 0 12px' }} />
                    <img src={managerQr} alt="Event manager gate QR" style={{ width: '100%', aspectRatio: '1', borderRadius: 10, display: 'block', background: '#fff', border: '1px solid #B91C1C' }} />
                    <p style={{ margin: '11px 0 0', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#B91C1C', textAlign: 'center' }}>
                      Gate manager
                    </p>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div
            className="confirm-side"
            style={{
              borderLeft: `1px solid ${CONFIRM.line}`,
              display: 'flex',
              flexDirection: 'column',
              padding: '24px 24px 28px',
              minHeight: 0,
            }}
          >
            <p style={{ margin: '2px 0 14px 4px', fontSize: 11, fontWeight: 600, letterSpacing: '0.09em', textTransform: 'uppercase', color: CONFIRM.muted }}>
              Distribute & manage
            </p>

            {metrics ? (
              <div style={{ marginBottom: 16 }}>
                <EventProgressCard metrics={metrics} compact />
              </div>
            ) : (
              <p style={{ margin: '0 0 14px 4px', fontSize: 12.5, color: CONFIRM.muted }}>Sales progress will appear here as cards are ordered.</p>
            )}

            <div
              style={{
                background: CONFIRM.card,
                borderRadius: 14,
                border: `1px solid ${CONFIRM.line}`,
                overflow: 'hidden',
                marginBottom: 'auto',
              }}
            >
              <PanelItem
                icon={<Printer size={17} />}
                iconBg="color-mix(in srgb, var(--primary) 12%, transparent)"
                iconColor={CONFIRM.teal}
                label="Print ticket"
                onClick={handlePrint}
              />
              <PanelItem
                icon={<Share2 size={17} />}
                iconBg="color-mix(in srgb, var(--destructive) 12%, transparent)"
                iconColor={CONFIRM.magenta}
                label="Share QR (WhatsApp)"
                onClick={() => void handleShare()}
              />
              <PanelItem
                icon={<Download size={17} />}
                iconBg="color-mix(in srgb, var(--accent) 16%, transparent)"
                iconColor={CONFIRM.gold}
                label="Download QR"
                onClick={() => void downloadQr()}
                last
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', marginTop: 22 }}>
              <button
                type="button"
                className="et-press"
                onClick={onCreateAnother}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '15px 16px',
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: CONFIRM.tealDeep,
                  color: '#fff',
                  marginBottom: 10,
                }}
              >
                <Plus size={17} strokeWidth={2.4} />
                Create another event
              </button>
              <PromoteEventSection
                masterTicketId={data.ticketId}
                eventName={data.eventName}
                eventCategory={(data as TicketData & { category?: string }).category}
                eventLocation={data.location}
              />
              <button
                type="button"
                className="et-press"
                disabled={revoking}
                onClick={() => onRevoke(data.ticketId)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '15px 16px',
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: revoking ? 'wait' : 'pointer',
                  fontFamily: 'inherit',
                  background: CONFIRM.redBg,
                  color: CONFIRM.red,
                  border: '1px solid color-mix(in srgb, var(--destructive) 22%, transparent)',
                  opacity: revoking ? 0.7 : 1,
                }}
              >
                {revoking ? 'Revoking…' : 'Revoke master QR'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
