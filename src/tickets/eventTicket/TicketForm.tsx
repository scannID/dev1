import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react'
import { toast } from 'sonner'
import { DatePicker } from '../../components/ui/date-picker'
import { MoMoPhoneInput, detectProvider } from '../../components/MoMoPhoneInput'
import { ArrowLeft, ArrowRight, Check, ImagePlus, Loader2, QrCode, Search, Ticket, TrendingUp } from 'lucide-react'
import { ticketsApi, imagesApi, promotionsApi } from '../../api/services'
import { type ImageSearchResult } from '../../api/types'
import { resizeImageFile } from '../../lib/resizeImage'
import { type LocalCreatedEvent } from '../createdEventsLocal'
import '../../components/MoMoPhoneInput.css'
import { TICKET_FONT, MONO, CREATE, CONFIRM } from './tokens'
import { type TicketClass, type TableOption, type TicketData, type EventCategory, type FormState } from './types'
import { currency, fmtDate, fmtTime, parseJsonObject, uid, shortId, normalizeTrackQuery, formatPaymentDetails } from './format'
import { DEFAULT_CLASSES, EVENT_CATEGORIES, UG_BANKS } from './constants'
import { fieldStyle, tintTealBtn, Stepper, ClassesEditor, TablesEditor, SectionCard, FieldError } from './FormControls'
import { CreatedEventsQrSection } from './CreatedEventsQrSection'

export function TicketForm({
  onGenerate,
  onBack,
  onTrackLookup,
}: {
  onGenerate: (d: TicketData, editingEventId?: string | null) => Promise<string>
  onBack: () => void
  onTrackLookup: (ticketId: string) => Promise<void>
}) {
  const [form, setForm] = useState<FormState>({
    eventName: '',
    date: '',
    time: '19:00',
    location: '',
    host: '',
    hostContact: '',
    category: '',
    paymentMethod: '',
    mobileProvider: 'MTN',
    mobileNumber: '',
    bankName: '',
    bankAccountNumber: '',
    template: 'classic',
    ticketClasses: DEFAULT_CLASSES.map((c) => ({ ...c, id: shortId() })),
    tables: [],
    eventImageUrl: '',
    eventMode: 'standard',
    promoPhone: '',
    promoProvider: 'MTN',
    promoTier: 'LOCAL',
  })
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [offerTab, setOfferTab] = useState<'classes' | 'tables'>('classes')
  const [step, setStep] = useState<1 | 2>(1)
  const [imageBusy, setImageBusy] = useState(false)
  const [imageQuery, setImageQuery] = useState('')
  const [imageSearching, setImageSearching] = useState(false)
  const [imageImportingId, setImageImportingId] = useState<string | null>(null)
  const [imageSelectedId, setImageSelectedId] = useState<string | null>(null)
  const [imageResults, setImageResults] = useState<ImageSearchResult[]>([])
  const imageInputRef = useRef<HTMLInputElement>(null)
  const [trackQuery, setTrackQuery] = useState('')
  const [trackBusy, setTrackBusy] = useState(false)
  const [showTools, setShowTools] = useState(false)
  const [editingEventId, setEditingEventId] = useState<string | null>(null)
  const [loadingEdit, setLoadingEdit] = useState(false)
  // Promotion state — used when eventMode === 'promoted'
  const [promoResult, setPromoResult] = useState<import('../../api/types').PromotionInitiateResponse | null>(null)
  const [promoError, setPromoError] = useState<string | null>(null)
  // Live tier definitions fetched from admin config
  const [promoTiers, setPromoTiers] = useState<import('../../api/types').PromotionTier[]>([])
  useEffect(() => {
    promotionsApi.tiers().then(setPromoTiers).catch(() => {/* use fallback */})
  }, [])

  function set<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm((f) => ({ ...f, [k]: v }))
  }

  function resetFormToCreate() {
    setForm({
      eventName: '',
      date: '',
      time: '19:00',
      location: '',
      host: '',
      hostContact: '',
      category: '',
      paymentMethod: '',
      mobileProvider: 'MTN',
      mobileNumber: '',
      bankName: '',
      bankAccountNumber: '',
      template: 'classic',
      ticketClasses: DEFAULT_CLASSES.map((c) => ({ ...c, id: shortId() })),
      tables: [],
      eventImageUrl: '',
      eventMode: 'standard',
      promoPhone: '',
      promoProvider: 'MTN',
      promoTier: 'LOCAL',
    })
    setErrors({})
    setTouched(false)
    setOfferTab('classes')
    setStep(1)
    setEditingEventId(null)
    setShowTools(false)
  }

  function parsePayTo(value: string): Pick<
    FormState,
    'paymentMethod' | 'mobileProvider' | 'mobileNumber' | 'bankName' | 'bankAccountNumber'
  > {
    const raw = (value || '').trim()
    if (!raw) {
      return {
        paymentMethod: '',
        mobileProvider: 'MTN',
        mobileNumber: '',
        bankName: '',
        bankAccountNumber: '',
      }
    }
    const [left, right = ''] = raw.split('·').map((p) => p.trim())
    if (/^mtn$/i.test(left)) {
      return { paymentMethod: 'MOBILE_MONEY', mobileProvider: 'MTN', mobileNumber: right || raw, bankName: '', bankAccountNumber: '' }
    }
    if (/^airtel$/i.test(left)) {
      return { paymentMethod: 'MOBILE_MONEY', mobileProvider: 'Airtel', mobileNumber: right || raw, bankName: '', bankAccountNumber: '' }
    }
    return {
      paymentMethod: 'BANK_ACCOUNT',
      mobileProvider: 'MTN',
      mobileNumber: '',
      bankName: UG_BANKS.includes(left as (typeof UG_BANKS)[number]) ? left : 'Other',
      bankAccountNumber: right || raw,
    }
  }

  function toDateParts(iso: string | undefined) {
    if (!iso) return { date: '', time: '19:00' }
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return { date: '', time: '19:00' }
    return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }
  }

  async function loadEventForEdit(eventOrId: string | LocalCreatedEvent) {
    const sourceEvent = typeof eventOrId === 'string' ? null : eventOrId
    const sourceSnapshot = sourceEvent?.formSnapshot
    const snapshotClasses: TicketClass[] = (sourceSnapshot?.ticketClasses || [])
      .map((c) => ({
        id: shortId(),
        name: typeof c?.name === 'string' ? c.name : '',
        fee: String(c?.fee ?? ''),
        capacity: c?.capacity == null ? '' : String(c.capacity),
      }))
      .filter((c) => c.name.trim())
    const snapshotTables: TableOption[] = (sourceSnapshot?.tables || [])
      .map((t) => ({
        id: shortId(),
        name: typeof t?.name === 'string' ? t.name : '',
        seats: String(t?.seats ?? ''),
        price: String(t?.price ?? ''),
        capacity: t?.capacity == null ? '' : String(t.capacity),
      }))
      .filter((t) => t.name.trim())
    const normalized = normalizeTrackQuery(typeof eventOrId === 'string' ? eventOrId : eventOrId.eventId)
    const sourceEventDate = toDateParts(sourceEvent?.eventDate || '')
    if (!normalized) {
      toast.message('Choose a valid event ID to edit')
      return
    }
    try {
      setLoadingEdit(true)
      if (sourceSnapshot) {
        const snapPayment = parsePayTo(sourceSnapshot.paymentDetails || '')
        setForm({
          eventName: sourceEvent.eventName || '',
          date: sourceSnapshot.date || '',
          time: sourceSnapshot.time || '19:00',
          location: sourceSnapshot.location || sourceEvent.location || '',
          host: sourceSnapshot.host || sourceEvent.host || '',
          hostContact: sourceSnapshot.hostContact || sourceEvent.hostContact || '',
          paymentMethod: snapPayment.paymentMethod,
          mobileProvider: snapPayment.mobileProvider,
          mobileNumber: snapPayment.mobileNumber,
          bankName: snapPayment.bankName,
          bankAccountNumber: snapPayment.bankAccountNumber,
          template:
            sourceSnapshot.template === 'festival' || sourceSnapshot.template === 'minimal' || sourceSnapshot.template === 'gold'
              ? sourceSnapshot.template
              : 'classic',
          ticketClasses:
            snapshotClasses.length > 0 ? snapshotClasses : DEFAULT_CLASSES.map((c) => ({ ...c, id: shortId() })),
          tables: snapshotTables,
          eventImageUrl: sourceSnapshot.eventImageUrl || '',
          category: '',
          eventMode: 'standard',
          promoPhone: '',
          promoProvider: 'MTN',
          promoTier: 'LOCAL',
        })
        setOfferTab(snapshotTables.length > 0 ? 'tables' : 'classes')
        setStep(1)
        setTouched(false)
        setErrors({})
        setShowTools(false)
        setEditingEventId(normalized)
      }
      const master = await ticketsApi.get(normalized)
      const metaRoot = parseJsonObject(master.metadata)
      const nestedMeta =
        metaRoot.metadata && typeof metaRoot.metadata === 'object'
          ? (metaRoot.metadata as Record<string, unknown>)
          : {}
      const meta = { ...nestedMeta, ...metaRoot }
      const readMetaArray = (...keys: string[]) => {
        for (const key of keys) {
          const value = meta[key]
          if (Array.isArray(value)) return value
        }
        return []
      }
      const readMetaString = (...keys: string[]) => {
        for (const key of keys) {
          const value = meta[key]
          if (typeof value === 'string' && value.trim()) return value.trim()
        }
        return ''
      }
      const ticketClassesRaw = readMetaArray('ticketClasses', 'classes', 'classOptions')
      const tablesRaw = readMetaArray('tables', 'tableOptions')
      const ticketClasses: TicketClass[] = ticketClassesRaw
        .map((item) => {
          const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
          return {
            id: shortId(),
            name:
              typeof obj.name === 'string'
                ? obj.name
                : typeof obj.label === 'string'
                  ? obj.label
                  : typeof obj.ticketType === 'string'
                    ? obj.ticketType
                    : '',
            fee: String(obj.fee ?? obj.price ?? obj.amount ?? ''),
            capacity: obj.capacity == null ? (obj.limit == null ? '' : String(obj.limit)) : String(obj.capacity),
          }
        })
        .filter((c) => c.name.trim())
      const tables: TableOption[] = tablesRaw
        .map((item) => {
          const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
          return {
            id: shortId(),
            name: typeof obj.name === 'string' ? obj.name : typeof obj.label === 'string' ? obj.label : '',
            seats: String(obj.seats ?? obj.seatCount ?? ''),
            price: String(obj.price ?? ''),
            capacity: obj.capacity == null ? (obj.limit == null ? '' : String(obj.limit)) : String(obj.capacity),
          }
        })
        .filter((t) => t.name.trim())
      const normalizeName = (value: string) => value.trim().toLowerCase()
      const snapshotClassByName = new Map(snapshotClasses.map((c) => [normalizeName(c.name), c]))
      const mergedClasses: TicketClass[] = ticketClasses.map((c) => {
        const snap = snapshotClassByName.get(normalizeName(c.name))
        return { ...c, fee: c.fee !== '' ? c.fee : snap?.fee || '', capacity: c.capacity !== '' ? c.capacity : snap?.capacity || '' }
      })
      for (const snap of snapshotClasses) {
        if (!mergedClasses.some((c) => normalizeName(c.name) === normalizeName(snap.name))) {
          mergedClasses.push({ ...snap, id: shortId() })
        }
      }
      const snapshotTableByName = new Map(snapshotTables.map((t) => [normalizeName(t.name), t]))
      const mergedTables: TableOption[] = tables.map((t) => {
        const snap = snapshotTableByName.get(normalizeName(t.name))
        return { ...t, seats: t.seats !== '' ? t.seats : snap?.seats || '', price: t.price !== '' ? t.price : snap?.price || '', capacity: t.capacity !== '' ? t.capacity : snap?.capacity || '' }
      })
      for (const snap of snapshotTables) {
        if (!mergedTables.some((t) => normalizeName(t.name) === normalizeName(snap.name))) {
          mergedTables.push({ ...snap, id: shortId() })
        }
      }
      const payTo =
        readMetaString('payTo', 'paymentDetails', 'paymentDestination')
          ? readMetaString('payTo', 'paymentDetails', 'paymentDestination')
          : sourceSnapshot?.paymentDetails || ''
      const payment = parsePayTo(payTo)
      const dt = toDateParts(master.eventDate)
      const nextClasses =
        mergedClasses.length > 0
          ? mergedClasses
          : snapshotClasses.length > 0
            ? snapshotClasses
            : [{ id: shortId(), name: master.ticketType || 'Ordinary', fee: String(master.price ?? 0), capacity: '' }]
      const nextTables = mergedTables.length > 0 ? mergedTables : snapshotTables
      setForm({
        eventName: master.eventName || '',
        date: dt.date || readMetaString('date') || sourceSnapshot?.date || sourceEventDate.date || '',
        time: dt.time || readMetaString('time') || sourceSnapshot?.time || sourceEventDate.time || '19:00',
        location: readMetaString('location', 'venue') || sourceSnapshot?.location || sourceEvent?.location || '',
        host: readMetaString('host', 'organizer') || sourceSnapshot?.host || sourceEvent?.host || '',
        hostContact: readMetaString('hostContact', 'contact', 'hostPhone') || sourceSnapshot?.hostContact || sourceEvent?.hostContact || '',
        paymentMethod: payment.paymentMethod,
        mobileProvider: payment.mobileProvider,
        mobileNumber: payment.mobileNumber,
        bankName: payment.bankName,
        bankAccountNumber: payment.bankAccountNumber,
        template:
          meta.template === 'festival' || meta.template === 'minimal' || meta.template === 'gold'
            ? meta.template
            : meta.ticketTemplate === 'festival' || meta.ticketTemplate === 'minimal' || meta.ticketTemplate === 'gold'
              ? meta.ticketTemplate
              : sourceSnapshot?.template === 'festival' || sourceSnapshot?.template === 'minimal' || sourceSnapshot?.template === 'gold'
                ? sourceSnapshot.template
                : 'classic',
        ticketClasses: nextClasses,
        tables: nextTables,
        eventImageUrl: readMetaString('eventImageUrl', 'imageUrl') || sourceSnapshot?.eventImageUrl || '',
        category: '',
        eventMode: 'standard',
        promoPhone: '',
        promoProvider: 'MTN',
        promoTier: 'LOCAL',
      })
      setOfferTab(nextTables.length > 0 ? 'tables' : 'classes')
      setStep(1)
      setTouched(false)
      setErrors({})
      setShowTools(false)
      setEditingEventId(master.id)
      toast.success(`Editing ${master.eventName}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load event for editing')
    } finally {
      setLoadingEdit(false)
    }
  }

  async function handleTrackSubmit(e: FormEvent) {
    e.preventDefault()
    const id = normalizeTrackQuery(trackQuery)
    if (!id) {
      toast.message('Enter an event ID like #ERI-7EAB33E')
      return
    }
    try {
      setTrackBusy(true)
      await onTrackLookup(id)
    } finally {
      setTrackBusy(false)
    }
  }

  async function onEventImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file')
      return
    }
    try {
      setImageBusy(true)
      const dataUrl = await resizeImageFile(file, 960, 0.82)
      set('eventImageUrl', dataUrl)
      setImageSelectedId(null)
      toast.success('Event image ready')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not process image')
    } finally {
      setImageBusy(false)
    }
  }

  async function runImageSearch() {
    const q = imageQuery.trim() || form.eventName.trim()
    if (!q) {
      toast.message('Enter a search word, or fill in the event name first')
      return
    }
    if (!imageQuery.trim() && form.eventName.trim()) {
      setImageQuery(form.eventName.trim())
    }
    setImageSearching(true)
    setImageSelectedId(null)
    try {
      const response = await imagesApi.search(q, 20)
      setImageResults(response.results)
      if (response.results.length === 0) {
        toast.message('No photos found. Try another word.')
      }
    } catch (err) {
      setImageResults([])
      toast.error(err instanceof Error ? err.message : 'Photo search failed')
    } finally {
      setImageSearching(false)
    }
  }

  async function useImageResult(result: ImageSearchResult) {
    if (imageImportingId) return
    setImageImportingId(result.id)
    setImageSelectedId(result.id)
    try {
      const dataUrl = await imagesApi.importFromUrl(result.imageUrl)
      set('eventImageUrl', dataUrl)
      toast.success('Photo ready for this event')
    } catch {
      try {
        set('eventImageUrl', result.imageUrl)
        toast.success('Photo linked for this event')
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not use this photo')
        setImageSelectedId(null)
      }
    } finally {
      setImageImportingId(null)
    }
  }

  function validate() {
    const e: Partial<Record<string, string>> = {}
    if (!form.eventName.trim()) e.eventName = 'Event name is required'
    if (!form.date) e.date = 'Event date is required'
    if (!form.location.trim()) e.location = 'Location is required'
    if (!form.host.trim()) e.host = 'Host name is required'
    if (!form.hostContact.trim()) e.hostContact = 'Host contact is required'
    if (!form.category) e.category = 'Select a category'
    if (!form.paymentMethod) e.paymentMethod = 'Choose Mobile Money or Bank'
    if (form.paymentMethod === 'MOBILE_MONEY') {
      if (!form.mobileNumber.trim()) e.mobileNumber = 'Enter the mobile money number'
    }
    if (form.paymentMethod === 'BANK_ACCOUNT') {
      if (!form.bankName.trim()) e.bankName = 'Choose a bank'
      if (!form.bankAccountNumber.trim()) e.bankAccountNumber = 'Enter the account number'
    }
    if (form.ticketClasses.length === 0) e.ticketClasses = 'Add at least one ticket class'
    if (form.ticketClasses.some((c) => !c.name.trim())) e.ticketClasses = 'All classes need a name'
    if (form.ticketClasses.some((c) => !c.fee || isNaN(Number(c.fee)))) e.ticketClasses = 'All classes need a valid fee'
    if (form.eventMode === 'promoted') {
      const digits = form.promoPhone.replace(/\D/g, '')
      if (digits.length < 9) e.promoPhone = 'Enter the MoMo number to charge the promotion fee'
    }
    return e
  }

  function goToGenerate() {
    setTouched(true)
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    setErrors({})
    setStep(2)
  }

  async function handleGenerate() {
    if (submitting) return
    setTouched(true)
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      setStep(1)
      return
    }
    try {
      setSubmitting(true)
      setPromoResult(null)
      setPromoError(null)

      // Create the event — now returns the master ticket id
      const masterTicketId = await onGenerate(
        {
          eventName: form.eventName,
          date: form.date,
          time: form.time,
          saleStartsDate: form.saleStartsDate,
          saleStartsTime: form.saleStartsTime,
          saleEndsDate: form.saleEndsDate,
          saleEndsTime: form.saleEndsTime,
          location: form.location,
          host: form.host.trim(),
          hostContact: form.hostContact.trim(),
          paymentDetails: formatPaymentDetails(form),
          template: form.template,
          ticketClasses: form.ticketClasses,
          tables: form.tables,
          ticketId: uid(),
          selectedClass: form.ticketClasses[0]?.name || '',
          eventImageUrl: form.eventImageUrl || undefined,
          category: form.category || undefined,
        } as TicketData & { category?: string },
        editingEventId,
      )

      // Promoted mode: auto-initiate the 40,000 UGX MoMo charge
      if (form.eventMode === 'promoted' && masterTicketId) {
        try {
          const promoRes = await promotionsApi.initiate({
            masterTicketId,
            paymentPhone: form.promoPhone.trim(),
            provider: form.promoProvider,
            organiserName: form.host.trim(),
            venueAddress: form.location.trim(),
            category: form.category || 'Other',
            tier: form.promoTier,
          })
          setPromoResult(promoRes)
        } catch (promoErr) {
          // Event was created fine — only promo payment failed
          setPromoError(
            promoErr instanceof Error
              ? promoErr.message
              : 'Event created, but promotion payment could not be initiated. Try promoting from the output screen.',
          )
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const choiceBtn = (active: boolean): CSSProperties => ({
    flex: 1,
    minHeight: 46,
    height: 46,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '0 14px',
    borderRadius: 10,
    border: `1px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
    background: active ? 'color-mix(in srgb, var(--primary) 10%, transparent)' : 'var(--card)',
    color: active ? 'var(--primary)' : 'var(--foreground)',
    fontWeight: 700,
    fontSize: 14,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 160ms ease',
  })

  return (
    <div
      style={{
        minHeight: '100svh',
        width: '100%',
        background: CREATE.paper,
        color: CREATE.ink,
        fontFamily: TICKET_FONT,
        padding: '24px 18px 40px',
        boxSizing: 'border-box',
      }}
    >
      <style>{`
        .confirm-ticket { grid-template-columns: 1.55fr 1fr; }
        .confirm-side { border-left: 1px solid ${CONFIRM.line}; }
        .confirm-body { grid-template-columns: 1fr 184px; }
        @media (max-width: 860px) {
          .confirm-ticket { grid-template-columns: 1fr !important; }
          .confirm-side { border-left: none !important; border-top: 1px solid ${CONFIRM.line} !important; }
        }
        @media (max-width: 480px) {
          .confirm-body { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div className="et-scroll" style={{ maxWidth: 1020, width: '100%', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <button
            type="button"
            onClick={() => {
              if (step === 2) setStep(1)
              else onBack()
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
            }}
          >
            <ArrowLeft size={15} /> {step === 2 ? 'Back to Details' : 'Back'}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Stepper
              steps={[
                { id: 'details', label: 'Details' },
                { id: 'generate', label: 'Generate' },
              ]}
              active={step - 1}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowTools((v) => !v)}
            className="et-hover"
            style={{
              minHeight: 38,
              height: 38,
              padding: '0 14px',
              borderRadius: 10,
              border: `1px solid ${CREATE.line}`,
              background: CREATE.card,
              color: CREATE.ink,
              fontWeight: 600,
              fontSize: 12.5,
              cursor: 'pointer',
              fontFamily: 'inherit',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <TrendingUp size={14} />
            {showTools ? 'Hide tracking' : 'Tracking'}
          </button>
        </div>

        {showTools ? (
          <div className="et-fade-in" style={{ display: 'grid', gap: 10, margin: '0 0 18px' }}>
            <form
              noValidate
              onSubmit={(e) => void handleTrackSubmit(e)}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                gap: 8,
                padding: 12,
                borderRadius: 14,
                border: `1px solid ${CREATE.line}`,
                background: CREATE.card,
              }}
            >
              <input
                className="et-focus"
                type="search"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value.toUpperCase())}
                placeholder="Track event · #ERI-7EAB33E"
                aria-label="Track event by ticket ID"
                spellCheck={false}
                style={{ ...fieldStyle(), fontFamily: MONO, fontSize: 13, letterSpacing: '0.02em' }}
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
                  opacity: trackBusy ? 0.75 : 1,
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {trackBusy ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
                {trackBusy ? 'Looking…' : 'Track'}
              </button>
            </form>

            <CreatedEventsQrSection
              onTrack={(event) => {
                void onTrackLookup(event.eventId)
              }}
              onEdit={(event) => {
                void loadEventForEdit(event)
              }}
            />
          </div>
        ) : null}

        {editingEventId ? (
          <div
            className="et-fade-in"
            style={{
              margin: '0 0 14px',
              padding: '12px 14px',
              borderRadius: 12,
              border: `1px solid ${CREATE.line}`,
              background: CREATE.card,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              fontSize: 12.5,
            }}
          >
            <span>
              Editing event <strong style={{ fontFamily: MONO }}>#{editingEventId}</strong>
            </span>
            <button
              type="button"
              onClick={resetFormToCreate}
              disabled={submitting || loadingEdit}
              className="et-hover"
              style={{
                ...tintTealBtn(),
                background: 'transparent',
                color: CREATE.muted,
                border: `1px solid ${CREATE.lineStrong}`,
                height: 34,
              }}
            >
              Create new instead
            </button>
          </div>
        ) : null}

        {loadingEdit ? (
          <p style={{ margin: '0 0 12px', fontSize: 12.5, color: CREATE.muted, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Loader2 size={14} className="spin" /> Loading event for editing…
          </p>
        ) : null}

        {step === 1 ? (
          <div className="et-fade-in">

            {/* ── Event mode picker ─────────────────────────────────── */}
            {!editingEventId && (
              <div style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', gap: 0, border: `1px solid ${CREATE.line}`, borderRadius: 10, overflow: 'hidden', background: CREATE.card }}>
                  <button
                    type="button"
                    onClick={() => set('eventMode', 'standard')}
                    style={{
                      flex: 1,
                      height: 42,
                      border: 'none',
                      borderRight: `1px solid ${CREATE.line}`,
                      background: form.eventMode === 'standard' ? CREATE.tealDeep : 'transparent',
                      color: form.eventMode === 'standard' ? '#fff' : CREATE.muted,
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'background 140ms ease, color 140ms ease',
                    }}
                  >
                    Standard — free
                  </button>
                  <button
                    type="button"
                    onClick={() => set('eventMode', 'promoted')}
                    style={{
                      flex: 1,
                      height: 42,
                      border: 'none',
                      background: form.eventMode === 'promoted' ? '#b86e1f' : 'transparent',
                      color: form.eventMode === 'promoted' ? '#fff' : CREATE.muted,
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'background 140ms ease, color 140ms ease',
                    }}
                  >
                    Promoted
                  </button>
                </div>
                {form.eventMode === 'promoted' && (
                  <p style={{ margin: '7px 0 0', fontSize: 12, color: CREATE.muted }}>
                    Your event shows in the "What's Happening" feed at nearby restaurants. Charged via MoMo on publish.
                  </p>
                )}
              </div>
            )}
            {/* ── End mode picker ──────────────────────────────────── */}
            <h1
              style={{
                margin: '0 0 6px',
                fontFamily: TICKET_FONT,
                fontWeight: 700,
                fontSize: 32,
                letterSpacing: '-0.02em',
              }}
            >
              Event essentials
            </h1>
            <p style={{ margin: '0 0 28px', color: CREATE.muted, fontSize: 15, lineHeight: 1.5 }}>
              Define the core parameters of your event experience.
            </p>

            <div style={{ display: 'grid', gap: 16 }}>
              <SectionCard title="Basics" subtitle="What, when, and where.">
                <div style={{ display: 'grid', gap: 12 }}>
                  <div>
                    <input
                      className="et-focus"
                      style={fieldStyle(Boolean(touched && errors.eventName))}
                      type="text"
                      placeholder="Event name"
                      aria-label="Event name"
                      value={form.eventName}
                      onChange={(e) => set('eventName', e.target.value)}
                    />
                    {touched && errors.eventName && <FieldError>{errors.eventName}</FieldError>}
                  </div>

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 140 }}>
                      <DatePicker
                        aria-label="Date"
                        value={form.date}
                        onChange={(v) => set('date', v)}
                        aria-invalid={Boolean(touched && errors.date)}
                        placeholder="Event date"
                      />
                      {touched && errors.date && <FieldError>{errors.date}</FieldError>}
                    </div>
                    <div style={{ flex: 1, minWidth: 120 }}>
                      <input
                        className="et-focus"
                        style={fieldStyle()}
                        type="time"
                        aria-label="Time"
                        title="Time"
                        value={form.time}
                        onChange={(e) => set('time', e.target.value)}
                      />
                    </div>
                    <div style={{ flex: 2, minWidth: 180 }}>
                      <input
                        className="et-focus"
                        style={fieldStyle(Boolean(touched && errors.location))}
                        type="text"
                        placeholder="Location"
                        aria-label="Location"
                        value={form.location}
                        onChange={(e) => set('location', e.target.value)}
                      />
                      {touched && errors.location && <FieldError>{errors.location}</FieldError>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <input
                        className="et-focus"
                        style={fieldStyle(Boolean(touched && errors.host))}
                        type="text"
                        placeholder="Host name"
                        aria-label="Host name"
                        value={form.host}
                        onChange={(e) => set('host', e.target.value)}
                      />
                      {touched && errors.host && <FieldError>{errors.host}</FieldError>}
                    </div>
                    <div style={{ flex: 1, minWidth: 180 }}>
                      <input
                        className="et-focus"
                        style={fieldStyle(Boolean(touched && errors.hostContact))}
                        type="text"
                        placeholder="Host contact"
                        aria-label="Host contact"
                        value={form.hostContact}
                        onChange={(e) => set('hostContact', e.target.value)}
                      />
                      {touched && errors.hostContact && <FieldError>{errors.hostContact}</FieldError>}
                    </div>
                  </div>

                  {/* Category */}
                  <div>
                    <select
                      className="et-focus"
                      style={fieldStyle(Boolean(touched && errors.category))}
                      value={form.category}
                      onChange={(e) => set('category', e.target.value as EventCategory | '')}
                      aria-label="Event category"
                    >
                      <option value="">Select event category *</option>
                      {EVENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    {touched && errors.category && <FieldError>{errors.category}</FieldError>}
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="Sales schedule" subtitle="Optional: set when sales open and close for this event.">
                <div style={{ display: 'grid', gap: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: CREATE.muted, marginBottom: 4 }}>Sales open (leave blank for immediate)</label>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <DatePicker
                          aria-label="Sales open date"
                          value={form.saleStartsDate || ''}
                          onChange={(v) => set('saleStartsDate', v)}
                          placeholder="Any date"
                        />
                      </div>
                      <input
                        className="et-focus"
                        style={{ ...fieldStyle(), flex: 1, minWidth: 100 }}
                        type="time"
                        aria-label="Sales open time"
                        value={form.saleStartsTime || '09:00'}
                        onChange={(e) => set('saleStartsTime', e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: CREATE.muted, marginBottom: 4 }}>Sales close (leave blank to sell until event)</label>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <DatePicker
                          aria-label="Sales close date"
                          value={form.saleEndsDate || ''}
                          onChange={(v) => set('saleEndsDate', v)}
                          placeholder="Any date"
                        />
                      </div>
                      <input
                        className="et-focus"
                        style={{ ...fieldStyle(), flex: 1, minWidth: 100 }}
                        type="time"
                        aria-label="Sales close time"
                        value={form.saleEndsTime || '23:59'}
                        onChange={(e) => set('saleEndsTime', e.target.value)}
                      />
                    </div>
                  </div>

                </div>
              </SectionCard>

              <SectionCard title="Event image" subtitle="Optional sticker or cover — shown on guest tickets.">
                <div style={{ display: 'flex', gap: 10, alignItems: 'stretch', flexWrap: 'wrap' }}>
                  <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
                    <input
                      className="et-focus"
                      type="search"
                      value={imageQuery}
                      disabled={imageSearching}
                      placeholder={form.eventName.trim() || 'Search photos e.g. concert, gala'}
                      onChange={(e) => setImageQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void runImageSearch()
                        }
                      }}
                      style={{ ...fieldStyle(), paddingRight: 124 }}
                      aria-label="Search event photos"
                    />
                    <button
                      type="button"
                      disabled={imageSearching}
                      onClick={() => void runImageSearch()}
                      className="et-press"
                      style={{
                        position: 'absolute',
                        right: 5,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        height: 36,
                        padding: '0 12px',
                        borderRadius: 8,
                        border: 'none',
                        background: CREATE.tealDeep,
                        color: '#fff',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: imageSearching ? 'wait' : 'pointer',
                        fontFamily: 'inherit',
                        whiteSpace: 'nowrap',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      {imageSearching ? <Loader2 size={13} className="spin" /> : <Search size={13} />}
                      {imageSearching ? 'Searching' : 'Find photos'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                    disabled={imageBusy || Boolean(imageImportingId)}
                    className="et-press"
                    style={{ ...tintTealBtn({ cursor: imageBusy ? 'wait' : 'pointer' }), flexShrink: 0 }}
                  >
                    {imageBusy ? <Loader2 size={15} className="spin" /> : <ImagePlus size={16} />}
                    {imageBusy ? 'Processing' : 'Upload'}
                  </button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {form.eventImageUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        set('eventImageUrl', '')
                        setImageSelectedId(null)
                      }}
                      disabled={imageBusy || Boolean(imageImportingId)}
                      className="et-hover"
                      style={{
                        ...tintTealBtn(),
                        background: 'transparent',
                        color: CREATE.muted,
                        border: `1px solid ${CREATE.lineStrong}`,
                      }}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                {form.eventImageUrl ? (
                  <div
                    className="et-pop"
                    style={{
                      position: 'relative',
                      height: 160,
                      borderRadius: 14,
                      overflow: 'hidden',
                      border: `1px solid ${CREATE.line}`,
                      background: CREATE.fieldBg,
                    }}
                  >
                    <img src={form.eventImageUrl} alt="Event preview" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  </div>
                ) : null}

                <input ref={imageInputRef} type="file" accept="image/*" onChange={(e) => void onEventImage(e)} style={{ display: 'none' }} />

                {imageResults.length > 0 ? (
                  <>
                    <p style={{ margin: 0, fontSize: 12.5, color: CREATE.muted }}>Tap a photo to use it on the ticket.</p>
                    <div
                      className="et-scroll"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
                        gap: 8,
                        maxHeight: '30vh',
                        overflow: 'auto',
                      }}
                    >
                      {imageResults.map((result) => {
                        const busy = imageImportingId === result.id
                        const selected = imageSelectedId === result.id
                        return (
                          <button
                            key={result.id}
                            type="button"
                            disabled={Boolean(imageImportingId)}
                            title={result.alt || result.photographer || 'Use this photo'}
                            onClick={() => void useImageResult(result)}
                            style={{
                              position: 'relative',
                              aspectRatio: '1',
                              borderRadius: 12,
                              overflow: 'hidden',
                              border: selected ? `2px solid ${CREATE.teal}` : `1px solid ${CREATE.line}`,
                              padding: 0,
                              cursor: imageImportingId ? 'wait' : 'pointer',
                              opacity: imageImportingId && !busy ? 0.55 : 1,
                              background: CREATE.fieldBg,
                            }}
                          >
                            <img src={result.thumbUrl} alt={result.alt || ''} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                            {busy ? (
                              <span
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  display: 'grid',
                                  placeItems: 'center',
                                  background: 'rgba(0,0,0,0.45)',
                                  color: '#fff',
                                }}
                              >
                                <Loader2 size={16} className="spin" />
                              </span>
                            ) : selected ? (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: 5,
                                  right: 5,
                                  width: 20,
                                  height: 20,
                                  borderRadius: '50%',
                                  background: CREATE.tealDeep,
                                  color: '#fff',
                                  display: 'grid',
                                  placeItems: 'center',
                                }}
                              >
                                <Check size={12} strokeWidth={3} />
                              </span>
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                  </>
                ) : null}
              </SectionCard>

              <SectionCard
                title="Payment details"
                right={
                  <span style={{ display: 'flex', gap: 8 }}>
                    <span
                      aria-hidden
                      style={{
                        width: 30,
                        height: 22,
                        borderRadius: 5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: CREATE.fieldBg,
                      }}
                    >
                      <svg width="17" height="13" viewBox="0 0 24 18" fill="none">
                        <rect x="1" y="1" width="22" height="16" rx="2" stroke={CREATE.teal} strokeWidth="1.4" />
                        <line x1="1" y1="7" x2="23" y2="7" stroke={CREATE.teal} strokeWidth="1.4" />
                      </svg>
                    </span>
                    <span
                      aria-hidden
                      style={{
                        width: 30,
                        height: 22,
                        borderRadius: 5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: CREATE.fieldBg,
                      }}
                    >
                      <svg width="17" height="15" viewBox="0 0 24 20" fill="none">
                        <path d="M2 8h20M4 8v9M9 8v9M15 8v9M20 8v9M2 17h20M12 1L2 6h20L12 1z" stroke="#639922" strokeWidth="1.4" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </span>
                }
              >
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button type="button" style={choiceBtn(form.paymentMethod === 'MOBILE_MONEY')} onClick={() => set('paymentMethod', 'MOBILE_MONEY')}>
                      Mobile Money
                    </button>
                    <button type="button" style={choiceBtn(form.paymentMethod === 'BANK_ACCOUNT')} onClick={() => set('paymentMethod', 'BANK_ACCOUNT')}>
                      Bank
                    </button>
                  </div>
                  {touched && errors.paymentMethod && <FieldError>{errors.paymentMethod}</FieldError>}

                  {form.paymentMethod === 'MOBILE_MONEY' ? (
                    <>
                      <div>
                        <MoMoPhoneInput
                          value={form.mobileNumber}
                          onChange={(v) => {
                            set('mobileNumber', v)
                            const p = detectProvider(v)
                            if (p === 'MTN' || p === 'Airtel') set('mobileProvider', p)
                          }}
                          placeholder="07XX XXX XXX"
                          aria-label="Mobile money number"
                          aria-invalid={Boolean(touched && errors.mobileNumber)}
                          inputStyle={fieldStyle(Boolean(touched && errors.mobileNumber))}
                        />
                        {touched && errors.mobileNumber && <FieldError>{errors.mobileNumber}</FieldError>}
                      </div>
                    </>
                  ) : null}

                  {form.paymentMethod === 'BANK_ACCOUNT' ? (
                    <>
                      <div>
                        <select
                          className="et-focus"
                          style={fieldStyle(Boolean(touched && errors.bankName))}
                          value={form.bankName}
                          onChange={(e) => set('bankName', e.target.value)}
                          aria-label="Bank"
                        >
                          <option value="">Select bank</option>
                          {UG_BANKS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                        {touched && errors.bankName && <FieldError>{errors.bankName}</FieldError>}
                      </div>
                      <div>
                        <input
                          className="et-focus"
                          style={fieldStyle(Boolean(touched && errors.bankAccountNumber))}
                          type="text"
                          placeholder="Account number"
                          aria-label="Account number"
                          value={form.bankAccountNumber}
                          onChange={(e) => set('bankAccountNumber', e.target.value)}
                        />
                        {touched && errors.bankAccountNumber && <FieldError>{errors.bankAccountNumber}</FieldError>}
                      </div>
                    </>
                  ) : null}

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 4,
                      padding: 4,
                      borderRadius: 12,
                      background: CREATE.fieldBg,
                      border: `1px solid ${CREATE.line}`,
                    }}
                    role="tablist"
                    aria-label="General tickets or tables"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={offerTab === 'classes'}
                      onClick={() => setOfferTab('classes')}
                      style={{
                        border: 'none',
                        borderRadius: 9,
                        padding: '11px 12px',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        background: offerTab === 'classes' ? CREATE.card : 'transparent',
                        color: offerTab === 'classes' ? CREATE.ink : CREATE.muted,
                        boxShadow: offerTab === 'classes' ? '0 1px 3px rgba(25,20,16,0.08)' : 'none',
                        transition: 'all 160ms ease',
                      }}
                    >
                      General
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={offerTab === 'tables'}
                      onClick={() => setOfferTab('tables')}
                      style={{
                        border: 'none',
                        borderRadius: 9,
                        padding: '11px 12px',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        background: offerTab === 'tables' ? CREATE.card : 'transparent',
                        color: offerTab === 'tables' ? CREATE.ink : CREATE.muted,
                        boxShadow: offerTab === 'tables' ? '0 1px 3px rgba(25,20,16,0.08)' : 'none',
                        transition: 'all 160ms ease',
                      }}
                    >
                      Tables{form.tables.length > 0 ? ` (${form.tables.length})` : ''}
                    </button>
                  </div>

                  {offerTab === 'classes' ? (
                    <>
                      <ClassesEditor classes={form.ticketClasses} onChange={(v) => set('ticketClasses', v)} />
                      {touched && errors.ticketClasses && <FieldError>{errors.ticketClasses}</FieldError>}
                    </>
                  ) : (
                    <TablesEditor tables={form.tables} onChange={(v) => set('tables', v)} />
                  )}
                </div>
              </SectionCard>

              {/* Promo payment fields — only when Promoted mode is chosen */}
              {form.eventMode === 'promoted' && (
                <SectionCard title="Promotion payment" subtitle="Charged via MoMo when you publish.">
                  <div style={{ display: 'grid', gap: 12 }}>

                    {/* Tier dropdown — live fees from admin config */}
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: CREATE.muted, marginBottom: 4 }}>Promotion type</label>
                      <select
                        className="et-focus"
                        value={form.promoTier}
                        onChange={(e) => set('promoTier', e.target.value as 'LOCAL' | 'CITY' | 'BOOST')}
                        aria-label="Promotion tier"
                        style={fieldStyle()}
                      >
                        {promoTiers.length > 0
                          ? promoTiers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label} — {t.fee.toLocaleString()} UGX
                              </option>
                            ))
                          : <>
                              <option value="LOCAL">5 km — 40,000 UGX</option>
                              <option value="CITY">20 km — 80,000 UGX</option>
                              <option value="BOOST">Boost (all restaurants) — 150,000 UGX</option>
                            </>
                        }
                      </select>
                      {/* Description of selected tier */}
                      {promoTiers.length > 0 && (() => {
                        const sel = promoTiers.find(t => t.id === form.promoTier)
                        return sel
                          ? <p style={{ margin: '5px 0 0', fontSize: 11, color: CREATE.muted }}>{sel.description}</p>
                          : null
                      })()}
                    </div>

                    <div>
                      <MoMoPhoneInput
                        value={form.promoPhone}
                        onChange={(v) => set('promoPhone', v)}
                        onProvider={(p) => { if (p) set('promoProvider', p) }}
                        aria-label="Mobile money number for promotion fee"
                        aria-invalid={Boolean(touched && errors.promoPhone)}
                        inputStyle={fieldStyle(Boolean(touched && errors.promoPhone))}
                      />
                      {touched && errors.promoPhone && <FieldError>{errors.promoPhone}</FieldError>}
                    </div>
                  </div>
                </SectionCard>
              )}

              <button
                type="button"
                onClick={goToGenerate}
                className="et-press"
                style={{
                  width: '100%',
                  height: 56,
                  borderRadius: 14,
                  border: 'none',
                  background: form.eventMode === 'promoted' ? '#b86e1f' : CREATE.tealDeep,
                  color: '#fff',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                Continue <ArrowRight size={17} />
              </button>
            </div>
          </div>
        ) : (
          <div className="et-fade-in">
            {(() => {
              const previewClass = form.ticketClasses[0]
              const previewFee = currency(previewClass?.fee || '')
              return (
                <>
                  <div
                    style={{
                      background: CREATE.card,
                      borderRadius: 18,
                      overflow: 'hidden',
                      border: `1px solid ${CREATE.line}`,
                      boxShadow: '0 1px 2px rgba(25,20,16,0.04), 0 12px 32px rgba(25,20,16,0.07)',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        height: 96,
                        overflow: 'hidden',
                        background:
                          'radial-gradient(90px 90px at 20% 60%, rgba(192,139,44,0.5), transparent 65%), radial-gradient(110px 110px at 75% 30%, rgba(168,25,90,0.55), transparent 65%), linear-gradient(135deg, #0F0B08, #191410 70%)',
                      }}
                    >
                      <svg viewBox="0 0 380 96" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                        <g stroke="#E7C77A" strokeWidth="1.1" fill="none" opacity="0.9">
                          <path d="M90 50 L90 10 M90 10 L82 22 M90 10 L98 22 M90 10 L76 16 M90 10 L104 16 M90 10 L78 6 M90 10 L102 6" />
                        </g>
                        <g fill="#F0D89A" opacity="0.9">
                          <circle cx="90" cy="10" r="2" />
                          <circle cx="82" cy="22" r="1.4" />
                          <circle cx="98" cy="22" r="1.4" />
                        </g>
                        <g stroke="#D65E8A" strokeWidth="1.1" fill="none" opacity="0.85">
                          <path d="M290 56 L290 16 M290 16 L280 28 M290 16 L300 28 M290 16 L272 22 M290 16 L308 22" />
                        </g>
                        <g fill="#F0A8C6" opacity="0.9">
                          <circle cx="290" cy="16" r="2" />
                          <circle cx="280" cy="28" r="1.4" />
                          <circle cx="300" cy="28" r="1.4" />
                        </g>
                        <g fill="#F0D89A" opacity="0.6">
                          <circle cx="200" cy="24" r="1.2" />
                          <circle cx="230" cy="48" r="1.2" />
                          <circle cx="150" cy="58" r="1.2" />
                          <circle cx="330" cy="52" r="1.2" />
                        </g>
                      </svg>
                    </div>

                    <div
                      style={{
                        background: CREATE.tealDeep,
                        color: '#fff',
                        padding: '12px 18px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                      }}
                    >
                      <Ticket size={18} />
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: '0 0 3px', fontSize: 9.5, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.65)' }}>
                          Koddly · Event ticket
                        </p>
                        <p
                          style={{
                            margin: 0,
                            fontFamily: TICKET_FONT,
                            fontWeight: 700,
                            fontSize: 17,
                            lineHeight: 1.2,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {form.eventName || 'Event name'}
                        </p>
                      </div>
                    </div>

                    <div style={{ padding: '16px 18px', borderBottom: `1px dashed ${CREATE.lineStrong}` }}>
                      <div
                        style={{
                          width: '100%',
                          height: 180,
                          borderRadius: 12,
                          overflow: 'hidden',
                          background: form.eventImageUrl
                            ? CREATE.fieldBg
                            : 'radial-gradient(90px 90px at 20% 60%, rgba(192,139,44,0.45), transparent 65%), radial-gradient(110px 110px at 75% 30%, rgba(168,25,90,0.4), transparent 65%), linear-gradient(135deg, #0F0B08, #191410 70%)',
                          border: `1px solid ${CREATE.lineStrong}`,
                        }}
                      >
                        {form.eventImageUrl ? (
                          <img src={form.eventImageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'rgba(255,255,255,0.5)',
                              fontSize: 12,
                              fontWeight: 600,
                              letterSpacing: '0.04em',
                              textTransform: 'uppercase',
                            }}
                          >
                            Event photo
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 18px' }}>
                      <span style={{ fontSize: 10, fontWeight: 600, color: CREATE.teal }}>Koddly.com · Powered by Koddly</span>
                      <span style={{ fontSize: 9.5, color: CREATE.muted, fontWeight: 500 }}>Non-transferable</span>
                    </div>
                  </div>

                  <div style={{ marginTop: 32 }}>
                    {[
                      ['Event', form.eventName],
                      ['Price', previewFee],
                      ['Host name', form.host],
                      ['Contact', form.hostContact],
                      ['When', `${fmtDate(form.date)} · ${fmtTime(form.time)}`],
                      ['Where', form.location],
                      ['Pay to', formatPaymentDetails(form) || '—'],
                    ].map(([label, value], i) => (
                      <div
                        key={label}
                        style={{
                          padding: i === 0 ? '0 0 16px' : '16px 0',
                          borderBottom: `1px solid ${CREATE.line}`,
                        }}
                      >
                        <p style={{ margin: '0 0 5px', fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: CREATE.muted }}>
                          {label}
                        </p>
                        <p style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>{value}</p>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleGenerate()}
                    className="et-press"
                    style={{
                      width: '100%',
                      height: 64,
                      marginTop: 30,
                      marginBottom: 12,
                      borderRadius: 14,
                      border: 'none',
                      background: form.eventMode === 'promoted' ? '#b86e1f' : CREATE.tealDeep,
                      color: '#fff',
                      fontSize: 17,
                      fontWeight: 700,
                      cursor: submitting ? 'wait' : 'pointer',
                      opacity: submitting ? 0.8 : 1,
                      fontFamily: 'inherit',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 10,
                    }}
                  >
                    {submitting
                      ? <Loader2 size={18} className="spin" />
                      : <QrCode size={18} />
                    }
                    {submitting
                      ? (editingEventId ? 'Saving…' : form.eventMode === 'promoted' ? 'Creating & paying…' : 'Generating…')
                      : editingEventId
                        ? 'Save event changes'
                        : form.eventMode === 'promoted'
                          ? `Generate + pay ${(promoTiers.find(t => t.id === form.promoTier)?.fee ?? 40000).toLocaleString()} UGX`
                          : 'Generate ticket code'
                    }
                  </button>

                  {/* Promo mode: show charge notice below the button */}
                  {form.eventMode === 'promoted' && !submitting && !promoResult && (
                    <p style={{ margin: '0 0 8px', fontSize: 12, color: CREATE.muted, textAlign: 'center', lineHeight: 1.4 }}>
                      A MoMo prompt will be sent to {form.promoPhone || 'your number'} when you tap the button above.
                    </p>
                  )}

                  {/* Promo result feedback — shown while still on step 2 (before parent redirects to output) */}
                  {promoError && (
                    <p style={{ margin: '0 0 8px', fontSize: 12.5, color: CREATE.red, fontWeight: 500 }}>
                      {promoError}
                    </p>
                  )}
                  {promoResult && promoResult.promoStatus !== 'ACTIVE' && (
                    <p style={{ margin: '0 0 8px', fontSize: 12.5, color: '#c97d2e', fontWeight: 500 }}>
                      MoMo prompt sent — confirm on your phone to activate the promotion.
                    </p>
                  )}
                  {promoResult && promoResult.promoStatus === 'ACTIVE' && (
                    <p style={{ margin: '0 0 8px', fontSize: 12.5, color: CREATE.teal, fontWeight: 500 }}>
                      Promotion active. Customers dining nearby will see your event.
                    </p>
                  )}
                </>
              )
            })()}
          </div>
        )}
      </div>
    </div>
  )
}
