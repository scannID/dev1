import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { ChevronRight } from 'lucide-react'
import { type EventTicketRecentAttendee, type EventTicketTrackingMetrics } from '../../api/types'
import { buildTicketGateUrl } from '../../lib/scanBase'
import { MONO, CREATE, CONFIRM } from './tokens'
import { moneyUgx } from './format'

export function BoughtTicketDetail({
  attendee,
  eventName,
  onClose,
}: {
  attendee: EventTicketRecentAttendee
  eventName: string
  onClose: () => void
}) {
  const [qr, setQr] = useState('')
  const [error, setError] = useState<string | null>(null)
  const paid = attendee.paymentStatus === 'Paid'
  const payload = attendee.qrPayload?.trim() || ''
  const gateUrl = buildTicketGateUrl(payload || attendee.gateUrl || '')
  const qrSource = gateUrl || payload

  useEffect(() => {
    let cancelled = false
    setQr('')
    setError(null)
    if (!paid || !qrSource) return
    QRCode.toDataURL(qrSource, {
      width: 280,
      margin: 1,
      color: { dark: '#0d1612', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQr(url)
      })
      .catch(() => {
        if (!cancelled) setError('Could not render ticket QR')
      })
    return () => {
      cancelled = true
    }
  }, [paid, qrSource, attendee.ticketId])

  return (
    <div
      className="et-pop"
      style={{
        marginTop: 16,
        background: CREATE.fieldBg,
        borderRadius: 14,
        border: `1px solid ${CREATE.line}`,
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: CREATE.muted }}>
            Bought ticket
          </p>
          <p style={{ margin: '5px 0 0', fontSize: 16, fontWeight: 700, color: CREATE.ink }}>
            {attendee.holderName || 'Guest'}
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: CREATE.muted }}>
            {eventName} · {attendee.ticketType}
          </p>
          <p style={{ margin: '6px 0 0', fontSize: 12, fontFamily: MONO, color: CREATE.muted }}>#{attendee.ticketId}</p>

          <div style={{ marginTop: 13, display: 'grid', gap: 7, fontSize: 13 }}>
            <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ color: CREATE.muted }}>Amount:</span>
              <strong>{moneyUgx(attendee.price, attendee.currency)}</strong>
            </p>
            <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span style={{ color: CREATE.muted }}>Status:</span>
              <strong>
                {attendee.paymentStatus} · {attendee.status}
              </strong>
            </p>
          </div>
        </div>

        <div style={{ flex: '0 0 auto', width: 176, display: 'grid', gap: 10, justifyItems: 'end' }}>
          <button
            type="button"
            onClick={onClose}
            className="et-hover"
            style={{
              background: 'transparent',
              border: 'none',
              color: CREATE.muted,
              fontSize: 13,
              cursor: 'pointer',
              fontFamily: 'inherit',
              padding: '4px 8px',
              borderRadius: 8,
            }}
          >
            Close
          </button>
          {paid && qr ? (
            <img src={qr} alt="Ticket QR" style={{ width: '100%', aspectRatio: '1', borderRadius: 12, background: '#fff', padding: 8 }} />
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: CREATE.muted }}>
              {paid ? 'Loading QR…' : 'QR appears after the ticket is paid.'}
            </p>
          )}
        </div>
      </div>

      {error ? (
        <p style={{ margin: '12px 0 0', fontSize: 13, color: '#b91c1c' }} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        background: CREATE.fieldBg,
        borderRadius: 12,
        padding: '12px 8px',
        textAlign: 'center',
      }}
    >
      <p style={{ margin: 0, fontSize: 20, fontWeight: 700, color: CREATE.ink, fontFamily: MONO, lineHeight: 1.1 }}>{value}</p>
      <p style={{ margin: '5px 0 0', fontSize: 10.5, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: CREATE.muted }}>
        {label}
      </p>
    </div>
  )
}

export function EventProgressCard({
  metrics,
  compact = false,
}: {
  metrics: EventTicketTrackingMetrics
  compact?: boolean
}) {
  const [selected, setSelected] = useState<EventTicketRecentAttendee | null>(null)
  const stats = [
    { label: 'Ordered', value: metrics.orderedTickets },
    { label: 'Bought', value: metrics.purchasedTickets },
    { label: 'Pending', value: metrics.pendingTickets },
    { label: 'Redeemed', value: metrics.redeemedTickets },
  ]

  return (
    <div
      style={{
        background: CREATE.card,
        borderRadius: 14,
        border: `1px solid ${CREATE.line}`,
        padding: compact ? '16px 16px 14px' : '18px 18px 16px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
        <div>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.09em', textTransform: 'uppercase', color: CREATE.muted }}>
            Sales progress
          </p>
          {!compact ? <p style={{ margin: '5px 0 0', fontSize: 15, fontWeight: 600, color: CREATE.ink }}>{metrics.eventName}</p> : null}
        </div>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 500, fontFamily: MONO, color: CREATE.muted }}>#{metrics.ticketId}</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBottom: 13 }}>
        {stats.map((s) => (
          <StatTile key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <p style={{ margin: 0, fontSize: 13.5, color: CREATE.ink }}>
        Collected <strong style={{ fontWeight: 700 }}>{moneyUgx(metrics.totalCollected, metrics.currency)}</strong>
        {metrics.host ? <span style={{ color: CREATE.muted }}> · Host {metrics.host}</span> : null}
      </p>

      {!compact && metrics.recentAttendees.length > 0 ? (
        <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: CREATE.muted }}>
            Recent cards · tap bought to view QR
          </p>
          {metrics.recentAttendees.slice(0, 8).map((a) => {
            const isSelected = selected?.ticketId === a.ticketId
            const canOpen = a.paymentStatus === 'Paid'
            return (
              <button
                key={a.ticketId}
                type="button"
                disabled={!canOpen}
                onClick={() => setSelected(isSelected ? null : a)}
                className="et-hover"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '11px 4px',
                  borderTop: `1px solid ${CREATE.line}`,
                  borderLeft: 'none',
                  borderRight: 'none',
                  borderBottom: 'none',
                  background: 'transparent',
                  width: '100%',
                  textAlign: 'left',
                  cursor: canOpen ? 'pointer' : 'default',
                  fontFamily: 'inherit',
                  opacity: canOpen ? 1 : 0.6,
                  borderRadius: 0,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: CREATE.ink }}>
                    {a.holderName || 'Guest'} · {a.ticketType}
                  </p>
                  <p style={{ margin: '3px 0 0', fontSize: 11.5, fontFamily: MONO, color: CREATE.muted }}>
                    #{a.ticketId}
                    {canOpen ? (isSelected ? ' · open' : ' · tap') : ''}
                  </p>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{moneyUgx(a.price, a.currency)}</p>
                  <p style={{ margin: '3px 0 0', fontSize: 11.5, color: CREATE.muted }}>{a.paymentStatus}</p>
                </div>
              </button>
            )
          })}
        </div>
      ) : null}

      {selected ? <BoughtTicketDetail attendee={selected} eventName={metrics.eventName} onClose={() => setSelected(null)} /> : null}

      {!compact && metrics.recentAttendees.length === 0 ? (
        <p style={{ margin: '14px 0 0', fontSize: 13, color: CREATE.muted }}>
          No cards ordered yet. Share your QR to start selling.
        </p>
      ) : null}
    </div>
  )
}

export function PanelItem({
  icon,
  iconBg,
  iconColor,
  label,
  onClick,
  last,
}: {
  icon: React.ReactNode
  iconBg: string
  iconColor: string
  label: string
  onClick: () => void
  last?: boolean
}) {
  return (
    <button
      type="button"
      className="et-hover"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        width: '100%',
        padding: '15px 18px',
        border: 'none',
        borderBottom: last ? 'none' : `1px solid ${CONFIRM.line}`,
        background: 'transparent',
        cursor: 'pointer',
        fontFamily: 'inherit',
        textAlign: 'left',
        color: CONFIRM.ink,
        borderRadius: 0,
      }}
    >
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          background: iconBg,
          color: iconColor,
        }}
      >
        {icon}
      </span>
      <span style={{ flex: 1, fontSize: 14, fontWeight: 500 }}>{label}</span>
      <ChevronRight size={16} color={CONFIRM.muted} />
    </button>
  )
}
