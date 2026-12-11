import { useState, useEffect } from 'react'
import { Ticket } from 'lucide-react'
import { C, FONT } from './tokens'
import { Zigzag } from './primitives'
import { DeparturesBoard } from './EventHero'
import { RentLedger } from './RentSection'

/* -------------------------------------------------------------
   Signature: a live printing order ticket
   ------------------------------------------------------------- */

const orderLines = [
  { qty: '2x', item: 'Rolex, extra onion' },
  { qty: '1x', item: 'Chicken luwombo' },
  { qty: '3x', item: 'Nile Special' },
  { qty: '1x', item: 'Passion juice' },
]

export function OrderTicket({ onStamped }: { onStamped?: (v: boolean) => void }) {
  const [visible, setVisible] = useState(0)
  const [stamped, setStamped] = useState(false)

  useEffect(() => {
    let cancelled = false
    let printInterval: ReturnType<typeof setInterval> | undefined
    let stampTimeout: ReturnType<typeof setTimeout> | undefined
    let resetTimeout: ReturnType<typeof setTimeout> | undefined

    function runCycle() {
      setVisible(0)
      setStamped(false)
      onStamped?.(false)

      let i = 0

      printInterval = setInterval(() => {
        if (cancelled) return

        i += 1
        setVisible(i)

        if (i >= orderLines.length) {
          if (printInterval) clearInterval(printInterval)

          stampTimeout = setTimeout(() => {
            if (!cancelled) { setStamped(true); onStamped?.(true) }
          }, 500)

          resetTimeout = setTimeout(() => {
            if (!cancelled) runCycle()
          }, 7000)
        }
      }, 480)
    }

    runCycle()

    return () => {
      cancelled = true
      if (printInterval) clearInterval(printInterval)
      if (stampTimeout) clearTimeout(stampTimeout)
      if (resetTimeout) clearTimeout(resetTimeout)
    }
  }, [])

  return (
    <div
      style={{
        position: 'relative',
        width: 300,
        transform: 'rotate(1.2deg)',
      }}
    >
      <div
        style={{
          boxShadow: '0 30px 60px rgba(38,32,26,0.25)',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <Zigzag />

        <div
          style={{
            background: C.paperLt,
            padding: '22px 26px 30px',
            fontFamily: FONT,
          }}
        >
          <div
            style={{
              textAlign: 'center',
              marginBottom: 4,
            }}
          >
            <div
              style={{
                fontFamily: FONT,
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: C.ink,
              }}
            >
              Koddly
            </div>

            <div
              style={{
                fontSize: 10,
                fontWeight: 500,
                color: C.inkSoft,
                letterSpacing: '0.1em',
              }}
            >
              BREW HOUSE CAFÉ — ONE CODE, ALL ORDERS
            </div>
          </div>

          <div
            style={{
              borderTop: `1px dashed ${C.ink}55`,
              margin: '14px 0',
            }}
          />

          <div
            style={{
              minHeight: orderLines.length * 22,
            }}
          >
            {orderLines.map((l, i) => (
              <div
                key={l.item}
                style={{
                  display: 'flex',
                  gap: 10,
                  fontSize: 12.5,
                  color: C.ink,
                  padding: '3px 0',
                  opacity: i < visible ? 1 : 0,
                  transform:
                    i < visible
                      ? 'translateY(0)'
                      : 'translateY(4px)',
                  transition:
                    'opacity .25s ease, transform .25s ease',
                }}
              >
                <span
                  style={{
                    color: C.stamp,
                    fontWeight: 700,
                    width: 22,
                  }}
                >
                  {l.qty}
                </span>

                <span>{l.item}</span>
              </div>
            ))}
          </div>

          <div
            style={{
              borderTop: `1px dashed ${C.ink}55`,
              margin: '14px 0',
            }}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11,
              fontWeight: 500,
              color: C.inkSoft,
            }}
          >
            <span>ORDER ? 0482</span>

            <span>
              {visible < orderLines.length
                ? 'PRINTING…'
                : 'IN KITCHEN'}
            </span>
          </div>

          {/* Barcode-style QR nod */}
          <div
            style={{
              display: 'flex',
              gap: 1.5,
              marginTop: 16,
              justifyContent: 'center',
            }}
          >
            {Array.from({ length: 34 }, (_, i) => (
              <div
                key={i}
                style={{
                  width: 2,
                  height: (i * 7) % 5 === 0 ? 20 : 12,
                  background: C.ink,
                }}
              />
            ))}
          </div>
        </div>

        <Zigzag flip />
      </div>

      {/* Rubber stamp */}
      <div
        style={{
          position: 'absolute',
          top: 34,
          right: -18,
          transform: `rotate(-16deg) scale(${stamped ? 1 : 0
            })`,
          transition:
            'transform .35s cubic-bezier(.34,1.6,.64,1)',
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            border: `3px solid ${C.stamp}`,
            borderRadius: 8,
            color: C.stamp,
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: 15,
            letterSpacing: '0.08em',
            padding: '4px 12px',
            opacity: 0.85,
          }}
        >
          CONFIRMED
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------
   Order tracker — slides out from the receipt after CONFIRMED
   ------------------------------------------------------------- */

const trackSteps = [
  { key: 'received', label: 'Received' },
  { key: 'ready', label: 'Ready' },
  { key: 'complete', label: 'Complete' },
]

export function OrderTracker({ visible: show, onComplete }: { visible: boolean; onComplete?: () => void }) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!show) { setStep(0); return }
    let s = 0
    setStep(0)
    const iv = setInterval(() => {
      s += 1
      if (s >= trackSteps.length) {
        clearInterval(iv)
        setTimeout(() => onComplete?.(), 900)
      }
      setStep(s)
    }, 1400)
    return () => clearInterval(iv)
  }, [show])

  return (
    <div style={{
      overflow: 'hidden',
      maxWidth: show ? 220 : 0,
      opacity: show ? 1 : 0,
      transform: show ? 'translateX(0)' : 'translateX(30px)',
      transition: 'max-width 0.5s cubic-bezier(.4,0,.2,1), opacity 0.45s ease, transform 0.45s ease',
      flexShrink: 0,
    }}>
      <div style={{
        background: C.paperLt,
        border: `1px dashed ${C.ink}33`,
        borderRadius: 12,
        padding: '18px 16px',
        width: 200,
        marginLeft: 12,
        boxSizing: 'border-box',
      }}>
        <div style={{
          fontSize: 9, fontWeight: 700, letterSpacing: '0.1em',
          color: C.inkSoft, marginBottom: 18,
          fontFamily: FONT,
        }}>
          ORDER #0482 — TRACKING
        </div>

        {/* Vertical step list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {trackSteps.map((s, i) => {
            const done = i < step
            const active = i === step
            return (
              <div key={s.key} style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {/* Circle */}
                  <div style={{
                    width: 26, height: 26, borderRadius: '50%', flexShrink: 0,
                    border: `2px solid ${done || active ? C.stamp : `${C.ink}22`}`,
                    background: done ? C.stamp : active ? `${C.stamp}15` : 'transparent',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.4s ease',
                    boxShadow: active ? `0 0 0 4px ${C.stamp}18` : 'none',
                  }}>
                    {done && (
                      <svg width="11" height="11" viewBox="0 0 10 10" fill="none">
                        <path d="M2 5l2.5 2.5L8 3" stroke={C.paperLt} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    {active && !done && (
                      <div style={{
                        width: 8, height: 8, borderRadius: '50%',
                        background: C.stamp,
                        animation: 'koddlyPulseDot 1s ease-in-out infinite',
                      }} />
                    )}
                  </div>
                  {/* Label */}
                  <span style={{
                    fontSize: 11, fontWeight: done || active ? 700 : 400,
                    color: done || active ? C.ink : `${C.ink}55`,
                    fontFamily: FONT,
                    letterSpacing: '0.03em',
                    transition: 'color 0.3s ease',
                  }}>
                    {s.label}
                  </span>
                </div>
                {/* Vertical connector */}
                {i < trackSteps.length - 1 && (
                  <div style={{
                    width: 2, height: 22, marginLeft: 12,
                    background: done ? C.stamp : `${C.ink}18`,
                    borderRadius: 1,
                    transition: 'background 0.4s ease',
                  }} />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------
   Order scene — receipt → tracker slides in from right → ticket book
   ------------------------------------------------------------- */

type ScenePhase = 'receipt' | 'tracker' | 'tickets'

export function OrderScene() {
  const [phase, setPhase] = useState<ScenePhase>('receipt')
  const [confirmed, setConfirmed] = useState(false)

  function handleTrackComplete() {
    setPhase('tickets')
  }

  function handleTicketsDone() {
    setPhase('receipt')
    setConfirmed(false)
  }

  function handleStamped(v: boolean) {
    setConfirmed(v)
    if (v) setPhase('tracker')
  }

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: 420 }}>

      {/* -- Receipt + tracker side by side (phases: receipt, tracker) -- */}
      <div style={{
        position: phase === 'tickets' ? 'absolute' : 'relative',
        inset: 0,
        opacity: phase === 'tickets' ? 0 : 1,
        transform: phase === 'tickets' ? 'scale(0.96) translateY(8px)' : 'scale(1) translateY(0)',
        transition: 'opacity 0.5s ease, transform 0.5s ease',
        pointerEvents: phase === 'tickets' ? 'none' : 'auto',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 0,
      }}>
        <OrderTicket onStamped={handleStamped} />
        <OrderTracker visible={confirmed} onComplete={handleTrackComplete} />
      </div>

      {/* -- Ticket book (phase: tickets) — split-flap departures board -- */}
      <div style={{
        position: phase !== 'tickets' ? 'absolute' : 'relative',
        inset: 0,
        width: '100%',
        opacity: phase === 'tickets' ? 1 : 0,
        transform: phase === 'tickets' ? 'scale(1) translateY(0)' : 'scale(0.96) translateY(8px)',
        transition: 'opacity 0.55s ease 0.15s, transform 0.55s ease 0.15s',
        pointerEvents: phase === 'tickets' ? 'auto' : 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <DeparturesBoard onDone={handleTicketsDone} />
      </div>

    </div>
  )
}

/* -------------------------------------------------------------
   Hero Scene Cycler — Restaurant order → Rent ledger
   Hard wipe / slide so the swap is obvious (not a soft camouflage fade).
   ------------------------------------------------------------- */

export type HeroMode = 'restaurant' | 'rent'

export function HeroSceneCycler({
  onModeChange,
}: {
  onModeChange?: (mode: HeroMode) => void
} = {}) {
  const [mode, setMode] = useState<HeroMode>('restaurant')
  const [key, setKey] = useState(0)

  useEffect(() => {
    onModeChange?.(mode)
  }, [mode, onModeChange])

  useEffect(() => {
    // Restaurant ~11s, then rent ~9s, then loop
    const dwell = mode === 'restaurant' ? 11000 : 9000
    const timer = window.setTimeout(() => {
      setMode((m) => (m === 'restaurant' ? 'rent' : 'restaurant'))
      setKey((k) => k + 1)
    }, dwell)
    return () => window.clearTimeout(timer)
  }, [mode])

  const showRent = mode === 'rent'
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)'

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: 420, overflow: 'hidden' }}>
      {/* Restaurant scene — gentle fade + slight drift */}
      <div style={{
        position: showRent ? 'absolute' : 'relative',
        inset: 0,
        opacity: showRent ? 0 : 1,
        transform: showRent ? 'translateX(-18px) scale(0.985)' : 'translateX(0) scale(1)',
        transition: `opacity 1.05s ${ease}, transform 1.15s ${ease}`,
        pointerEvents: showRent ? 'none' : 'auto',
        zIndex: showRent ? 0 : 1,
      }}>
        <OrderScene key={`order-${key}`} />
      </div>

      {/* Rent ledger — overlaps with a soft crossfade */}
      <div style={{
        position: showRent ? 'relative' : 'absolute',
        inset: 0,
        opacity: showRent ? 1 : 0,
        transform: showRent ? 'translateX(0) scale(1)' : 'translateX(18px) scale(0.985)',
        transition: `opacity 1.05s ${ease}, transform 1.15s ${ease}`,
        pointerEvents: showRent ? 'auto' : 'none',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: showRent ? 1 : 0,
      }}>
        <RentLedger key={`rent-${key}`} />
      </div>
    </div>
  )
}
