import { useState, useEffect, useRef } from 'react'
import {
  Scissors,
  Check,
  QrCode,
  ClipboardList,
  ShoppingBag,
  CreditCard,
  Building2,
  Key,
  Banknote,
  Wrench,
  FileText,
  UtensilsCrossed,
  Ticket,
  Hand,
  ArrowRight,
} from 'lucide-react'
import { usePageMeta } from './hooks/usePageMeta'

/* -------------------------------------------------------------
   Concept: a kitchen order ticket, not a SaaS dashboard.
   Paper, modern Outfit typography, a rubber stamp, a spike of tickets.
   ------------------------------------------------------------- */

const C = {
  paper: '#efe6d2',
  paperLt: '#f7f1e3',
  ink: '#26201a',
  inkSoft: '#000000',
  stamp: '#b23425',
  spike: '#8a7355',
  ok: '#3f5c3c',
}

const FONT = "'Outfit Variable', 'Outfit', ui-sans-serif, system-ui, sans-serif"

// Landing hero only — events page uses /hero-bg.jpg separately.
const heroPhoto = '/hero-restaurant.jpg'

/* -------------------------------------------------------------
   Zigzag ticket edge
   ------------------------------------------------------------- */

function Zigzag({ color = C.paperLt, flip = false }) {
  const teeth = 26

  const pts = Array.from({ length: teeth }, (_, i) => {
    const x = (i / teeth) * 100
    const y = i % 2 === 0 ? 0 : 100
    return `${x},${y}`
  }).join(' ')

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{
        width: '100%',
        height: 10,
        display: 'block',
        transform: flip ? 'scaleY(-1)' : 'none',
      }}
    >
      <polygon points={`0,100 ${pts} 100,100`} fill={color} />
    </svg>
  )
}

/* -------------------------------------------------------------
   Punch holes
   ------------------------------------------------------------- */

function PunchHoles() {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-evenly',
        padding: '0 6px',
      }}
    >
      {Array.from({ length: 14 }, (_, i) => (
        <div
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: C.paper,
          }}
        />
      ))}
    </div>
  )
}

/* -------------------------------------------------------------
   Signature: a live printing order ticket
   ------------------------------------------------------------- */

const orderLines = [
  { qty: '2x', item: 'Rolex, extra onion' },
  { qty: '1x', item: 'Chicken luwombo' },
  { qty: '3x', item: 'Nile Special' },
  { qty: '1x', item: 'Passion juice' },
]

function OrderTicket({ onStamped }: { onStamped?: (v: boolean) => void }) {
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

function OrderTracker({ visible: show, onComplete }: { visible: boolean; onComplete?: () => void }) {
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
                        animation: 'kodtePulseDot 1s ease-in-out infinite',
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

function OrderScene() {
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
   ------------------------------------------------------------- */

type HeroMode = 'restaurant' | 'rent'

function HeroSceneCycler() {
  const [mode, setMode] = useState<HeroMode>('restaurant')
  const [key, setKey] = useState(0)

  useEffect(() => {
    // Show restaurant scene for ~12 seconds, then switch to rent for ~8 seconds
    const timer = setTimeout(() => {
      if (mode === 'restaurant') {
        setMode('rent')
        setKey(k => k + 1)
        setTimeout(() => {
          setMode('restaurant')
          setKey(k => k + 1)
        }, 8000)
      }
    }, 12000)

    return () => clearTimeout(timer)
  }, [mode])

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: 420 }}>
      {/* Restaurant scene */}
      <div style={{
        position: mode === 'rent' ? 'absolute' : 'relative',
        inset: 0,
        opacity: mode === 'rent' ? 0 : 1,
        transform: mode === 'rent' ? 'scale(0.95) translateY(12px)' : 'scale(1) translateY(0)',
        transition: 'opacity 0.6s ease, transform 0.6s ease',
        pointerEvents: mode === 'rent' ? 'none' : 'auto',
      }}>
        <OrderScene key={`order-${key}`} />
      </div>

      {/* Rent ledger scene */}
      <div style={{
        position: mode !== 'rent' ? 'absolute' : 'relative',
        inset: 0,
        opacity: mode === 'rent' ? 1 : 0,
        transform: mode === 'rent' ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(12px)',
        transition: 'opacity 0.6s ease, transform 0.6s ease',
        pointerEvents: mode === 'rent' ? 'auto' : 'none',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        <RentLedger key={`rent-${key}`} />
      </div>
    </div>
  )
}

function EventTicketStub() {
  const [sold, setSold] = useState(0)
  const target = 214

  useEffect(() => {
    let cancelled = false
    let iv: ReturnType<typeof setInterval> | undefined

    function runCount() {
      let n = 0
      setSold(0)

      iv = setInterval(() => {
        if (cancelled) return

        n += Math.ceil(target / 40)

        if (n >= target) {
          n = target

          if (iv) clearInterval(iv)

          setTimeout(() => {
            if (!cancelled) runCount()
          }, 3800)
        }

        setSold(n)
      }, 45)
    }

    runCount()

    return () => {
      cancelled = true

      if (iv) clearInterval(iv)
    }
  }, [])

  return (
    <div
      style={{
        display: 'flex',
        maxWidth: 460,
        margin: '0 auto',
        boxShadow: '0 24px 50px rgba(38,32,26,0.2)',
        transform: 'rotate(-0.6deg)',
      }}
    >
      <div
        style={{
          background: C.paperLt,
          flex: 1,
          padding: '22px 24px',
          fontFamily: FONT,
          position: 'relative',
        }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontWeight: 700,
            fontSize: 12,
            color: C.stamp,
            letterSpacing: '0.12em',
            marginBottom: 6,
          }}
        >
          ADMIT ONE — EVENT TICKET
        </div>

        <div
          style={{
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: 24,
            letterSpacing: '-0.02em',
            color: C.ink,
            marginBottom: 4,
          }}
        >
          RIVERSIDE SESSIONS
        </div>

        <div
          style={{
            fontSize: 11,
            fontWeight: 500,
            color: C.inkSoft,
            marginBottom: 14,
          }}
        >
          JINJA — SAT 24 OCT — GATE 7:00 PM
        </div>

        <div
          style={{
            display: 'flex',
            gap: 18,
            fontSize: 10.5,
            fontWeight: 500,
            color: C.inkSoft,
            marginBottom: 14,
          }}
        >
          <div>
            <div
              style={{
                color: C.ink,
                fontWeight: 700,
              }}
            >
              GENERAL
            </div>
            UGX 40,000
          </div>

          <div>
            <div
              style={{
                color: C.ink,
                fontWeight: 700,
              }}
            >
              VIP
            </div>
            UGX 120,000
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 10,
            fontWeight: 600,
            color: C.ok,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: C.ok,
              animation:
                'kodtePulseDot 1.4s ease-in-out infinite',
            }}
          />

          {sold} SOLD, LIVE
        </div>
      </div>

      {/* Perforation */}
      <div
        style={{
          position: 'relative',
          width: 0,
        }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: -4,
              top: i * 26 + 6,
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: C.paper,
            }}
          />
        ))}
      </div>

      <div
        style={{
          background: C.ink,
          color: C.paperLt,
          width: 96,
          padding: '18px 12px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          animation:
            'kodteGatePulse 2.6s ease-in-out infinite',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 1.5,
          }}
        >
          {Array.from({ length: 25 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 5,
                height: 5,
                background:
                  (i * 7) % 3 === 0
                    ? C.paperLt
                    : 'transparent',
              }}
            />
          ))}
        </div>

        <span
          style={{
            fontFamily: FONT,
            fontWeight: 600,
            fontSize: 8.5,
            letterSpacing: '0.06em',
            writingMode: 'vertical-rl',
          }}
        >
          SCAN AT GATE
        </span>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------
   Ticket Book replacement — "DEPARTURES BOARD" split-flap widget
   ------------------------------------------------------------- */

const FB = {
  board: C.paper,
  boardEdge: C.spike,
  flap: C.paperLt,
  flapDim: '#e8dfcc',
  ink: C.ink,
  amber: C.stamp,
  ok: C.ok,
}

const flapEvents = [
  { title: 'RIVERSIDE SESSIONS', venue: 'JINJA', date: 'SAT 24 OCT  7:00 PM', tier1: 'GENERAL', price1: '40,000', tier2: 'VIP', price2: '120,000', sold: 214 },
  { title: 'NEON GARDEN RAVE', venue: 'KAMPALA', date: 'FRI 07 NOV  9:00 PM', tier1: 'REGULAR', price1: '30,000', tier2: 'TABLE', price2: '300,000', sold: 88 },
  { title: 'LAKE BREEZE BRUNCH', venue: 'ENTEBBE', date: 'SUN 16 NOV  11:00 AM', tier1: 'BRUNCH', price1: '55,000', tier2: 'COUPLE', price2: '90,000', sold: 57 },
  { title: 'AFROBEATS FRIDAY', venue: 'KAMPALA', date: 'FRI 21 NOV  8:00 PM', tier1: 'STANDARD', price1: '25,000', tier2: 'VIP BOOTH', price2: '200,000', sold: 341 },
]

const FLAP_TITLE_WIDTH = 19 // fixed-width flap row for the title

function flapPad(str: string, len: number) {
  const s = str.toUpperCase().slice(0, len)
  return s + ' '.repeat(len - s.length)
}

/* Single flap cell — flips on character change */
function FlapChar({ char, delay = 0, size = 15 }: { char: string; delay?: number; size?: number }) {
  const [display, setDisplay] = useState(char)
  const [flip, setFlip] = useState(false)
  const prev = useRef(char)

  useEffect(() => {
    if (char === prev.current) return
    prev.current = char
    const t0 = setTimeout(() => {
      setFlip(true)
      const t1 = setTimeout(() => setDisplay(char), 130)
      const t2 = setTimeout(() => setFlip(false), 260)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }, delay)
    return () => clearTimeout(t0)
  }, [char, delay])

  return (
    <div style={{
      position: 'relative', width: size * 0.72, height: size * 1.15,
      background: FB.flap, borderRadius: 2,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
      boxShadow: `0 1px 0 ${C.spike}44`,
      perspective: 120,
      flexShrink: 0,
    }}>
      {/* center seam */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: `${C.spike}55`, zIndex: 3 }} />
      {/* subtle top/bottom shading like real flap halves */}
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(255,255,255,0.18), transparent 50%, ${C.spike}18 51%, transparent)` }} />
      <span style={{
        position: 'relative', zIndex: 2,
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: size * 0.62,
        color: FB.ink,
        transform: flip ? 'rotateX(-90deg)' : 'rotateX(0deg)',
        transition: 'transform 0.13s ease-in',
        display: 'inline-block',
      }}>
        {display === ' ' ? '\u00A0' : display}
      </span>
    </div>
  )
}

function FlapWord({ text, width, size = 15, gap = 2 }: { text: string; width: number; size?: number; gap?: number }) {
  const chars = flapPad(text, width).split('')
  return (
    <div style={{ display: 'flex', gap }}>
      {chars.map((c, i) => (
        <FlapChar key={i} char={c} delay={i * 35} size={size} />
      ))}
    </div>
  )
}

/* A whole-line flap for less critical rows (venue/date, tiers) */
function FlapLine({ text, size = 11 }: { text: string; size?: number }) {
  const [display, setDisplay] = useState(text)
  const [flip, setFlip] = useState(false)
  const prev = useRef(text)

  useEffect(() => {
    if (text === prev.current) return
    prev.current = text
    setFlip(true)
    const t1 = setTimeout(() => setDisplay(text), 140)
    const t2 = setTimeout(() => setFlip(false), 280)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [text])

  return (
    <div style={{
      background: FB.flap, borderRadius: 3, padding: '5px 10px',
      position: 'relative', overflow: 'hidden', display: 'inline-block',
    }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: `${C.spike}44` }} />
      <span style={{
        fontFamily: FONT,
        fontWeight: 600, fontSize: size, color: FB.ink, letterSpacing: '0.04em',
        display: 'inline-block',
        transform: flip ? 'rotateX(-85deg)' : 'rotateX(0deg)',
        transition: 'transform 0.16s ease-in',
      }}>
        {display}
      </span>
    </div>
  )
}

/* Digit counter that flips up as it climbs, like a mechanical tally */
function FlapNumber({ value, digits = 3, size = 15 }: { value: number; digits?: number; size?: number }) {
  const str = String(value).padStart(digits, '0').split('')
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {str.map((d, i) => (
        <FlapChar key={i} char={d} delay={i * 25} size={size} />
      ))}
    </div>
  )
}

function DeparturesBoard({ onDone }: { onDone?: () => void } = {}) {
  const [idx, setIdx] = useState(0)
  const [sold, setSold] = useState(flapEvents[0].sold)
  const flipCount = useRef(0)
  const maxFlips = 3 // matches the old TicketBook cadence before handing back to the receipt

  useEffect(() => {
    flipCount.current = 0
    const iv = setInterval(() => {
      flipCount.current += 1
      if (flipCount.current >= maxFlips) {
        clearInterval(iv)
        // let the last flap settle before the scene resets
        setTimeout(() => onDone?.(), 1800)
        return
      }
      setIdx((i) => (i + 1) % flapEvents.length)
    }, 3600)
    return () => clearInterval(iv)
  }, [])

  useEffect(() => {
    const target = flapEvents[idx].sold
    let n = 0
    setSold(0)
    const iv = setInterval(() => {
      n += Math.ceil(target / 14)
      if (n >= target) { n = target; clearInterval(iv) }
      setSold(n)
    }, 55)
    return () => clearInterval(iv)
  }, [idx])

  const ev = flapEvents[idx]

  return (
    <div style={{ fontFamily: FONT }}>
      <div style={{
        maxWidth: 400, width: '100%', margin: '0 auto',
        background: `linear-gradient(180deg, ${C.paperLt}, ${C.paper})`,
        border: `3px solid ${FB.boardEdge}55`,
        borderRadius: 10,
        boxShadow: '0 30px 60px rgba(38,32,26,0.22), inset 0 0 0 1px rgba(38,32,26,0.06)',
        padding: '20px 18px 22px',
        boxSizing: 'border-box',
      }}>
        {/* header strip */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.18em', color: FB.amber }}>NOW SELLING</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: FB.ok, boxShadow: `0 0 6px ${FB.ok}` }} />
            <span style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: '0.12em', color: C.inkSoft }}>LIVE</span>
          </div>
        </div>

        {/* title — per-character flap */}
        <div style={{ overflowX: 'auto', marginBottom: 12 }}>
          <FlapWord text={ev.title} width={FLAP_TITLE_WIDTH} size={19} />
        </div>

        {/* venue / date */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <FlapLine text={ev.venue} />
          <FlapLine text={ev.date} />
        </div>

        {/* tiers */}
        <div style={{ display: 'flex', gap: 18, marginBottom: 18 }}>
          {[{ l: ev.tier1, p: ev.price1 }, { l: ev.tier2, p: ev.price2 }].map(({ l, p }) => (
            <div key={l} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', color: C.inkSoft }}>{l}</span>
              <FlapLine text={`UGX ${p}`} size={12} />
            </div>
          ))}
        </div>

        <div style={{ borderTop: `1px dashed ${C.ink}33`, marginBottom: 16 }} />

        {/* sold counter — digit flaps */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FlapNumber value={sold} digits={3} size={17} />
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', color: C.inkSoft }}>SOLD</span>
          </div>
          <span style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: '0.1em', color: C.inkSoft }}>GATE 07</span>
        </div>
      </div>

      {/* dots */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 5, marginTop: 14 }}>
        {flapEvents.map((_, i) => (
          <span key={i} style={{
            width: i === idx ? 18 : 5, height: 5, borderRadius: 3,
            background: i === idx ? FB.amber : `${C.ink}2a`,
            transition: 'all .35s ease',
          }} />
        ))}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------
   Property management — animated rent ledger scene
   ------------------------------------------------------------- */

const rentUnits = [
  { unit: 'A1', tenant: 'Nakato Grace',   status: 'PAID',    amount: '450,000' },
  { unit: 'A2', tenant: 'Ssemakula Dan',  status: 'OVERDUE', amount: '380,000' },
  { unit: 'B1', tenant: 'Atim Christine', status: 'PAID',    amount: '520,000' },
  { unit: 'B2', tenant: 'Okello James',   status: 'UNPAID',  amount: '400,000' },
  { unit: 'C1', tenant: 'Nambi Sarah',    status: 'PARTIAL', amount: '460,000' },
]

function statusChip(s: string) {
  const map: Record<string, { bg: string; color: string; label: string }> = {
    PAID:    { bg: `${C.ok}22`,    color: C.ok,    label: '? PAID' },
    OVERDUE: { bg: `${C.stamp}22`, color: C.stamp, label: '! OVERDUE' },
    UNPAID:  { bg: `${C.ink}11`,   color: C.inkSoft, label: '— UNPAID' },
    PARTIAL: { bg: `${C.spike}22`, color: C.spike, label: '~ PARTIAL' },
  }
  const m = map[s] ?? map.UNPAID
  return (
    <span style={{
      fontSize: 9, fontWeight: 700, letterSpacing: '0.08em',
      background: m.bg, color: m.color,
      padding: '2px 7px', borderRadius: 4,
      whiteSpace: 'nowrap',
    }}>{m.label}</span>
  )
}

function RentLedger() {
  const [visible, setVisible] = useState(0)
  const [highlight, setHighlight] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    function run() {
      setVisible(0)
      setHighlight(null)
      let i = 0
      const iv = setInterval(() => {
        if (cancelled) return
        i += 1
        setVisible(i)
        if (i >= rentUnits.length) {
          clearInterval(iv)
          // pulse overdue row
          setTimeout(() => { if (!cancelled) setHighlight(1) }, 600)
          setTimeout(() => { if (!cancelled) setHighlight(null) }, 1800)
          setTimeout(() => { if (!cancelled) run() }, 5000)
        }
      }, 420)
      return () => clearInterval(iv)
    }

    const stop = run()
    return () => { cancelled = true; stop?.() }
  }, [])

  return (
    <div style={{ position: 'relative', width: 300, transform: 'rotate(-1.2deg)' }}>
      <div style={{ boxShadow: '0 30px 60px rgba(38,32,26,0.25)', borderRadius: 3, overflow: 'hidden' }}>
        <Zigzag />
        <div style={{ background: C.paperLt, padding: '20px 22px 26px', fontFamily: FONT }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: 4 }}>
            <div style={{ fontWeight: 800, fontSize: 20, letterSpacing: '0.06em', color: C.ink }}>Koddly</div>
            <div style={{ fontSize: 9.5, fontWeight: 500, color: C.inkSoft, letterSpacing: '0.1em' }}>SUNSET COURT — RENT LEDGER</div>
          </div>
          <div style={{ borderTop: `1px dashed ${C.ink}55`, margin: '12px 0' }} />

          {/* Column headers */}
          <div style={{ display: 'grid', gridTemplateColumns: '28px 1fr auto', gap: '0 8px', fontSize: 8.5, fontWeight: 700, letterSpacing: '0.1em', color: C.inkSoft, marginBottom: 8 }}>
            <span>UNIT</span><span>TENANT</span><span>STATUS</span>
          </div>

          {/* Rows */}
          <div style={{ minHeight: rentUnits.length * 32 }}>
            {rentUnits.map((r, i) => (
              <div key={r.unit} style={{
                display: 'grid',
                gridTemplateColumns: '28px 1fr auto',
                gap: '0 8px',
                alignItems: 'center',
                padding: '5px 6px',
                marginBottom: 2,
                borderRadius: 5,
                background: highlight === i
                  ? `${C.stamp}18`
                  : i % 2 === 0 ? `${C.ink}05` : 'transparent',
                opacity: i < visible ? 1 : 0,
                transform: i < visible ? 'translateY(0)' : 'translateY(4px)',
                transition: 'opacity .25s ease, transform .25s ease, background .4s ease',
              }}>
                <span style={{ fontSize: 10.5, fontWeight: 800, color: C.stamp }}>{r.unit}</span>
                <span style={{ fontSize: 11, fontWeight: 500, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.tenant}</span>
                {statusChip(r.status)}
              </div>
            ))}
          </div>

          <div style={{ borderTop: `1px dashed ${C.ink}55`, margin: '12px 0 8px' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontWeight: 600, color: C.inkSoft }}>
            <span>{visible} / {rentUnits.length} UNITS LOADED</span>
            <span style={{ color: C.ok }}>
              {visible >= rentUnits.length ? '? LIVE' : '? SYNCING—'}
            </span>
          </div>

          {/* Barcode nod */}
          <div style={{ display: 'flex', gap: 1.5, marginTop: 14, justifyContent: 'center' }}>
            {Array.from({ length: 34 }, (_, i) => (
              <div key={i} style={{ width: 2, height: (i * 7) % 5 === 0 ? 20 : 12, background: C.ink }} />
            ))}
          </div>
        </div>
        <Zigzag flip />
      </div>
    </div>
  )
}

const rentFeatures = [
  {
    Icon: Key,
    title: 'Tenant QR access',
    body: 'Each tenant gets a personal QR link. Scan to pay, view history, request maintenance.',
    photo: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=500&q=80',
    objectPosition: 'center 40%',
  },
  {
    Icon: Banknote,
    title: 'Rent collection',
    body: 'Mobile money payments straight to your ledger. Track paid, partial, and overdue in one view.',
    photo: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=500&q=80',
    objectPosition: 'center 30%',
  },
  {
    Icon: Wrench,
    title: 'Maintenance requests',
    body: 'Tenants report issues from their phone. You track and close them from the dashboard.',
    photo: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=500&q=80',
    objectPosition: 'center 50%',
  },
  {
    Icon: FileText,
    title: 'Lease management',
    body: 'Move-in dates, lease terms, renewal notices. Everything in one place.',
    photo: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=500&q=80',
    objectPosition: 'center 30%',
  },
]

function RentFeatureCards() {
  const rot = [1.2, -0.8, 0.6, -1.4]
  return (
    <div style={{ maxWidth: 1040, margin: '0 auto' }}>
      <h2 style={{
        textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 20,
        letterSpacing: '0.08em', color: C.ink, marginBottom: 30,
      }}>
        WHAT'S INCLUDED
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20 }}>
        {rentFeatures.map(({ Icon, title, body, photo, objectPosition }, i) => (
          <div key={title} style={{
            position: 'relative', background: C.paperLt, borderRadius: 4,
            padding: '0 20px 22px',
            boxShadow: '0 14px 30px rgba(38,32,26,0.14)',
            transform: `rotate(${rot[i]}deg)`,
          }}>
            <Zigzag />
            <div style={{ position: 'relative', margin: '0 -20px', padding: '14px 16px 0', background: `linear-gradient(180deg, ${C.paper} 0%, ${C.paperLt} 100%)` }}>
              <div style={{
                position: 'absolute', top: 6, left: '50%',
                transform: `translateX(-50%) rotate(${rot[i] > 0 ? -5 : 5}deg)`,
                width: 48, height: 16, background: C.stamp, opacity: 0.5,
                boxShadow: '0 2px 4px rgba(38,32,26,0.12)', zIndex: 2, pointerEvents: 'none',
              }} />
              <div style={{
                position: 'relative', height: 128, overflow: 'hidden', borderRadius: 4,
                border: `1px solid ${C.spike}40`,
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.45), 0 10px 22px rgba(38,32,26,0.16)',
                background: C.paper,
              }}>
                <img src={photo} alt="" loading="lazy" decoding="async" style={{
                  width: '100%', height: '100%', objectFit: 'cover',
                  objectPosition, display: 'block',
                  filter: 'sepia(0.14) contrast(1.06) saturate(1.08)', transform: 'scale(1.02)',
                }} />
                <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(239,230,210,0.05) 0%, rgba(239,230,210,0.55) 88%, rgba(247,241,227,0.95) 100%)` }} />
              </div>
            </div>
            <div style={{ padding: '0 0 4px' }}>
              <div style={{
                width: 38, height: 38, borderRadius: 8, background: C.paperLt,
                border: `1.5px solid ${C.stamp}55`, display: 'flex', alignItems: 'center',
                justifyContent: 'center', marginTop: -22, marginBottom: 14,
                boxShadow: '0 4px 10px rgba(38,32,26,0.18)', position: 'relative', zIndex: 1,
              }}>
                <Icon size={17} color={C.stamp} strokeWidth={2} />
              </div>
              <h3 style={{
                fontFamily: FONT, fontWeight: 800, fontSize: 'clamp(14px, 2vw, 16px)',
                letterSpacing: '0.02em', color: C.ink, marginBottom: 8, lineHeight: 1.3,
              }}>
                {title.toUpperCase()}
              </h3>
              <p style={{
                fontFamily: FONT, fontSize: 'clamp(12px, 1.5vw, 13.5px)', fontWeight: 400,
                lineHeight: 1.65, color: C.inkSoft, margin: 0,
              }}>
                {body}
              </p>
            </div>
            <Zigzag flip />
          </div>
        ))}
      </div>
    </div>
  )
}

const rentPhotos = [
  {
    url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=500&q=80',
    caption: 'Units, tracked',
    rot: -4,
  },
  {
    url: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=500&q=80',
    caption: 'Keys, handed over',
    rot: 3,
  },
  {
    url: 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=500&q=80',
    caption: 'Rent, collected',
    rot: -2,
  },
  {
    url: 'https://images.unsplash.com/photo-1523217582562-09d0def993a6?auto=format&fit=crop&w=500&q=80',
    caption: 'Issues, resolved',
    rot: 5,
  },
]

function RentPhotoStrip() {
  return (
    <section style={{ padding: '10px 24px 90px' }}>
      <div style={{ fontFamily: FONT, fontSize: 11.5, fontWeight: 600, color: C.stamp, letterSpacing: '0.1em', marginBottom: 10, textAlign: 'center' }}>
        FROM THE PROPERTY
      </div>
      <h2 style={{ fontFamily: FONT, fontWeight: 700, fontSize: 'clamp(18px,2.5vw,26px)', letterSpacing: '-0.01em', color: C.inkSoft, margin: '0 0 34px', textAlign: 'center' }}>
        Real landlords, real tenants
      </h2>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 28, flexWrap: 'wrap', maxWidth: 1000, margin: '0 auto' }}>
        {rentPhotos.map((p) => (
          <Polaroid key={p.caption} {...p} />
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------
   Steps
   ------------------------------------------------------------- */

const steps = [
  {
    n: '01',
    title: 'Set up your space',
    body: 'Restaurant catalog, event tiers, or rental units — configure once and go live instantly.',
  },
  {
    n: '02',
    title: 'Share one QR code',
    body: 'Guests order from the table. Fans buy tickets at the gate. Tenants pay rent from their phone.',
  },
  {
    n: '03',
    title: 'Run everything live',
    body: 'One dashboard covers orders, ticket sales, and rent collection — all in real time.',
  },
]

function TicketStack() {
  const rot = [-6, 2, -2]

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        gap: 26,
        flexWrap: 'wrap',
        padding: '20px 0 10px',
      }}
    >
      {steps.map((s, i) => (
        <div
          key={s.n}
          style={{
            background: C.paperLt,
            width: 220,
            borderRadius: 2,
            padding: '18px 18px 22px',
            transform: `rotate(${rot[i]}deg)`,
            boxShadow:
              '0 14px 30px rgba(38,32,26,0.18)',
            fontFamily: FONT,
          }}
        >
          <PunchHoles />

          <div
            style={{
              fontFamily: FONT,
              fontWeight: 800,
              fontSize: 30,
              color: `${C.ink}33`,
              marginTop: 10,
            }}
          >
            {s.n}
          </div>

          <div
            style={{
              fontWeight: 700,
              fontSize: 14,
              color: C.ink,
              margin: '6px 0 8px',
            }}
          >
            {s.title}
          </div>

          <div
            style={{
              fontSize: 11.5,
              fontWeight: 400,
              lineHeight: 1.6,
              color: C.inkSoft,
            }}
          >
            {s.body}
          </div>
        </div>
      ))}
    </div>
  )
}

/* -------------------------------------------------------------
   Features
   ------------------------------------------------------------- */

const topFeatures = [
  {
    Icon: QrCode,
    title: 'Instant QR generation',
    body: 'One code, live the moment you sign up.',
    photo: '/pexels-kampus-7289717.jpg',
    objectPosition: 'center 40%',
  },
  {
    Icon: ClipboardList,
    title: 'Live order dashboard',
    body: 'Orders land in real time — pending to ready in a tap.',
    photo: '/features/dashboard.jpg',
    objectPosition: 'center top',
  },
  {
    Icon: ShoppingBag,
    title: 'Catalog management',
    body: 'Edit items anytime, customers see it instantly.',
    photo: '/features/catalog.jpg',
    objectPosition: 'center 55%',
  },
  {
    Icon: CreditCard,
    title: 'Payment tracking',
    body: 'Mark paid, unpaid, or refunded. Revenue at a glance.',
    photo: '/features/payments.jpg',
    objectPosition: 'center 40%',
  },
]

function FeatureCards() {
  const rot = [-1.4, 0.8, -0.6, 1.2]

  return (
    <div
      style={{
        maxWidth: 1040,
        margin: '0 auto',
      }}
    >
      <h2
        style={{
          textAlign: 'center',
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 20,
          letterSpacing: '0.08em',
          color: C.ink,
          marginBottom: 30,
        }}
      >
        WHAT'S INCLUDED
      </h2>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 20,
        }}
      >
        {topFeatures.map(
          ({ Icon, title, body, photo, objectPosition }, i) => (
            <div
              key={title}
              style={{
                position: 'relative',
                background: C.paperLt,
                borderRadius: 4,
                padding: '0 20px 22px',
                boxShadow: '0 14px 30px rgba(38,32,26,0.14)',
                transform: `rotate(${rot[i]}deg)`,
              }}
            >
              <Zigzag />

              {/* Photo print */}
              <div
                style={{
                  position: 'relative',
                  margin: '0 -20px',
                  padding: '14px 16px 0',
                  background: `linear-gradient(180deg, ${C.paper} 0%, ${C.paperLt} 100%)`,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: 6,
                    left: '50%',
                    transform: `translateX(-50%) rotate(${rot[i] > 0 ? -5 : 5}deg)`,
                    width: 48,
                    height: 16,
                    background: C.stamp,
                    opacity: 0.5,
                    boxShadow: '0 2px 4px rgba(38,32,26,0.12)',
                    zIndex: 2,
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'relative',
                    height: 128,
                    overflow: 'hidden',
                    borderRadius: 4,
                    border: `1px solid ${C.spike}40`,
                    boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.45), 0 10px 22px rgba(38,32,26,0.16)',
                    background: C.paper,
                  }}
                >
                  <img
                    src={photo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: objectPosition,
                      display: 'block',
                      filter: 'sepia(0.14) contrast(1.06) saturate(1.08)',
                      transform: 'scale(1.02)',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(180deg, rgba(239,230,210,0.05) 0%, rgba(239,230,210,0.55) 88%, rgba(247,241,227,0.95) 100%)',
                    }}
                  />
                </div>
              </div>

              <div style={{ padding: '0 0 4px' }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 8,
                    background: C.paperLt,
                    border: `1.5px solid ${C.stamp}55`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: -22,
                    marginBottom: 14,
                    boxShadow: '0 4px 10px rgba(38,32,26,0.18)',
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  <Icon size={17} color={C.stamp} strokeWidth={2} />
                </div>

                <h3
                  style={{
                    fontFamily: FONT,
                    fontWeight: 800,
                    fontSize: 'clamp(14px, 2vw, 16px)',
                    letterSpacing: '0.02em',
                    color: C.ink,
                    marginBottom: 8,
                    lineHeight: 1.3,
                  }}
                >
                  {title.toUpperCase()}
                </h3>

                <p
                  style={{
                    fontFamily: FONT,
                    fontSize: 'clamp(12px, 1.5vw, 13.5px)',
                    fontWeight: 400,
                    lineHeight: 1.65,
                    color: C.inkSoft,
                    margin: 0,
                  }}
                >
                  {body}
                </p>
              </div>

              <Zigzag flip />
            </div>
          )
        )}
      </div>

      <div
        style={{
          textAlign: 'center',
          marginTop: 32,
          fontFamily: FONT,
          fontSize: 11.5,
          fontWeight: 500,
          color: C.inkSoft,
          letterSpacing: '0.08em',
        }}
      >
        + EVENT TICKET SALES & SCANNING, ONE PLAN
      </div>
    </div>
  )
}

/* -------------------------------------------------------------
   Venues
   ------------------------------------------------------------- */

const venues = [
  { name: 'Serena Hotel', city: 'Kampala' },
  { name: 'Riverside Sessions', city: 'Jinja' },
  { name: 'Sunset Court Apartments', city: 'Kampala' },
  { name: 'Cafe Javas', city: 'Kampala' },
  { name: 'Neon Garden Rave', city: 'Kampala' },
  { name: 'Hillview Residences', city: 'Entebbe' },
  { name: 'Source of the Nile Grill', city: 'Jinja' },
  { name: 'Lake Breeze Brunch', city: 'Entebbe' },
  { name: 'Igongo Cultural Centre', city: 'Mbarara' },
  { name: 'Green Valley Estates', city: 'Mbarara' },
  { name: 'Afrobeats Friday', city: 'Kampala' },
  { name: 'Acholi Inn', city: 'Gulu' },
]

function Manifest() {
  const loop = [...venues, ...venues]

  return (
    <div
      style={{
        overflow: 'hidden',
        borderTop: `1px dashed ${C.ink}44`,
        borderBottom: `1px dashed ${C.ink}44`,
      }}
    >
      <div
        style={{
          display: 'flex',
          width: 'max-content',
          animation:
            'kodteManifest 32s linear infinite',
        }}
      >
        {loop.map((v, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'baseline',
              padding: '14px 30px',
              fontFamily: FONT,
              fontSize: 12.5,
              fontWeight: 500,
              color: C.inkSoft,
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ color: C.stamp }}>
              {String(
                (i % venues.length) + 1
              ).padStart(2, '0')}
            </span>

            <span
              style={{
                color: C.ink,
                fontWeight: 600,
              }}
            >
              {v.name}
            </span>

            <span>— {v.city.toUpperCase()}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------
   Photo strip — real photographs, taped in like proofs pinned to
   a corkboard above the counter. This is the one place real
   photography enters an otherwise illustrated page, so it's kept
   small, tactile, and framed like physical prints rather than a
   generic hero image or stock-photo banner.
   ------------------------------------------------------------- */

const galleryPhotos = [
  {
    url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=500&q=80',
    caption: 'Table for two, order in',
    rot: -5,
  },
  {
    url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=500&q=80',
    caption: 'Scan, tap, done',
    rot: 3,
  },
  {
    url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=500&q=80',
    caption: 'Kitchen keeps up',
    rot: -2,
  },
  {
    url: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=500&q=80',
    caption: 'Gate night, tickets scanning',
    rot: 4,
  },
]

function Polaroid({ url, caption, rot }: { url: string; caption: string; rot: number }) {
  return (
    <div
      style={{
        background: '#fffdf8',
        padding: '10px 10px 16px',
        boxShadow: '0 16px 32px rgba(38,32,26,0.22)',
        transform: `rotate(${rot}deg)`,
        width: 190,
        flexShrink: 0,
        position: 'relative',
      }}
    >
      {/* washi tape */}
      <div
        style={{
          position: 'absolute',
          top: -10,
          left: '50%',
          transform: `translateX(-50%) rotate(${rot > 0 ? -6 : 6}deg)`,
          width: 56,
          height: 20,
          background: C.stamp,
          opacity: 0.5,
          boxShadow: '0 2px 4px rgba(38,32,26,0.15)',
        }}
      />

      <div
        style={{
          width: '100%',
          aspectRatio: '1 / 1',
          overflow: 'hidden',
          background: C.paper,
        }}
      >
        <img
          src={url}
          alt={caption}
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            filter: 'sepia(0.12) contrast(1.03)',
          }}
        />
      </div>

      <div
        style={{
          textAlign: 'center',
          fontFamily: FONT,
          fontSize: 11,
          fontWeight: 600,
          color: C.inkSoft,
          letterSpacing: '0.02em',
          marginTop: 10,
        }}
      >
        {caption}
      </div>
    </div>
  )
}

function PhotoStrip() {
  return (
    <section style={{ padding: '10px 24px 90px' }}>
      <div
        style={{
          fontFamily: FONT,
          fontSize: 11.5,
          fontWeight: 600,
          color: C.stamp,
          letterSpacing: '0.1em',
          marginBottom: 10,
          textAlign: 'center',
        }}
      >
        FROM THE COUNTER
      </div>

      <h2
        style={{
          fontFamily: FONT,
          fontWeight: 700,
          fontSize: 'clamp(18px,2.5vw,26px)',
          letterSpacing: '-0.01em',
          color: C.inkSoft,
          margin: '0 0 34px',
          textAlign: 'center',
        }}
      >
        Real tables, real gates
      </h2>

      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 28,
          flexWrap: 'wrap',
          maxWidth: 1000,
          margin: '0 auto',
        }}
      >
        {galleryPhotos.map((p) => (
          <Polaroid key={p.caption} {...p} />
        ))}
      </div>
    </section>
  )
}

/* -------------------------------------------------------------
   Main
   ------------------------------------------------------------- */

/* -------------------------------------------------------------
   Shared "Get Started" button — matches the header stamp style
   ------------------------------------------------------------- */

function GetStartedButton({ onClick }: { onClick?: () => void }) {
  return (
    <button
      className="kodte-stamp-btn"
      style={{
        background: 'transparent',
        border: `2.5px solid ${C.stamp}`,
        color: C.stamp,
        borderRadius: 8,
        padding: '7px 16px',
        fontFamily: FONT,
        fontSize: 14,
        fontWeight: 800,
        letterSpacing: '0.06em',
        cursor: 'pointer',
        transform: 'rotate(-2deg)',
      }}
      onClick={onClick}
    >
      Get Started
    </button>
  )
}

type KodteLandingTicketProps = {
  onGetStarted?: () => void
  onOpenRestaurantPortal?: () => void
  onCreateEventTicket?: () => void
  onOpenRentManager?: () => void
}

export default function KodteLandingTicket({
  onGetStarted,
  onOpenRestaurantPortal,
  onCreateEventTicket,
  onOpenRentManager,
}: KodteLandingTicketProps = {}) {
  const [showNavbarChoiceHint, setShowNavbarChoiceHint] = useState(false)

  useEffect(() => {
    function handleChooseWorkspaceHint() {
      setShowNavbarChoiceHint(true)
      window.setTimeout(() => setShowNavbarChoiceHint(false), 4500)
    }
    window.addEventListener('koddly:choose-workspace', handleChooseWorkspaceHint)
    return () => window.removeEventListener('koddly:choose-workspace', handleChooseWorkspaceHint)
  }, [])

  usePageMeta({
    title: 'Koddly — QR ordering, tickets & rent',
    description:
      'One QR code for restaurants, event organisers, and landlords. Scan to order, buy tickets, or pay rent — all from one live dashboard.',
    canonicalPath: '/',
    suppressSuffix: true,
  })

  return (
    <div
      className={showNavbarChoiceHint ? 'kodte-choose-mode' : undefined}
      style={{
        background: C.paper,
        color: C.ink,
        minHeight: '100vh',
        overflowX: 'hidden',
        overflowY: 'auto',
        scrollbarWidth: 'none' as const,
        fontFamily: FONT,
      }}
    >
      <style>{`
        * {
          box-sizing: border-box;
        }

        html, body {
          margin: 0;
          overflow-x: hidden;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }

        html::-webkit-scrollbar,
        body::-webkit-scrollbar {
          display: none;
        }

        body {
          margin: 0;
          font-family: ${FONT};
        }

        button,
        input,
        textarea,
        select {
          font-family: ${FONT};
        }

        @keyframes kodteManifest {
          from {
            transform: translateX(0);
          }

          to {
            transform: translateX(-50%);
          }
        }

        @keyframes kodteDeckIn {
          from {
            opacity: 0;
            transform: translateY(18px) rotate(-4deg);
          }

          to {
            opacity: 1;
            transform: translateY(0) rotate(0deg);
          }
        }

        @keyframes kodtePulseDot {
          0%,
          100% {
            opacity: 1;
            transform: scale(1);
          }

          50% {
            opacity: 0.4;
            transform: scale(0.75);
          }
        }

        @keyframes kodteGatePulse {
          0%,
          100% {
            box-shadow:
              inset 0 0 0 0 rgba(246,237,225,0);
          }

          50% {
            box-shadow:
              inset 0 0 14px 0 rgba(246,237,225,0.15);
          }
        }

        .kodte-stamp-btn {
          transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        }

        .kodte-stamp-btn:hover {
          transform: rotate(-2deg) scale(1.03);
        }

        /* -- Ticket section two-col on wide screens -- */
        .kodte-ticket-section {
          padding: 20px 24px 90px;
          text-align: center;
        }
        .kodte-ticket-grid {
          display: block;
        }
        @media (min-width: 1100px) {
          .kodte-ticket-section {
            padding: 20px 0 90px clamp(24px, 6vw, 100px);
            text-align: left;
          }
          .kodte-ticket-grid {
            display: grid;
            grid-template-columns: 1fr auto;
            align-items: center;
            gap: 0;
          }
          .kodte-ticket-text {
            max-width: 480px;
          }
          .kodte-ticket-visual {
            display: flex;
            justify-content: flex-start;
            margin-left: -40px;
          }
        }
        @media (min-width: 1400px) {
          .kodte-ticket-visual {
            margin-left: -80px;
          }
        }
        .kodte-hero-grid {
          display: grid;
          grid-template-columns: 1fr auto;
          align-items: center;
          gap: 0;
        }
        .kodte-scene-wrap {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          overflow: hidden;
        }
        .kodte-scene-inner {
          width: min(560px, 100%);
          min-height: 420px;
          position: relative;
        }

        @media (min-width: 1100px) {
          .kodte-scene-wrap {
            justify-content: flex-start;
            margin-left: -40px;
          }
          .kodte-scene-inner {
            width: min(700px, 55vw);
            min-height: 460px;
          }
        }

        @media (min-width: 1400px) {
          .kodte-scene-wrap {
            margin-left: -80px;
          }
          .kodte-scene-inner {
            width: min(780px, 52vw);
            min-height: 480px;
          }
        }
        .kodte-nav-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .kodte-choice-hint {
          display: inline-flex;
          align-items: center;
          background: ${C.paperLt};
          border: 1px dashed ${C.stamp};
          color: ${C.stamp};
          border-radius: 8px;
          padding: 6px 8px;
          margin-right: 2px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          transform: rotate(-2deg);
          animation: kodteHintBob .9s ease-in-out infinite;
          white-space: nowrap;
        }
        @keyframes kodteHintBob {
          0%, 100% { transform: rotate(-2deg) translateY(0); }
          50% { transform: rotate(-2deg) translateY(-2px); }
        }
        .kodte-choose-mode .kodte-nav-btn-secondary {
          display: inline-flex !important;
        }
        .kodte-choose-mode .kodte-nav-btn-property,
        .kodte-choose-mode .kodte-nav-btn-restaurants {
          box-shadow: 0 0 0 3px rgba(178, 52, 37, 0.18);
        }
        .kodte-footer-grid {
          display: grid;
          grid-template-columns: 1.3fr 1fr 1fr 1fr;
          gap: 32px;
          padding-bottom: 32px;
        }
        .kodte-footer-bottom {
          display: flex;
          flex-direction: row;
          gap: 8px;
          justify-content: center;
          text-align: center;
        }

        @media (max-width: 860px) {
          .kodte-hero-grid {
            grid-template-columns: 1fr;
          }
          .kodte-scene-wrap {
            justify-content: center;
            padding: 40px 16px 0;
          }
          .kodte-scene-inner {
            width: min(520px, calc(100vw - 32px));
            min-height: 360px;
          }
        }

        @media (max-width: 640px) {
          .kodte-scene-inner {
            width: 100%;
            min-height: 300px;
          }
          .kodte-nav-btn-secondary {
            display: none;
          }
        }

        @media (max-width: 700px) {
          .kodte-footer-grid {
            grid-template-columns: 1fr 1fr;
          }
          .kodte-footer-bottom {
            flex-direction: column;
          }
        }

        @media (max-width: 420px) {
          .kodte-footer-grid {
            grid-template-columns: 1fr;
          }
        }

        .kodte-rent-hero {
          flex-direction: row;
        }
        @media (max-width: 760px) {
          .kodte-rent-hero {
            flex-direction: column;
            align-items: center;
          }
        }
      `}</style>

      {/* Subtle paper grain */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          opacity: 0.5,
          backgroundImage: `repeating-linear-gradient(
            0deg,
            ${C.ink}05 0 1px,
            transparent 1px 3px
          )`,
        }}
      />

      <div
        style={{
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* HEADER */}
        <header
          style={{
            borderBottom: `1px dashed ${C.ink}44`,
            padding: '18px 24px',
          }}
        >
          <div
            style={{
              maxWidth: 1100,
              margin: '0 auto',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <a
              href="#"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                textDecoration: 'none',
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <img
                  src="/koddlylogo3.png"
                  alt=""
                  width={28}
                  height={28}
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'block',
                  }}
                />
              </div>

              <span
                style={{
                  fontFamily: FONT,
                  fontSize: 24,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  color: C.ink,
                }}
              >
                Koddly
              </span>
            </a>

            <div
              className="kodte-nav-actions"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              {showNavbarChoiceHint ? (
                <span
                  className="kodte-choice-hint"
                  role="status"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <Hand size={13} />
                  <ArrowRight size={12} />
                  <span>Choose</span>
                </span>
              ) : null}
              {/* TICKETING BUTTON - HIDDEN FOR NOW
              <button
                onClick={onCreateEventTicket}
                className="kodte-stamp-btn kodte-nav-btn-secondary"
                style={{
                  background: 'transparent',
                  border: `1.5px dashed ${C.ink}66`,
                  color: C.ink,
                  borderRadius: 6,
                  padding: '7px 14px',
                  fontFamily: FONT,
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <Scissors size={14} />
                 Ticketing
              </button>
              */}

              <button
                onClick={onOpenRentManager}
                className="kodte-stamp-btn kodte-nav-btn-secondary kodte-nav-btn-property"
                style={{
                  background: 'transparent',
                  border: `1.5px dashed ${C.ink}66`,
                  color: C.ink,
                  borderRadius: 6,
                  padding: '7px 14px',
                  fontFamily: FONT,
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <Building2 size={14} />
                Property Management
              </button>

              <button
                onClick={onOpenRestaurantPortal ?? onGetStarted}
                className="kodte-stamp-btn kodte-nav-btn-restaurants"
                style={{
                  background: 'transparent',
                  border: `2.5px solid ${C.stamp}`,
                  color: C.stamp,
                  borderRadius: 8,
                  padding: '7px 16px',
                  fontFamily: FONT,
                  fontSize: 14,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  cursor: 'pointer',
                  transform: 'rotate(-2deg)',
                }}
              >
                Restaurants &amp; Bars
              </button>
            </div>
          </div>
        </header>

        {/* HERO */}
        <section
          style={{
            position: 'relative',
            padding: 'clamp(50px,8vw,90px) 0 60px',
            overflow: 'hidden',
          }}
        >
          {/* Backdrop photo — a real counter, faded under a paper wash
              so the illustration reads as printed on top of it rather
              than a photo competing with the ticket graphics. */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 0,
            }}
          >
            <img
              src={heroPhoto}
              alt=""
              loading="eager"
              decoding="async"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center 45%',
                filter: 'sepia(0.18) contrast(0.96) brightness(1.08) saturate(1.05)',
              }}
            />

            {/* paper-toned scrim — readable text on the left, photo visible on the right */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: `linear-gradient(100deg, ${C.paper} 0%, ${C.paper}e8 26%, ${C.paper}b3 48%, ${C.paper}55 68%, ${C.paper}22 100%)`,
              }}
            />
          </div>

          <div
            className="kodte-hero-grid"
            style={{
              position: 'relative',
              zIndex: 1,
            }}
          >
            <div style={{ paddingLeft: 'clamp(24px, 6vw, 100px)', maxWidth: 580 }}>
              <div
                style={{
                  fontFamily: FONT,
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: C.stamp,
                  letterSpacing: '0.1em',
                  marginBottom: 20,
                }}
              >

              </div>

              <h1
                style={{
                  fontFamily: FONT,
                  fontWeight: 500,
                  fontSize: 'clamp(28px,4.5vw,52px)',
                  lineHeight: 1.05,
                  letterSpacing: '-0.04em',
                  margin: '0 0 28px',
                }}
              >
                ONE SCAN.{' '}
                <span style={{ color: C.stamp, whiteSpace: 'nowrap' }}>
                  TOTAL CONTROL.
                </span>
              </h1>

              <p
                style={{
                  fontFamily: FONT,
                  fontSize: 14,
                  fontWeight: 400,
                  lineHeight: 1.7,
                  color: '#000000',
                  maxWidth: 480,
                  margin: '0 0 40px',
                  opacity: 1,
                }}
              >
                One platform, one QR code — restaurants take orders, event organisers sell tickets at the gate, and landlords collect rent. Everything runs from one live dashboard.
              </p>

              <div
                style={{
                  display: 'flex',
                  gap: 14,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <GetStartedButton onClick={onGetStarted} />
              </div>
            </div>

            <div className="kodte-scene-wrap">
              <div className="kodte-scene-inner">
                <HeroSceneCycler />
              </div>
            </div>
          </div>
        </section>

        <Manifest />

        {/* THREE MODULES */}
        <section
          style={{
            padding: '72px 24px 56px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily: FONT,
              fontSize: 11.5,
              fontWeight: 600,
              color: C.stamp,
              letterSpacing: '0.1em',
              marginBottom: 10,
            }}
          >
            ONE PLATFORM
          </div>
          <h2
            style={{
              fontFamily: FONT,
              fontWeight: 800,
              fontSize: 'clamp(18px,2.8vw,30px)',
              letterSpacing: '-0.02em',
              color: C.ink,
              margin: '0 0 14px',
            }}
          >
            Everything runs on one QR code
          </h2>
          <p
            style={{
              fontFamily: FONT,
              fontSize: 13.5,
              fontWeight: 400,
              lineHeight: 1.7,
              color: C.inkSoft,
              maxWidth: 520,
              margin: '0 auto 48px',
            }}
          >
            Koddly is built around a single mechanic — scan a QR, get things done. We've applied that to three operations that still run on paper and chasing.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 20,
              maxWidth: 880,
              margin: '0 auto',
            }}
          >
            {([
              {
                Icon: UtensilsCrossed,
                label: 'RESTAURANTS & BARS',
                headline: 'QR Ordering',
                body: 'Guests scan, order, and pay from their phone. Orders land on the kitchen dashboard instantly. No app download needed.',
                rot: -1.2,
              },
              /* HIDING TICKETING FOR NOW
              {
                Icon: Ticket,
                label: 'EVENT ORGANISERS',
                headline: 'Ticket Sales & Gate Scanning',
                body: 'Sell tiered tickets online, scan QR codes at the gate, and watch live attendance counts from any device.',
                rot: 0.8,
              },
              */
              {
                Icon: Building2,
                label: 'LANDLORDS & PROPERTY MANAGERS',
                headline: 'Rent Collection',
                body: 'Tenants scan a QR code per unit to pay rent by mobile money. Track paid, partial, and overdue across all units.',
                rot: -0.5,
              },
            ] as const).map(({ Icon, label, headline, body, rot }) => (
              <div
                key={label}
                style={{
                  background: C.paperLt,
                  borderRadius: 4,
                  padding: '24px 22px 26px',
                  boxShadow: '0 14px 30px rgba(38,32,26,0.14)',
                  transform: `rotate(${rot}deg)`,
                  fontFamily: FONT,
                  textAlign: 'left',
                }}
              >
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: C.paperLt,
                    border: `1.5px solid ${C.stamp}55`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 16,
                    boxShadow: '0 4px 10px rgba(38,32,26,0.14)',
                  }}
                >
                  <Icon size={20} color={C.stamp} strokeWidth={1.8} />
                </div>
                <div
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: C.stamp,
                    marginBottom: 8,
                  }}
                >
                  {label}
                </div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    color: C.ink,
                    marginBottom: 10,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {headline}
                </div>
                <p
                  style={{
                    fontSize: 12,
                    fontWeight: 400,
                    lineHeight: 1.65,
                    color: C.inkSoft,
                    margin: 0,
                  }}
                >
                  {body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* STEPS */}
        <section
          style={{
            padding: '80px 24px 40px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontFamily: FONT,
              fontSize: 11.5,
              fontWeight: 600,
              color: C.stamp,
              letterSpacing: '0.1em',
              marginBottom: 10,
            }}
          >
            HOW IT WORKS
          </div>

          <h2
            style={{
              fontFamily: FONT,
              fontWeight: 700,
              fontSize: 'clamp(18px,2.5vw,26px)',
              letterSpacing: '-0.01em',
              color: C.inkSoft,
              margin: '0 0 8px',
            }}
          >
            Three steps to your first scan
          </h2>

          <TicketStack />
        </section>

        {/* PHOTO STRIP — real photography, taped in like counter proofs */}
        <PhotoStrip />

        {/* EVENT TICKETING - HIDDEN FOR NOW */}
        {/*
        <section
          className="kodte-ticket-section"
          style={{ textAlign: 'center' }}
        >
          <div className="kodte-ticket-text" style={{ maxWidth: 480, margin: '0 auto' }}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: 11.5,
              fontWeight: 600,
              color: C.stamp,
              letterSpacing: '0.1em',
              marginBottom: 10,
            }}
          >
            ALSO ON KODDLY
          </div>

          <h2
            style={{
              fontFamily: FONT,
              fontWeight: 700,
              fontSize: 'clamp(18px,2.5vw,26px)',
              letterSpacing: '-0.01em',
              color: C.inkSoft,
              margin: '0 0 8px',
            }}
          >
            Sell event tickets the same way
          </h2>

          <p
            style={{
              fontFamily: FONT,
              fontSize: 11.5,
              fontWeight: 400,
              lineHeight: 1.6,
              color: C.inkSoft,
              maxWidth: 360,
              margin: '0 auto 28px',
            }}
          >
            Same platform, same QR — sell tickets, scan at the gate, watch sales live.
          </p>
          </div>

          <div className="kodte-ticket-visual" style={{ justifyContent: 'center', marginLeft: 0 }}>
          <EventTicketStub />
          </div>
        </section>
        */}

        {/* FEATURES - HIDDEN FOR NOW (Contains ticketing features) */}
        {/*
        <section
          style={{
            padding: '0 24px 90px',
          }}
        >
          <FeatureCards />
        </section>
        */}

        {/* PROPERTY MANAGEMENT */}
        <section
          style={{
            padding: '80px 24px 0',
            borderTop: `1px dashed ${C.ink}44`,
          }}
        >
          {/* Eyebrow + headline */}
          <div style={{ textAlign: 'center', marginBottom: 50 }}>
            <div style={{ fontFamily: FONT, fontSize: 11.5, fontWeight: 600, color: C.stamp, letterSpacing: '0.1em', marginBottom: 10 }}>
              ALSO ON KODDLY
            </div>
            <h2 style={{ fontFamily: FONT, fontWeight: 800, fontSize: 'clamp(18px,2.5vw,26px)', letterSpacing: '-0.01em', color: C.ink, margin: '0 0 16px', lineHeight: 1.05 }}>
              PROPERTY MANAGEMENT
            </h2>
            <p style={{ fontFamily: FONT, fontSize: 14, fontWeight: 400, lineHeight: 1.7, color: C.inkSoft, maxWidth: 480, margin: '0 auto' }}>
              Collect rent, manage leases, handle maintenance requests — all from one dashboard. Tenants scan a QR to pay and report issues from their phone.
            </p>
          </div>

          {/* Ledger scene + callout side by side on wide, stacked on mobile */}
          <div
            className="kodte-rent-hero"
            style={{ maxWidth: 1040, margin: '0 auto 70px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(24px, 5vw, 60px)', flexWrap: 'wrap' }}
          >
            <div style={{ flexShrink: 0 }}>
              <RentLedger />
            </div>

            {/* Three benefit tickets */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 320 }}>
              {[
                { n: '01', title: 'Add your property', body: 'Units, monthly amounts, grace periods. Set up in minutes.' },
                { n: '02', title: 'QR codes per unit', body: 'Print a QR code for every unit. Tenants scan it to pay rent straight from their phone.' },
                { n: '03', title: 'Track everything', body: 'Paid, overdue, partial — live. Reminders go out automatically.' },
              ].map((s, i) => (
                <div key={s.n} style={{
                  background: C.paperLt,
                  borderRadius: 2,
                  padding: '14px 18px 16px',
                  transform: `rotate(${[-1.5, 1, -0.5][i]}deg)`,
                  boxShadow: '0 10px 24px rgba(38,32,26,0.14)',
                  fontFamily: FONT,
                }}>
                  <PunchHoles />
                  <div style={{ fontWeight: 800, fontSize: 24, color: `${C.ink}33`, marginTop: 8 }}>{s.n}</div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: C.ink, margin: '4px 0 6px' }}>{s.title}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 400, lineHeight: 1.6, color: C.inkSoft }}>{s.body}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PROPERTY FEATURE CARDS */}
        <section style={{ padding: '0 24px 90px' }}>
          <RentFeatureCards />
        </section>

        {/* PROPERTY PHOTO STRIP */}
        <RentPhotoStrip />



        {/* CTA */}
        <section
          style={{
            padding: '0 24px 90px',
          }}
        >
          <div
            style={{
              maxWidth: 560,
              margin: '0 auto',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                borderTop: `2px dashed ${C.ink}66`,
                position: 'relative',
                paddingTop: 34,
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: -11,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: C.paper,
                  padding: '0 10px',
                  color: C.inkSoft,
                }}
              >
                <Scissors size={16} />
              </span>

              <h2
                style={{
                  fontFamily: FONT,
                  fontWeight: 800,
                  fontSize:
                    'clamp(28px,4vw,42px)',
                  letterSpacing: '-0.03em',
                  margin: '0 0 14px',
                }}
              >
                READY TO GO LIVE?
              </h2>

              <p
                style={{
                  fontFamily: FONT,
                  fontSize: 13,
                  fontWeight: 400,
                  lineHeight: 1.7,
                  color: C.inkSoft,
                  margin: '0 0 28px',
                }}
              >
                Orders, tickets, or rent — five minutes to your first scan. No card, no install.
              </p>

              <GetStartedButton onClick={onGetStarted} />
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer
          style={{
            borderTop: `1px dashed ${C.ink}44`,
            padding: '48px 24px 26px',
            fontFamily: FONT,
          }}
        >
          <div
            style={{
              maxWidth: 1100,
              margin: '0 auto',
            }}
          >
            <div className="kodte-footer-grid">
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: 0,
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      overflow: 'hidden',
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src="/koddlylogo3.png"
                      alt=""
                      width={28}
                      height={28}
                      style={{ width: '100%', height: '100%', display: 'block' }}
                    />
                  </div>
                  <span
                    style={{
                      fontFamily: FONT,
                      fontSize: 24,
                      fontWeight: 600,
                      letterSpacing: '0.06em',
                      color: '#000000',
                    }}
                  >
                    Koddly
                  </span>
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: '#000000',
                    marginBottom: 12,
                  }}
                >
                  PRODUCT
                </div>

                {[
                  'QR Menus',
                  'Order Dashboard',
                  /* 'Event Ticketing', - Hidden for now */
                  'Property Management',
                  'Payments',
                ].map((l) => (
                  <button
                    key={l}
                    type="button"
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 400,
                      color: '#000000',
                      marginBottom: 8,
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      fontFamily: FONT,
                      textAlign: 'left',
                      textDecoration: 'none',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                    onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: '#000000',
                    marginBottom: 12,
                  }}
                >
                  COMPANY
                </div>

                {['About', 'Contact', 'Support'].map(
                  (l) => (
                    <button
                      key={l}
                      type="button"
                      style={{
                        display: 'block',
                        fontSize: 12,
                        fontWeight: 400,
                        color: '#000000',
                        marginBottom: 8,
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        fontFamily: FONT,
                        textAlign: 'left',
                        textDecoration: 'none',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                      onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                    >
                      {l}
                    </button>
                  )
                )}
              </div>

              <div>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    color: '#000000',
                    marginBottom: 12,
                  }}
                >
                  LEGAL
                </div>

                {[
                  'Terms of Service',
                  'Privacy Policy',
                ].map((l) => (
                  <button
                    key={l}
                    type="button"
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 400,
                      color: '#000000',
                      marginBottom: 8,
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      fontFamily: FONT,
                      textAlign: 'left',
                      textDecoration: 'none',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                    onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="kodte-footer-bottom"
              style={{
                borderTop: `1px dashed #00000044`,
                paddingTop: 20,
                gap: 8,
                fontSize: 11,
                fontWeight: 400,
                color: '#000000',
              }}
            >
              <span>
                © {new Date().getFullYear()} Qbilabs SMC.
                All rights reserved.
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}