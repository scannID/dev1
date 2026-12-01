import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Search } from 'lucide-react'
import { usePageMeta } from '../../hooks/usePageMeta'
import { ticketsApi, publicTicketsApi } from '../../api/services'
import { type EventTicketTrackingMetrics } from '../../api/types'
import { applyDarkMode, bindThemeHotkey, readDarkMode } from '../../lib/theme'
import { buildEventManagerGateUrl } from '../../lib/scanBase'
import { saveCreatedEvent } from '../createdEventsLocal'
import { TICKET_FONT, MONO, CREATE } from './tokens'
import { type TicketData } from './types'
import { rewriteScanUrl, makeEventQrDataUrl, normalizeTrackQuery } from './format'
import { fieldStyle } from './FormControls'
import { EventProgressCard } from './BoughtTicketDetail'
import { TicketOutput } from './TicketOutput'
import { TicketForm } from './TicketForm'

/* ─── Page root ─────────────────────────────────────────────────────── */
export default function EventTicketPage({ onBack }: { onBack: () => void }) {
  usePageMeta({
    title: 'Create and sell event tickets',
    description:
      'Create an event, set ticket tiers, and get a shareable QR in minutes. Customers buy tickets on their phone; you scan at the gate. No app required.',
    canonicalPath: '/create-event',
  })

  const [ticket, setTicket] = useState<TicketData | null>(null)
  const [qr, setQr] = useState('')
  const [managerQr, setManagerQr] = useState('')
  const [revoking, setRevoking] = useState(false)
  const [revokeMessage, setRevokeMessage] = useState<string | null>(null)
  const [metrics, setMetrics] = useState<EventTicketTrackingMetrics | null>(null)
  const [trackingOnly, setTrackingOnly] = useState(false)
  const [trackedTicketId, setTrackedTicketId] = useState<string | null>(null)
  const [trackQuery, setTrackQuery] = useState('')
  const [trackBusy, setTrackBusy] = useState(false)
  const [trackLookupError, setTrackLookupError] = useState<string | null>(null)

  useEffect(() => {
    applyDarkMode(readDarkMode())
    const unbind = bindThemeHotkey()
    return () => {
      unbind()
    }
  }, [])

  async function refreshMetrics(ticketId: string) {
    const data = await publicTicketsApi.track(ticketId)
    setMetrics(data)
    setTrackedTicketId(data.ticketId)
    return data
  }

  useEffect(() => {
    if (!trackedTicketId) return
    const poll = () => {
      publicTicketsApi.track(trackedTicketId).then(setMetrics).catch(() => undefined)
    }
    poll()
    const timer = window.setInterval(poll, 10000)
    return () => window.clearInterval(timer)
  }, [trackedTicketId])

  async function handleGenerate(data: TicketData, editingEventId?: string | null): Promise<string> {
    try {
      setRevokeMessage(null)
      setTrackingOnly(false)
      const eventDateIso = new Date(`${data.date}T${data.time || '00:00'}:00.000Z`).toISOString()
      const saleStartsAtIso = data.saleStartsDate
        ? new Date(`${data.saleStartsDate}T${data.saleStartsTime || '00:00'}:00.000Z`).toISOString()
        : undefined
      const saleEndsAtIso = data.saleEndsDate
        ? new Date(`${data.saleEndsDate}T${data.saleEndsTime || '23:59'}:00.000Z`).toISOString()
        : undefined

      const normalizedClasses = data.ticketClasses.map((c) => {
        const capacity = Number(c.capacity)
        return {
          id: c.id,
          name: c.name,
          fee: c.fee,
          ...(Number.isFinite(capacity) && capacity > 0 ? { capacity } : {}),
          ...(c.saleEndsAt ? { saleEndsAt: c.saleEndsAt } : {}),
          ...(c.presaleCode ? { presaleCode: c.presaleCode } : {}),
        }
      })
      const normalizedTables = data.tables.map((t) => {
        const capacity = Number(t.capacity)
        return {
          id: t.id,
          name: t.name,
          seats: t.seats,
          price: t.price,
          ...(Number.isFinite(capacity) && capacity > 0 ? { capacity } : {}),
          ...(t.saleEndsAt ? { saleEndsAt: t.saleEndsAt } : {}),
        }
      })
      const createdTicket = editingEventId
        ? await ticketsApi.updateEvent(editingEventId, {
            eventName: data.eventName,
            eventDate: eventDateIso,
            ticketType: data.ticketClasses[0]?.name || 'EVENT',
            price: Number(data.ticketClasses[0]?.fee || 0),
            currency: 'UGX',
            template: data.template,
            payTo: data.paymentDetails,
            location: data.location,
            time: data.time,
            host: data.host,
            hostContact: data.hostContact,
            eventImageUrl: data.eventImageUrl || '',
            saleStartsAt: saleStartsAtIso,
            saleEndsAt: saleEndsAtIso,
            queueEnabled: Boolean(data.queueEnabled),
            ticketClasses: normalizedClasses.map((c) => ({
              name: c.name,
              fee: Number(c.fee || 0),
              ...(typeof c.capacity === 'number' ? { capacity: c.capacity } : {}),
              ...(c.saleEndsAt ? { saleEndsAt: c.saleEndsAt } : {}),
              ...(c.presaleCode ? { presaleCode: c.presaleCode } : {}),
            })),
            tables: normalizedTables.map((t) => ({
              name: t.name,
              seats: Number(t.seats || 0),
              price: Number(t.price || 0),
              ...(typeof t.capacity === 'number' ? { capacity: t.capacity } : {}),
              ...(t.saleEndsAt ? { saleEndsAt: t.saleEndsAt } : {}),
            })),
          })
        : await publicTicketsApi.createEvent({
            ticketType: data.ticketClasses[0]?.name || 'EVENT',
            eventName: data.eventName,
            eventDate: eventDateIso,
            price: Number(data.ticketClasses[0]?.fee || 0),
            currency: 'UGX',
            usageLimit: 1000000000,
            issuedBy: 'public-web',
            metadata: JSON.stringify({
              reusable: true,
              template: data.template,
              payTo: data.paymentDetails,
              location: data.location,
              time: data.time,
              host: data.host,
              hostContact: data.hostContact,
              ...(saleStartsAtIso ? { saleStartsAt: saleStartsAtIso } : {}),
              ...(saleEndsAtIso ? { saleEndsAt: saleEndsAtIso } : {}),
              ...(data.queueEnabled ? { queueEnabled: true } : {}),
              ticketClasses: normalizedClasses,
              tables: normalizedTables,
              ...(data.eventImageUrl ? { eventImageUrl: data.eventImageUrl } : {}),
            }),
          })

      const purchaseLink = rewriteScanUrl(createdTicket.qrCodeUrl)
      const managerLink = buildEventManagerGateUrl(createdTicket.id)
      const [purchaseQrUrl, managerQrUrl] = await Promise.all([
        makeEventQrDataUrl(purchaseLink, 320, '#000000'),
        makeEventQrDataUrl(managerLink, 320, '#B91C1C'),
      ])
      setQr(purchaseQrUrl)
      setManagerQr(managerQrUrl)
      setTicket({ ...data, ticketId: createdTicket.id, purchaseUrl: purchaseLink, managerUrl: managerLink })
      saveCreatedEvent({
        eventId: createdTicket.id,
        eventName: data.eventName,
        purchaseUrl: purchaseLink,
        managerUrl: managerLink,
        eventDate: eventDateIso,
        location: data.location,
        host: data.host,
        hostContact: data.hostContact,
        formSnapshot: {
          date: data.date,
          time: data.time,
          saleStartsDate: data.saleStartsDate,
          saleStartsTime: data.saleStartsTime,
          saleEndsDate: data.saleEndsDate,
          saleEndsTime: data.saleEndsTime,
          location: data.location,
          host: data.host,
          hostContact: data.hostContact,
          paymentDetails: data.paymentDetails,
          template: data.template,
          ticketClasses: data.ticketClasses.map((c) => ({
            name: c.name,
            fee: c.fee,
            capacity: c.capacity,
            saleEndsAt: c.saleEndsAt,
            presaleCode: c.presaleCode,
          })),
          tables: data.tables.map((t) => ({
            name: t.name,
            seats: t.seats,
            price: t.price,
            capacity: t.capacity,
            saleEndsAt: t.saleEndsAt,
          })),
          eventImageUrl: data.eventImageUrl,
          queueEnabled: data.queueEnabled,
          category: (data as TicketData & { category?: string }).category,
        },
        createdAt: new Date().toISOString(),
      })
      window.dispatchEvent(new Event('kodte-created-events'))
      try {
        await refreshMetrics(createdTicket.id)
      } catch {
        setMetrics(null)
      }
      toast.success(editingEventId ? 'Event updated successfully' : 'Event ticket QR created successfully')
      return createdTicket.id
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create ticket'
      toast.error(message)
      throw err
    }
  }

  async function handleRevoke(ticketId: string) {
    try {
      setRevoking(true)
      setRevokeMessage(null)
      await ticketsApi.updateStatus(ticketId, 'Cancelled')
      setRevokeMessage('Ticket revoked successfully. This QR is now disabled.')
      toast.success('Ticket revoked successfully')
      await refreshMetrics(ticketId).catch(() => undefined)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign in as a merchant to revoke event QRs.'
      setRevokeMessage(message)
      toast.error(message)
    } finally {
      setRevoking(false)
    }
  }

  async function handleTrackLookup(ticketId: string) {
    const normalized = normalizeTrackQuery(ticketId)
    if (!normalized) {
      toast.message('Enter an event ID like #TKT-10653D22')
      return
    }
    try {
      setTrackingOnly(true)
      setTrackBusy(true)
      setTrackLookupError(null)
      const data = await refreshMetrics(normalized)
      setTrackQuery(data.ticketId)
      setTrackingOnly(true)
      setTicket(null)
      setQr('')
      setManagerQr('')
      toast.success(`Tracking ${data.eventName}`)
    } catch (err) {
      setMetrics(null)
      const message = err instanceof Error ? err.message : 'No event found for that ticket ID'
      setTrackLookupError(message)
      toast.error(message)
    } finally {
      setTrackBusy(false)
    }
  }

  if (ticket) {
    return (
      <TicketOutput
        data={ticket}
        qr={qr}
        managerQr={managerQr}
        onCreateAnother={() => {
          setTicket(null)
          setQr('')
          setManagerQr('')
          setRevokeMessage(null)
          setMetrics(null)
          setTrackedTicketId(null)
          setTrackingOnly(false)
        }}
        onRevoke={handleRevoke}
        revoking={revoking}
        revokeMessage={revokeMessage}
        metrics={metrics}
      />
    )
  }

  if (trackingOnly) {
    return (
      <div
        style={{
          minHeight: '100svh',
          width: '100%',
          background: CREATE.paper,
          color: CREATE.ink,
          fontFamily: TICKET_FONT,
          padding: '36px 24px 40px',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ maxWidth: 1020, width: '100%', margin: '0 auto' }}>
          <button
            type="button"
            onClick={() => {
              setTrackingOnly(false)
              setMetrics(null)
              setTrackedTicketId(null)
              setTrackLookupError(null)
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              background: 'transparent',
              border: 'none',
              color: CREATE.muted,
              fontSize: 13,
              cursor: 'pointer',
              fontFamily: 'inherit',
              padding: 0,
              marginBottom: 20,
            }}
          >
            <ArrowLeft size={15} /> Back to create event
          </button>

          <h1 style={{ margin: '0 0 6px', fontFamily: TICKET_FONT, fontWeight: 700, fontSize: 32, letterSpacing: '-0.02em' }}>Event tracking</h1>
          <p style={{ margin: '0 0 20px', color: CREATE.muted, fontSize: 15, lineHeight: 1.5 }}>
            Look up sales by master ticket ID. Progress refreshes automatically.
          </p>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void handleTrackLookup(normalizeTrackQuery(trackQuery))
            }}
            style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 20 }}
          >
            <input
              className="et-focus"
              type="search"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value.toUpperCase())}
              placeholder="#ERI-7EAB33E"
              spellCheck={false}
              aria-label="Event ID"
              style={{ ...fieldStyle(), fontFamily: MONO }}
            />
            <button
              type="submit"
              disabled={trackBusy}
              className="et-press"
              style={{
                minHeight: 46,
                height: 46,
                padding: '0 18px',
                borderRadius: 10,
                border: 'none',
                background: CREATE.tealDeep,
                color: '#fff',
                fontWeight: 600,
                fontSize: 13,
                cursor: trackBusy ? 'wait' : 'pointer',
                fontFamily: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {trackBusy ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
              {trackBusy ? 'Looking…' : 'Track'}
            </button>
          </form>

          {trackLookupError ? (
            <p
              className="et-fade-in"
              style={{
                margin: '0 0 16px',
                padding: '12px 14px',
                borderRadius: 12,
                border: `1px solid ${CREATE.red}`,
                background: 'color-mix(in srgb, var(--destructive) 8%, transparent)',
                color: CREATE.red,
                fontSize: 12.5,
                fontWeight: 500,
              }}
            >
              {trackLookupError}
            </p>
          ) : null}

          {metrics ? (
            <EventProgressCard metrics={metrics} />
          ) : (
            <div
              style={{
                border: `1px solid ${CREATE.line}`,
                borderRadius: 14,
                padding: '16px 18px',
                color: CREATE.muted,
                fontSize: 13,
                background: CREATE.card,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              {trackBusy ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
              {trackBusy ? 'Looking up event tracking…' : 'Enter a master Event ID (for example #ERI-7EAB33E) to load tracking.'}
            </div>
          )}
        </div>
      </div>
    )
  }

  return <TicketForm onGenerate={handleGenerate} onBack={onBack} onTrackLookup={handleTrackLookup} />
}
