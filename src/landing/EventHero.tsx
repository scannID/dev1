import { useState, useEffect, useRef } from 'react'
import { Ticket } from 'lucide-react'
import { C, FONT } from './tokens'

export function EventTicketStub() {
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
                'koddlyPulseDot 1.4s ease-in-out infinite',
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
            'koddlyGatePulse 2.6s ease-in-out infinite',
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

export function flapPad(str: string, len: number) {
  const s = str.toUpperCase().slice(0, len)
  return s + ' '.repeat(len - s.length)
}

/* Single flap cell — flips on character change */
export function FlapChar({ char, delay = 0, size = 15 }: { char: string; delay?: number; size?: number }) {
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

export function FlapWord({ text, width, size = 15, gap = 2 }: { text: string; width: number; size?: number; gap?: number }) {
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
export function FlapLine({ text, size = 11 }: { text: string; size?: number }) {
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
export function FlapNumber({ value, digits = 3, size = 15 }: { value: number; digits?: number; size?: number }) {
  const str = String(value).padStart(digits, '0').split('')
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {str.map((d, i) => (
        <FlapChar key={i} char={d} delay={i * 25} size={size} />
      ))}
    </div>
  )
}

export function DeparturesBoard({ onDone }: { onDone?: () => void } = {}) {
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

export function statusChip(s: string) {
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
