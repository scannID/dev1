import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { MoMoPhoneInput } from '../../components/MoMoPhoneInput'
import { Loader2, X } from 'lucide-react'
import { promotionsApi } from '../../api/services'
import { type PromoteEventRequest, type PromotionInitiateResponse, type PromotionStatusResponse } from '../../api/types'
import '../../components/MoMoPhoneInput.css'
import { CREATE } from './tokens'
import { type PromoteStep } from './types'
import { EVENT_CATEGORIES } from './constants'
import { fieldStyle } from './FormControls'

/* ─── Promote event section ──────────────────────────────────────────── */

export const PROMO_FEE = 40_000

export function PromoteEventSection({
  masterTicketId,
  eventName: _eventName,
  eventCategory,
  eventLocation,
}: {
  masterTicketId: string
  eventName: string
  eventCategory?: string
  eventLocation?: string
}) {
  const [step, setStep] = useState<PromoteStep>('idle')
  const [phone, setPhone] = useState('')
  const [provider, setProvider] = useState<'MTN' | 'Airtel'>('MTN')
  const [tier, setTier] = useState<'LOCAL' | 'CITY' | 'BOOST'>('LOCAL')
  const [tiers, setTiers] = useState<import('../../api/types').PromotionTier[]>([])
  const [category, setCategory] = useState(eventCategory || '')
  const [venueAddress, setVenueAddress] = useState(eventLocation || '')
  const [busy, setBusy] = useState(false)
  const [_promoId, setPromoId] = useState<string | null>(null)
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [status, setStatus] = useState<PromotionStatusResponse | null>(null)
  const pollRef = useRef<number | null>(null)

  useEffect(() => {
    promotionsApi.tiers().then(setTiers).catch(() => {/* silent */})
  }, [])

  function stopPolling() {
    if (pollRef.current) { window.clearInterval(pollRef.current); pollRef.current = null }
  }

  useEffect(() => () => stopPolling(), [])

  async function handleInitiate() {
    const digits = phone.replace(/\D/g, '')
    if (digits.length < 9) { setErrorMsg('Enter a valid MoMo number'); return }
    if (!category) { setErrorMsg('Select a category'); return }
    setBusy(true); setErrorMsg(null)
    try {
      const req: PromoteEventRequest = {
        masterTicketId,
        paymentPhone: phone.trim(),
        provider,
        venueAddress: venueAddress.trim(),
        category,
        tier,
      }
      const res: PromotionInitiateResponse = await promotionsApi.initiate(req)
      setPromoId(res.promotionId)
      setPaymentId(res.paymentId)
      if (res.promoStatus === 'ACTIVE') {
        setStep('active')
      } else {
        setStep('paying')
        // Start polling every 3 s
        pollRef.current = window.setInterval(async () => {
          try {
            const s = await promotionsApi.status(res.promotionId)
            setStatus(s)
            if (s.promoStatus === 'ACTIVE') {
              stopPolling()
              setStep('active')
            } else if (s.paymentStatus === 'FAILED') {
              stopPolling()
              setStep('error')
              setErrorMsg('Payment failed. Please try again.')
            }
          } catch { /* network retry */ }
        }, 3000)
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not initiate promotion')
      setStep('error')
    } finally {
      setBusy(false)
    }
  }

  const promoCardStyle: CSSProperties = {
    marginTop: 16,
    border: `1px solid ${CREATE.line}`,
    borderRadius: 14,
    background: CREATE.card,
    overflow: 'hidden',
  }
  const promoHeaderStyle: CSSProperties = {
    padding: '12px 16px',
    background: 'color-mix(in srgb, var(--primary) 6%, transparent)',
    borderBottom: `1px solid ${CREATE.line}`,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  }
  const promoBodyStyle: CSSProperties = { padding: '16px' }
  const labelStyle: CSSProperties = { display: 'block', fontSize: 12, fontWeight: 600, color: CREATE.muted, marginBottom: 4 }

  if (step === 'idle') {
    return (
      <button
        type="button"
        className="et-press"
        onClick={() => setStep('form')}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: '100%', padding: '13px 16px', borderRadius: 12, fontSize: 13,
          fontWeight: 600, border: `1px solid ${CREATE.line}`,
          cursor: 'pointer', fontFamily: 'inherit',
          background: CREATE.card,
          color: CREATE.ink, marginTop: 10,
        }}
      >
        Promote this event — 40,000 UGX
      </button>
    )
  }

  if (step === 'active') {
    return (
      <div style={promoCardStyle} className="et-fade-in">
        <div style={promoHeaderStyle}>
          <span style={{ fontWeight: 700, fontSize: 14, color: CREATE.teal }}>Promotion active</span>
        </div>
        <div style={promoBodyStyle}>
          <p style={{ margin: 0, fontSize: 13, color: CREATE.muted }}>
            Customers dining at nearby restaurants will see your event.
          </p>
          {status && (
            <p style={{ margin: '8px 0 0', fontSize: 12, color: CREATE.muted }}>
              Active until {status.promotedUntil ? new Date(status.promotedUntil).toLocaleDateString() : '—'} · {status.impressions} impressions
            </p>
          )}
        </div>
      </div>
    )
  }

  if (step === 'paying') {
    return (
      <div style={promoCardStyle} className="et-fade-in">
        <div style={promoHeaderStyle}>
          <Loader2 size={14} className="spin" style={{ color: CREATE.muted }} />
          <span style={{ fontWeight: 600, fontSize: 13 }}>Waiting for MoMo confirmation…</span>
        </div>
        <div style={promoBodyStyle}>
          <p style={{ margin: 0, fontSize: 13, color: CREATE.muted }}>
            Check your phone and approve the prompt. The promotion activates automatically.
          </p>
          {paymentId && (
            <p style={{ margin: '6px 0 0', fontSize: 11, color: CREATE.muted, fontFamily: 'monospace' }}>
              {paymentId}
            </p>
          )}
        </div>
      </div>
    )
  }

  // step === 'form' | 'error'
  const selectedFee = tiers.find(t => t.id === tier)?.fee ?? PROMO_FEE

  return (
    <div style={promoCardStyle} className="et-fade-in">
      <div style={{ ...promoHeaderStyle, justifyContent: 'space-between' }}>
        <span style={{ fontWeight: 700, fontSize: 14 }}>Promote this event</span>
        <button type="button" onClick={() => setStep('idle')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: CREATE.muted, display: 'flex' }}>
          <X size={15} />
        </button>
      </div>

      <div style={{ ...promoBodyStyle, display: 'grid', gap: 12 }}>
        {errorMsg && (
          <p style={{ margin: 0, fontSize: 12, color: CREATE.red, fontWeight: 500 }}>{errorMsg}</p>
        )}

        {/* Tier dropdown */}
        {tiers.length > 0 && (
          <div>
            <label style={labelStyle}>Promotion type</label>
            <select
              className="et-focus"
              value={tier}
              onChange={(e) => setTier(e.target.value as 'LOCAL' | 'CITY' | 'BOOST')}
              aria-label="Promotion tier"
              style={fieldStyle()}
            >
              {tiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label} — {t.fee.toLocaleString()} UGX
                </option>
              ))}
            </select>
            {(() => {
              const sel = tiers.find(t => t.id === tier)
              return sel
                ? <p style={{ margin: '5px 0 0', fontSize: 11, color: CREATE.muted }}>{sel.description}</p>
                : null
            })()}
          </div>
        )}

        {/* Category */}
        <div>
          <label style={labelStyle}>Event category *</label>
          <select
            className="et-focus"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={fieldStyle(!category && Boolean(errorMsg))}
            aria-label="Event category"
          >
            <option value="">Select category…</option>
            {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        {/* Venue address */}
        <div>
          <label style={labelStyle}>Venue address</label>
          <input
            className="et-focus"
            type="text"
            value={venueAddress}
            onChange={(e) => setVenueAddress(e.target.value)}
            placeholder="e.g. Kololo, Kampala"
            style={fieldStyle()}
            aria-label="Venue address"
          />
        </div>

        {/* MoMo payment */}
        <div>
          <label style={labelStyle}>MoMo number to charge *</label>
          <MoMoPhoneInput
            value={phone}
            onChange={setPhone}
            onProvider={(p) => { if (p) setProvider(p) }}
            aria-label="Mobile money number"
          />
        </div>

        <button
          type="button"
          className="et-press"
          disabled={busy}
          onClick={() => void handleInitiate()}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            width: '100%', padding: '13px 16px', borderRadius: 12, fontSize: 14,
            fontWeight: 700, border: 'none', cursor: busy ? 'wait' : 'pointer',
            fontFamily: 'inherit', background: CREATE.tealDeep, color: '#fff',
            opacity: busy ? 0.75 : 1,
          }}
        >
          {busy ? <Loader2 size={16} className="spin" /> : null}
          {busy ? 'Processing…' : `Pay ${selectedFee.toLocaleString()} UGX & promote`}
        </button>
      </div>
    </div>
  )
}
