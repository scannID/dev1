import { GOLD_VISUAL, TICKET_FONT, MONO } from './tokens'
import { type EventTicketVisual, type TicketData } from './types'
import { currency, fmtDate, classAccent } from './format'

export function EventImageBanner({ src, height = 150 }: { src?: string; height?: number }) {
  if (!src) return null
  return (
    <div style={{ position: 'relative', height, background: '#111827' }}>
      <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════
   TICKET RENDERERS (purchase / view pages)
   ═══════════════════════════════════════════════════════════════════════ */

export function TicketField({
  label,
  value,
  accent,
  mono,
  large,
  color,
}: {
  label: string
  value: string
  accent?: string
  mono?: boolean
  large?: boolean
  color?: string
}) {
  return (
    <div>
      <p
        style={{
          margin: '0 0 3px',
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: accent ?? 'rgba(255,255,255,0.5)',
        }}
      >
        {label}
      </p>
      <p
        style={{
          margin: 0,
          fontSize: large ? 19 : 13,
          fontWeight: large ? 800 : 600,
          letterSpacing: large ? '-0.02em' : 0,
          color: color ?? 'inherit',
          fontFamily: mono ? MONO : 'inherit',
        }}
      >
        {value}
      </p>
    </div>
  )
}

export function QrSlot({
  qr,
  accent,
  placeholder = 'QR code',
  label = 'Paid receipt',
  labelColor,
}: {
  qr?: string
  accent: string
  placeholder?: string
  label?: string
  labelColor?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7, paddingTop: 4 }}>
      {qr ? (
        <img src={qr} alt="QR" style={{ width: 124, height: 124, borderRadius: 10, border: `2px solid ${accent}33`, background: '#fff' }} />
      ) : (
        <div
          style={{
            width: 124,
            height: 124,
            borderRadius: 10,
            background: 'rgba(255,255,255,0.04)',
            border: `2px dashed ${accent}55`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11,
            color: labelColor ?? 'rgba(255,255,255,0.4)',
            fontWeight: 600,
          }}
        >
          {placeholder}
        </div>
      )}
      <p style={{ margin: 0, fontSize: 11, color: labelColor ?? 'rgba(255,255,255,0.4)', textAlign: 'center', letterSpacing: '0.04em' }}>
        {label}
      </p>
    </div>
  )
}

export function TicketShell({
  width,
  scale,
  small,
  background,
  border,
  boxShadow,
  children,
}: {
  width: number
  scale: number
  small?: boolean
  background: string
  border?: string
  boxShadow?: string
  children: React.ReactNode
}) {
  return (
    <div
      style={{
        width,
        transformOrigin: 'top left',
        transform: `scale(${scale})`,
        fontFamily: TICKET_FONT,
        background,
        borderRadius: 18,
        overflow: 'hidden',
        boxShadow: small ? 'none' : boxShadow,
        border,
      }}
    >
      {children}
    </div>
  )
}

export function ClassicTicket({ d, qr, small }: { d: Partial<TicketData>; qr?: string; small?: boolean }) {
  const scale = small ? 0.52 : 1
  const cls = d.selectedClass || d.ticketClasses?.[0]?.name || 'Ordinary'
  const fee = d.ticketClasses?.find((c) => c.name === cls)?.fee || ''
  const accent = classAccent(cls)
  return (
    <TicketShell
      width={520}
      scale={scale}
      small={small}
      background="#fff"
      boxShadow="0 24px 60px rgba(0,0,0,0.4)"
    >
      <EventImageBanner src={d.eventImageUrl} />
      <div
        style={{
          background: accent,
          padding: '22px 26px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div>
          <p style={{ margin: 0, color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
            Koddly · Event Ticket
          </p>
          <h2 style={{ margin: '6px 0 0', color: '#fff', fontSize: 23, fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
            {d.eventName || 'Event Name'}
          </h2>
        </div>
        <span
          style={{
            background: 'rgba(255,255,255,0.22)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            padding: '5px 15px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            marginTop: 4,
            letterSpacing: '0.04em',
          }}
        >
          {cls}
        </span>
      </div>
      <TicketPerforation color="#f3f4f6" />
      <div style={{ padding: '6px 26px 24px', display: 'grid', gridTemplateColumns: '1fr 134px', gap: 22, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 15 }}>
          <TicketField label="Date" value={fmtDate(d.date || '')} accent={accent} color="#111827" />
          <TicketField label="Fee" value={currency(fee)} accent={accent} color="#111827" large />
          <TicketField label="Pay to" value={d.paymentDetails || '—'} accent={accent} color="#111827" />
          <TicketField label={d.idLabel || 'Event ID'} value={d.ticketId || 'ERI-PREVIEW'} accent={accent} color="#111827" mono />
        </div>
        <QrSlot qr={qr} accent={accent} labelColor="#9ca3af" />
      </div>
      <TicketFooter left="Powered by QbiLabs" leftColor={accent} right="Non-refundable" rightColor="#9ca3af" bg="#f9fafb" />
    </TicketShell>
  )
}

export function TicketPerforation({ color }: { color: string }) {
  return (
    <div style={{ position: 'relative', height: 22, background: '#fff', display: 'flex', alignItems: 'center' }}>
      <div style={{ position: 'absolute', left: -12, width: 24, height: 24, borderRadius: '50%', background: color }} />
      <div style={{ flex: 1, margin: '0 22px', borderTop: '2px dashed #d1d5db' }} />
      <div style={{ position: 'absolute', right: -12, width: 24, height: 24, borderRadius: '50%', background: color }} />
    </div>
  )
}

export function TicketFooter({
  left,
  leftColor,
  right,
  rightColor,
  bg,
  border = '1px dashed #e5e7eb',
}: {
  left: string
  leftColor: string
  right: string
  rightColor: string
  bg: string
  border?: string
}) {
  return (
    <div style={{ background: bg, borderTop: border, padding: '10px 26px', display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ fontSize: 10, color: leftColor, fontWeight: 700 }}>{left}</span>
      <span style={{ fontSize: 10, color: rightColor }}>{right}</span>
    </div>
  )
}

export function FestivalTicket({ d, qr, small }: { d: Partial<TicketData>; qr?: string; small?: boolean }) {
  const scale = small ? 0.52 : 1
  const cls = d.selectedClass || d.ticketClasses?.[0]?.name || 'Ordinary'
  const fee = d.ticketClasses?.find((c) => c.name === cls)?.fee || ''
  return (
    <TicketShell
      width={520}
      scale={scale}
      small={small}
      background="#0d1117"
      border="1px solid #30363d"
      boxShadow="0 24px 60px rgba(0,0,0,0.6)"
    >
      <div style={{ height: 5, background: 'linear-gradient(90deg,#7c3aed,#db2777,#f59e0b)' }} />
      <EventImageBanner src={d.eventImageUrl} />
      <div
        style={{
          padding: '22px 26px 18px',
          borderBottom: '1px solid #21262d',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div>
          <p
            style={{
              margin: '0 0 7px',
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              background: 'linear-gradient(90deg,#c084fc,#f472b6)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Koddly · Festival Ticket
          </p>
          <h2 style={{ margin: 0, color: '#f0f6fc', fontSize: 25, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            {d.eventName || 'Event Name'}
          </h2>
        </div>
        <span
          style={{
            background: 'linear-gradient(135deg,#7c3aed,#db2777)',
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            padding: '5px 15px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            marginTop: 4,
          }}
        >
          {cls}
        </span>
      </div>
      <div style={{ padding: '20px 26px', display: 'grid', gridTemplateColumns: '1fr 134px', gap: 22, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 15 }}>
          <TicketField label="Date" value={fmtDate(d.date || '')} accent="#c084fc" color="#f0f6fc" />
          <TicketField label="Fee" value={currency(fee)} accent="#34d399" color="#f0f6fc" large />
          <TicketField label="Pay to" value={d.paymentDetails || '—'} accent="#60a5fa" color="#f0f6fc" />
          <TicketField label={d.idLabel || 'Event ID'} value={d.ticketId || 'ERI-PREVIEW'} accent="#9ca3af" color="#f0f6fc" mono />
        </div>
        <QrSlot qr={qr} accent="#7c3aed" labelColor="#6e7681" />
      </div>
      <div style={{ background: '#161b22', borderTop: '1px solid #21262d', padding: '10px 26px', display: 'flex', justifyContent: 'space-between' }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            background: 'linear-gradient(90deg,#c084fc,#f472b6)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Koddly.com
        </span>
        <span style={{ fontSize: 10, color: '#6e7681' }}>Non-transferable</span>
      </div>
    </TicketShell>
  )
}

export function MinimalTicket({ d, qr, small }: { d: Partial<TicketData>; qr?: string; small?: boolean }) {
  const scale = small ? 0.52 : 1
  const cls = d.selectedClass || d.ticketClasses?.[0]?.name || 'Ordinary'
  const fee = d.ticketClasses?.find((c) => c.name === cls)?.fee || ''
  return (
    <TicketShell
      width={520}
      scale={scale}
      small={small}
      background="#fff"
      border="1px solid #e5e7eb"
      boxShadow="0 24px 60px rgba(0,0,0,0.35)"
    >
      <div style={{ height: 4, background: '#111827' }} />
      <EventImageBanner src={d.eventImageUrl} height={130} />
      <div
        style={{
          padding: '24px 30px 20px',
          borderBottom: '1px solid #f3f4f6',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div>
          <p style={{ margin: '0 0 5px', fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#9ca3af' }}>
            Event Ticket
          </p>
          <h2 style={{ margin: 0, color: '#111827', fontSize: 23, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>
            {d.eventName || 'Event Name'}
          </h2>
        </div>
        <span
          style={{
            background: '#f9fafb',
            border: '1px solid #e5e7eb',
            color: '#374151',
            fontSize: 11,
            fontWeight: 600,
            padding: '5px 13px',
            borderRadius: 8,
            whiteSpace: 'nowrap',
            marginTop: 4,
          }}
        >
          {cls}
        </span>
      </div>
      <div style={{ padding: '22px 30px', display: 'grid', gridTemplateColumns: '1fr 134px', gap: 22, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 15 }}>
          <div style={{ borderBottom: '1px solid #f3f4f6', paddingBottom: 11 }}>
            <TicketField label="Date" value={fmtDate(d.date || '')} accent="#9ca3af" color="#111827" />
          </div>
          <div style={{ borderBottom: '1px solid #f3f4f6', paddingBottom: 11 }}>
            <TicketField label="Ticket fee" value={currency(fee)} accent="#9ca3af" color="#111827" large />
          </div>
          <div style={{ borderBottom: '1px solid #f3f4f6', paddingBottom: 11 }}>
            <TicketField label="Pay to" value={d.paymentDetails || '—'} accent="#9ca3af" color="#111827" />
          </div>
          <TicketField label={d.idLabel || 'Event ID'} value={d.ticketId || 'ERI-PREVIEW'} accent="#9ca3af" color="#111827" mono />
        </div>
        <QrSlot qr={qr} accent="#e5e7eb" labelColor="#9ca3af" />
      </div>
      <TicketFooter left="Powered by QbiLabs" leftColor="#6b7280" right="Non-transferable" rightColor="#9ca3af" bg="#f9fafb" />
    </TicketShell>
  )
}

export function GoldTicket({ d, qr, small }: { d: Partial<TicketData>; qr?: string; small?: boolean }) {
  const scale = small ? 0.52 : 1
  const cls = d.selectedClass || d.ticketClasses?.[0]?.name || 'VIP'
  const fee = d.ticketClasses?.find((c) => c.name === cls)?.fee || ''
  return (
    <TicketShell
      width={520}
      scale={scale}
      small={small}
      background="#0c0a06"
      border="1px solid rgba(201,168,108,0.45)"
      boxShadow="0 24px 60px rgba(0,0,0,0.55)"
    >
      <EventImageBanner src={d.eventImageUrl} />
      <div
        style={{
          padding: '24px 26px 18px',
          background: 'linear-gradient(135deg,#1a160c,#0c0a06)',
          borderBottom: '1px solid rgba(201,168,108,0.25)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        }}
      >
        <div>
          <p style={{ margin: '0 0 7px', fontSize: 10, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: GOLD_VISUAL.gold }}>
            Koddly · Gold Reserve
          </p>
          <h2 style={{ margin: 0, color: '#f8f1e3', fontSize: 23, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
            {d.eventName || 'Event Name'}
          </h2>
        </div>
        <span
          style={{
            background: 'rgba(201,168,108,0.18)',
            border: '1px solid rgba(201,168,108,0.5)',
            color: GOLD_VISUAL.goldBright,
            fontSize: 11,
            fontWeight: 700,
            padding: '5px 13px',
            borderRadius: 999,
            whiteSpace: 'nowrap',
            marginTop: 4,
          }}
        >
          {cls}
        </span>
      </div>
      <div style={{ padding: '20px 26px', display: 'grid', gridTemplateColumns: '1fr 134px', gap: 22, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 15 }}>
          <TicketField label="Date" value={fmtDate(d.date || '')} accent={GOLD_VISUAL.goldDim} color="#f5efe3" />
          <TicketField label="Fee" value={currency(fee)} accent={GOLD_VISUAL.goldDim} color="#f5efe3" large />
          <TicketField label="Pay to" value={d.paymentDetails || '—'} accent={GOLD_VISUAL.goldDim} color="#f5efe3" />
          <TicketField label={d.idLabel || 'Event ID'} value={d.ticketId || 'ERI-PREVIEW'} accent={GOLD_VISUAL.goldDim} color="#f5efe3" mono />
        </div>
        <QrSlot qr={qr} accent="rgba(201,168,108,0.4)" labelColor={GOLD_VISUAL.goldDim} />
      </div>
      <div
        style={{
          background: '#15120c',
          borderTop: '1px solid rgba(201,168,108,0.2)',
          padding: '10px 26px',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span style={{ fontSize: 10, color: GOLD_VISUAL.gold, fontWeight: 700 }}>Koddly.com · Gold Reserve</span>
        <span style={{ fontSize: 10, color: '#6b5a3e' }}>Non-transferable</span>
      </div>
    </TicketShell>
  )
}

export function TicketRenderer({ d, qr, small }: { d: Partial<EventTicketVisual>; qr?: string; small?: boolean }) {
  if (d.template === 'festival') return <FestivalTicket d={d} qr={qr} small={small} />
  if (d.template === 'minimal') return <MinimalTicket d={d} qr={qr} small={small} />
  if (d.template === 'gold') return <GoldTicket d={d} qr={qr} small={small} />
  return <ClassicTicket d={d} qr={qr} small={small} />
}
