import { useState, useEffect } from 'react'
import { Scissors, Building2, UtensilsCrossed, Ticket, Hand } from 'lucide-react'
import { usePageMeta } from './hooks/usePageMeta'
import { C, FONT, heroPhoto } from './landing/tokens'
import { PunchHoles } from './landing/primitives'
import { HeroSceneCycler } from './landing/OrderHero'
import { EventTicketStub } from './landing/EventHero'
import { RentLedger, RentFeatureCards, RentPhotoStrip } from './landing/RentSection'
import { TicketStack, FeatureCards, Manifest, PhotoStrip, GetStartedButton } from './landing/Marketing'

type KodteLandingTicketProps = {
  onGetStarted?: () => void
  onOpenRestaurantPortal?: () => void
  onCreateEventTicket?: () => void
  onOpenRentManager?: () => void
}

export default function KodteLandingTicket({
  onGetStarted,
  onOpenRestaurantPortal,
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
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: ${C.stamp};
          color: ${C.paper};
          border: none;
          border-radius: 0;
          padding: 7px 18px 7px 10px;
          margin-right: 10px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          white-space: nowrap;
          /* Arrow callout pointing at the nav buttons */
          clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%);
        }
        .kodte-choice-hand {
          display: inline-flex;
          transform-origin: 30% 70%;
          animation: kodteFingerPoint 0.75s ease-in-out infinite;
        }
        @keyframes kodteFingerPoint {
          0%, 100% { transform: translateX(0) rotate(-12deg); }
          50% { transform: translateX(5px) rotate(6deg); }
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
                <span className="kodte-choice-hint" role="status" aria-label="Choose a workspace">
                  <span className="kodte-choice-hand" aria-hidden="true">
                    <Hand size={14} strokeWidth={2.2} />
                  </span>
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
