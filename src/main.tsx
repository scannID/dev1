import { StrictMode, useState, useEffect, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import MarketingLayout from './marketing/MarketingLayout'
import { slugFromPathname, MARKETING_SLUGS, type MarketingSlug } from './marketing/routes'
import CustomerMenu from './CustomerMenu'
import QuickPayTrack from './quickpay/QuickPayTrack'
import QuickPayCustomer from './quickpay/QuickPayCustomer'
import TicketPurchasePage from './tickets/TicketPurchasePage'
import TicketViewPage from './tickets/TicketViewPage'
import GateScanPage from './tickets/GateScanPage'
import EventTicketPage from './EventTicket'
import NotFoundPage from './NotFoundPage'
import TicketTransferAcceptPage from './tickets/TicketTransferPage'
import keycloak, {
  hasPortalSession,
  hasRentManagerSession,
  initKeycloak,
  isRestaurantAccount,
  logoutMerchant,
  waitForKeycloak,
} from './keycloak'
import { applyDarkMode, initThemeFromStorage, persistDarkMode, readDarkMode } from './lib/theme'
import { DanceLoader } from './components/DanceLoader'
import { WaveLoader } from './components/WaveLoader'
import { CookieConsent } from './components/CookieConsent'
import { KitchenDisplayPage } from './kitchen/KitchenDisplayPage'
import { clearStaffSession } from './api/client'
import ReceiptPage from './receipt/ReceiptPage'
import EventsDiscoveryPage from './tickets/EventsDiscoveryPage'
import RentPayPage from './rent/RentPayPage'
import MaintenanceRequestPage from './rent/MaintenanceRequestPage'
import RentDashboard from './rent/RentDashboard'

initThemeFromStorage()

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

function resolveKitchenRoute(): string | null {
  const match = window.location.pathname.match(/^\/kitchen\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveCustomerRoute(): { businessId: string; qrToken: string | null } | null {
  const url = new URL(window.location.href)
  const bid = url.searchParams.get('bid')
  const qr = url.searchParams.get('qr')

  const pathMatch = url.pathname.match(/^\/b\/([^/]+)\/?$/)
  if (pathMatch) {
    return { businessId: decodeURIComponent(pathMatch[1]), qrToken: qr }
  }

  if (bid) {
    return { businessId: bid, qrToken: qr }
  }

  return null
}

function resolvePayRoute(): string | null {
  const match = window.location.pathname.match(/^\/pay\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveTrackRoute(): string | null {
  const match = window.location.pathname.match(/^\/track\/([^/]+)\/?$/)
  if (match) return decodeURIComponent(match[1])
  return new URL(window.location.href).searchParams.get('track')
}

function resolveTicketViewRoute(): string | null {
  const match = window.location.pathname.match(/^\/ticket\/view\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveTicketTransferRoute(): string | null {
  const match = window.location.pathname.match(/^\/ticket\/transfer\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveTicketPurchaseRoute(): string | null {
  const match = window.location.pathname.match(/^\/ticket\/([^/]+)\/?$/)
  if (!match) return null
  const token = decodeURIComponent(match[1])
  // Reserved paths under /ticket/* — not event purchase tokens
  if (token === 'gate' || token === 'view') return null
  return token
}

function resolveEventsRoute(): boolean {
  return /^\/events\/?$/.test(window.location.pathname)
}

function resolveCreateEventRoute(): boolean {
  return /^\/create-event\/?$/.test(window.location.pathname)
}

function resolveGateScanRoute(): boolean {
  return /^\/ticket\/gate\/?$/.test(window.location.pathname)
}

function resolveReceiptRoute(): string | null {
  const match = window.location.pathname.match(/^\/receipt\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveRentPayRoute(): string | null {
  const match = window.location.pathname.match(/^\/rent\/pay\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveRentMaintenanceRoute(): string | null {
  const match = window.location.pathname.match(/^\/rent\/maintenance\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

function resolveRentDashboardRoute(): boolean {
  const p = window.location.pathname
  // Matches /rent/dashboard or /rent/dashboard/<anything> (legacy key URLs still land here)
  return /^\/rent\/dashboard(\/.*)?$/.test(p)
}

/**
 * Returns true when the current pathname is not the root, not a known
 * functional route prefix, and not a marketing slug — i.e. genuinely unknown.
 * Used to render the 404 page instead of silently falling back to landing.
 */
function resolveIsUnknownPath(): boolean {
  const p = window.location.pathname.replace(/\/+$/, '') || '/'
  if (p === '/') return false
  // All functional route prefixes handled earlier in main.tsx
  const knownPrefixes = [
    '/kitchen/', '/receipt/', '/b/', '/pay/', '/track/',
    '/ticket/', '/create-event', '/ticket/gate', '/events',
    '/rent/', '/portal',
  ]
  if (knownPrefixes.some((prefix) => p === prefix.replace(/\/$/, '') || p.startsWith(prefix))) return false
  // Marketing slugs
  if (MARKETING_SLUGS.some((slug) => p === `/${slug}`)) return false
  return true
}

function goToLanding() {
  window.location.href = '/'
}

const customerRoute = resolveCustomerRoute()
const kitchenBusinessId = resolveKitchenRoute()
const payToken = resolvePayRoute()
const trackNumber = resolveTrackRoute()
// Ticketing module chilled — discovery / create / purchase / gate are paused.
// Existing ticket view + transfer stay available for already-issued tickets.
const TICKETING_UI_ENABLED = false

const ticketViewToken = resolveTicketViewRoute()
const ticketTransferToken = resolveTicketTransferRoute()
const ticketMasterTokenRaw = resolveTicketPurchaseRoute()
const eventsRouteRaw = resolveEventsRoute()
const createEventRouteRaw = resolveCreateEventRoute()
const gateScanRouteRaw = resolveGateScanRoute()

const ticketMasterToken = TICKETING_UI_ENABLED ? ticketMasterTokenRaw : null
const eventsRoute = TICKETING_UI_ENABLED ? eventsRouteRaw : false
const createEventRoute = TICKETING_UI_ENABLED ? createEventRouteRaw : false
const gateScanRoute = TICKETING_UI_ENABLED ? gateScanRouteRaw : false
const ticketingPausedRoute =
  !TICKETING_UI_ENABLED &&
  !!(eventsRouteRaw || createEventRouteRaw || gateScanRouteRaw || ticketMasterTokenRaw)

function TicketingPausedPage({ title }: { title: string }) {
  return (
    <div
      style={{
        minHeight: '100svh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        fontFamily: 'system-ui, sans-serif',
        background: '#f7f7f5',
        color: '#1a1a1a',
      }}
    >
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 650 }}>{title}</h1>
        <p style={{ margin: '12px 0 0', fontSize: 15, lineHeight: 1.5, color: '#5c5c5c' }}>
          Event ticketing is paused for now. Restaurant and rent features are still available.
        </p>
        <button
          type="button"
          onClick={goToLanding}
          style={{
            marginTop: 20,
            padding: '10px 18px',
            borderRadius: 10,
            border: '1px solid #d4d4d0',
            background: '#fff',
            cursor: 'pointer',
            fontSize: 14,
            fontWeight: 560,
          }}
        >
          Back to home
        </button>
      </div>
    </div>
  )
}
const receiptOrderId = resolveReceiptRoute()
const rentPayToken = resolveRentPayRoute()
const rentMaintenanceToken = resolveRentMaintenanceRoute()
const rentDashboardRoute = resolveRentDashboardRoute()
const isUnknownPath = resolveIsUnknownPath()

if (kitchenBusinessId) {
  function KitchenRoot() {
    const [ready, setReady] = useState(false)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
      let cancelled = false
      waitForKeycloak()
        .then((authenticated) => {
          if (cancelled) return
          if (authenticated && keycloak.token) {
            setReady(true)
            return
          }
          setError('Sign in to the merchant app first, then open Kitchen.')
        })
        .catch(() => {
          if (!cancelled) setError('Could not restore merchant session for kitchen.')
        })
      return () => {
        cancelled = true
      }
    }, [])

    if (error) {
      return (
        <main className="kitchen-shell">
          <p className="kitchen-empty">{error}</p>
        </main>
      )
    }
    if (!ready) {
      return (
        <main className="kitchen-shell">
          <DanceLoader label="Loading kitchen…" />
        </main>
      )
    }
    return <KitchenDisplayPage businessId={kitchenBusinessId} />
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <>
        <KitchenRoot />
        <CookieConsent />
      </>
    </StrictMode>,
  )
} else if (receiptOrderId !== null) {
  document.documentElement.classList.add('cm-app')
  applyDarkMode(false)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ReceiptPage />
    </StrictMode>,
  )
} else if (rentPayToken !== null) {
  // ── /rent/pay/:token — tenant payment page ──────────────────────────────
  document.documentElement.classList.add('cm-app')
  applyDarkMode(false)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RentPayPage token={rentPayToken} />
    </StrictMode>,
  )
} else if (rentMaintenanceToken !== null) {
  // ── /rent/maintenance/:token — tenant maintenance request page ──────────
  document.documentElement.classList.add('cm-app')
  applyDarkMode(false)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <MaintenanceRequestPage token={rentMaintenanceToken} />
    </StrictMode>,
  )
} else if (rentDashboardRoute) {
  // ── /rent/dashboard — Keycloak-authenticated portfolio dashboard ────────
  applyDarkMode(false)

  const RENT_SESSION_KEY = 'scanny-rent-authenticated'
  const RENT_INTENT_KEY  = 'scanny-rent-login-intent'

  function RentDashboardRoot() {
    type RPhase = 'boot' | 'app' | 'redirecting' | 'denied'
    const [phase, setPhase] = useState<RPhase>('boot')
    const [deniedMessage, setDeniedMessage] = useState(
      'This account cannot open Property Management. Please sign in with a properties account.',
    )
    const RENT_FORCE_LOGIN_KEY = 'scanny-rent-force-login'

    // Always init Keycloak first, then either show app or redirect to Keycloak immediately.
    useEffect(() => {
      let cancelled = false
      waitForKeycloak().then((authenticated) => {
        if (cancelled) return
        sessionStorage.removeItem(RENT_INTENT_KEY)
        const forceLogin = sessionStorage.getItem(RENT_FORCE_LOGIN_KEY) === '1'
        if (!forceLogin && authenticated && hasRentManagerSession()) {
          sessionStorage.setItem(RENT_SESSION_KEY, '1')
          setPhase('app')
          return
        }

        sessionStorage.removeItem(RENT_SESSION_KEY)
        sessionStorage.removeItem(RENT_FORCE_LOGIN_KEY)

        // Signed in, but wrong portal — show an error instead of silently re-prompting login.
        if (authenticated && !hasRentManagerSession()) {
          setDeniedMessage(
            isRestaurantAccount()
              ? 'Restaurant accounts can’t open Property Management. Sign in with a properties account, or use the restaurant portal instead.'
              : 'This account cannot open Property Management. Please sign in with a properties account.',
          )
          setPhase('denied')
          return
        }

        sessionStorage.setItem(RENT_INTENT_KEY, '1')
        void keycloak.login({
          redirectUri: window.location.origin + '/rent/dashboard',
          ...(forceLogin ? { prompt: 'login' as const } : {}),
        }).catch(() => {
          sessionStorage.removeItem(RENT_INTENT_KEY)
        })
      }).catch(() => {
        if (cancelled) return
        sessionStorage.removeItem(RENT_SESSION_KEY)
        sessionStorage.setItem(RENT_INTENT_KEY, '1')
        void keycloak.login({
          redirectUri: window.location.origin + '/rent/dashboard',
          prompt: 'login',
        }).catch(() => {
          sessionStorage.removeItem(RENT_INTENT_KEY)
        })
      })
      return () => { cancelled = true }
    }, [])

    function handleLogout() {
      setPhase('redirecting')
      sessionStorage.removeItem(RENT_SESSION_KEY)
      sessionStorage.removeItem(RENT_INTENT_KEY)
      sessionStorage.setItem(RENT_FORCE_LOGIN_KEY, '1')
      window.setTimeout(() => {
        // Ends the Keycloak SSO session and returns to the public landing page.
        void keycloak.logout({
          redirectUri: window.location.origin + '/',
        })
      }, 650)
    }

    function retryPropertiesLogin() {
      setPhase('redirecting')
      sessionStorage.removeItem(RENT_SESSION_KEY)
      sessionStorage.setItem(RENT_INTENT_KEY, '1')
      sessionStorage.setItem(RENT_FORCE_LOGIN_KEY, '1')
      void keycloak.logout({
        redirectUri: window.location.origin + '/rent/dashboard',
      })
    }

    if (phase === 'denied') {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'grid',
            placeItems: 'center',
            background: '#fff',
            fontFamily: 'Outfit, ui-sans-serif, system-ui, sans-serif',
            padding: 24,
          }}
        >
          <div
            role="alert"
            style={{
              width: 'min(440px, 100%)',
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#7f1d1d',
              borderRadius: 12,
              padding: '20px 22px',
              boxShadow: '0 10px 30px rgba(127, 29, 29, 0.08)',
            }}
          >
            <strong style={{ display: 'block', fontSize: 16, marginBottom: 8 }}>
              Can’t open Property Management
            </strong>
            <p style={{ margin: '0 0 16px', fontSize: 14, lineHeight: 1.45 }}>
              {deniedMessage}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                onClick={() => { window.location.href = '/' }}
                style={{
                  border: '1px solid #fca5a5',
                  background: '#fff',
                  color: '#7f1d1d',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Back to home
              </button>
              <button
                type="button"
                onClick={retryPropertiesLogin}
                style={{
                  border: 'none',
                  background: '#7f1d1d',
                  color: '#fff',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Use properties account
              </button>
              {isRestaurantAccount() ? (
                <button
                  type="button"
                  onClick={() => {
                    sessionStorage.setItem('scanny-merchant-login-intent', '1')
                    window.location.href = '/'
                  }}
                  style={{
                    border: 'none',
                    background: '#111',
                    color: '#fff',
                    borderRadius: 8,
                    padding: '8px 12px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Open restaurant portal
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )
    }

    if (phase === 'boot' || phase === 'redirecting') {
      return (
        <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#fff', fontFamily: 'Outfit, sans-serif' }}>
          {phase === 'redirecting'
            ? <WaveLoader label="Signing you out…" />
            : <DanceLoader label="Opening Property Management…" />
          }
        </div>
      )
    }

    return <RentDashboard onLogout={handleLogout} />
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RentDashboardRoot />
    </StrictMode>,
  )
} else if (customerRoute) {
  document.documentElement.classList.add('cm-app')
  // Customer UI stays light + white — never inherit merchant dark mode / green-purple tokens.
  applyDarkMode(false)
  const viewport = document.querySelector('meta[name="viewport"]')
  if (viewport) {
    viewport.setAttribute(
      'content',
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
    )
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <CustomerMenu businessId={customerRoute.businessId} qrToken={customerRoute.qrToken} />
    </StrictMode>
  )
} else if (ticketingPausedRoute) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TicketingPausedPage title="Ticketing is paused" />
    </StrictMode>
  )
} else if (eventsRoute) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <EventsDiscoveryPage />
    </StrictMode>
  )
} else if (createEventRoute) {
  applyDarkMode(false)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <>
        <div style={{ minHeight: '100svh', width: '100%', overflow: 'hidden' }}>
          <EventTicketPage onBack={goToLanding} />
        </div>
        <CookieConsent />
      </>
    </StrictMode>
  )
} else if (ticketViewToken) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TicketViewPage accessToken={ticketViewToken} />
    </StrictMode>
  )
} else if (ticketTransferToken) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TicketTransferAcceptPage transferToken={ticketTransferToken} />
    </StrictMode>
  )
} else if (gateScanRoute) {
  const gateParams = new URL(window.location.href).searchParams
  const gatePayload = gateParams.get('p') || gateParams.get('payload')
  const gateEventId = gateParams.get('event') || gateParams.get('eventId')

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <>
        <GateScanPage initialPayload={gatePayload} initialEventId={gateEventId} />
        <CookieConsent />
      </>
    </StrictMode>
  )
} else if (ticketMasterToken) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <TicketPurchasePage masterQrToken={ticketMasterToken} />
    </StrictMode>
  )
} else if (payToken) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QuickPayCustomer qrToken={payToken} />
    </StrictMode>
  )
} else if (trackNumber) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QuickPayTrack trackingNumber={trackNumber} onBack={goToLanding} />
    </StrictMode>
  )
} else {
  const SESSION_KEY = 'scanny-merchant-authenticated'
  const LOGIN_INTENT_KEY = 'scanny-merchant-login-intent'
  const PORTAL_PATH = '/portal'
  const LANDING_URI = window.location.origin + '/'
  const MERCHANT_REDIRECT_URI = window.location.origin + PORTAL_PATH

  const App = lazy(() => import('./App'))
  const LandingPage = lazy(() => import('./LandingPage'))

  type Phase = 'boot' | 'landing' | 'app' | 'redirecting'

  function isPortalPath(pathname = window.location.pathname) {
    return /^\/portal\/?$/.test(pathname)
  }

  function needsAuthRestore() {
    return (
      sessionStorage.getItem(SESSION_KEY) === '1' ||
      sessionStorage.getItem(LOGIN_INTENT_KEY) === '1' ||
      isPortalPath()
    )
  }

  function enterPortal() {
    sessionStorage.setItem(SESSION_KEY, '1')
    if (!isPortalPath()) {
      window.history.replaceState({}, '', PORTAL_PATH)
    }
  }

  function leavePortalToLanding() {
    sessionStorage.removeItem(SESSION_KEY)
    sessionStorage.removeItem(LOGIN_INTENT_KEY)
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/')
    }
  }

  function AuthBootScreen({ mode }: { mode: 'boot' | 'redirecting' }) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--background, #fff)',
          color: 'var(--foreground, #111)',
          fontFamily: 'Outfit, ui-sans-serif, system-ui, sans-serif',
        }}
      >
        {mode === 'redirecting' ? (
          <WaveLoader label="Signing you out…" />
        ) : (
          <DanceLoader label="Opening your portal…" />
        )}
      </div>
    )
  }

  function Root() {
    const [phase, setPhase] = useState<Phase>(() => (needsAuthRestore() ? 'boot' : 'landing'))
    const [authError, setAuthError] = useState<string | null>(null)
    const [darkMode, setDarkMode] = useState(() => readDarkMode())
    const [marketingSlug, setMarketingSlug] = useState<MarketingSlug | null>(() =>
      slugFromPathname(window.location.pathname),
    )

    // Keep portal in history while signed in — browser Back must not revive the login/landing view.
    useEffect(() => {
      const stayInPortalIfLoggedIn = () => {
        if (sessionStorage.getItem(SESSION_KEY) !== '1') return false
        enterPortal()
        // Re-seal this history slot so Back cannot surface the pre-login landing.
        window.history.pushState({ scannyPortal: 1 }, '', PORTAL_PATH)
        setPhase((prev) => (prev === 'redirecting' ? prev : 'app'))
        return true
      }

      const syncFromHistory = () => {
        setMarketingSlug(slugFromPathname(window.location.pathname))
        if (stayInPortalIfLoggedIn()) return
        if (isPortalPath()) {
          window.history.replaceState({}, '', '/')
        }
        setPhase((prev) => (prev === 'app' || prev === 'boot' ? 'landing' : prev))
      }

      const onPageShow = (e: PageTransitionEvent) => {
        // bfcache restore can flash the pre-login landing; snap back to portal if still signed in.
        if (e.persisted) syncFromHistory()
      }

      window.addEventListener('popstate', syncFromHistory)
      window.addEventListener('pageshow', onPageShow)
      return () => {
        window.removeEventListener('popstate', syncFromHistory)
        window.removeEventListener('pageshow', onPageShow)
      }
    }, [])

    // Extra history entry so the first Back stays inside the portal after login.
    useEffect(() => {
      if (phase !== 'app') return
      if (sessionStorage.getItem(SESSION_KEY) !== '1') return
      enterPortal()
      window.history.pushState({ scannyPortal: 1 }, '', PORTAL_PATH)
    }, [phase])

    // Restore dashboard after intentional login or an existing Keycloak portal session.
    useEffect(() => {
      const hadSession = sessionStorage.getItem(SESSION_KEY) === '1'
      const hadIntent = sessionStorage.getItem(LOGIN_INTENT_KEY) === '1'
      const openedPortalUrl = isPortalPath()
      if (!hadSession && !hadIntent && !openedPortalUrl) {
        setPhase((prev) => (prev === 'boot' ? 'landing' : prev))
        return
      }

      let cancelled = false
      waitForKeycloak()
        .then((authenticated) => {
          if (cancelled) return
          sessionStorage.removeItem(LOGIN_INTENT_KEY)
          if (authenticated && hasPortalSession()) {
            enterPortal()
            setAuthError(null)
            setPhase('app')
            return
          }
          leavePortalToLanding()
          if ((hadIntent || openedPortalUrl) && authenticated && !hasPortalSession()) {
            setAuthError(
              hasRentManagerSession()
                ? 'Property accounts can’t open the restaurant portal. Use a restaurant account, or open Property Management instead.'
                : 'This account cannot open the portal. Ask your owner to invite you, or use a merchant account.',
            )
          }
          setPhase('landing')
        })
        .catch(() => {
          if (cancelled) return
          leavePortalToLanding()
          setPhase('landing')
        })

      return () => {
        cancelled = true
      }
    }, [])

    useEffect(() => {
      function handleKeyPress(e: KeyboardEvent) {
        if (e.key !== 'd' && e.key !== 'D') return
        if (e.metaKey || e.ctrlKey || e.altKey) return
        const target = e.target
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          (target instanceof HTMLElement && target.isContentEditable)
        ) {
          return
        }
        e.preventDefault()
        setDarkMode((prev: boolean) => {
          const newMode = !prev
          persistDarkMode(newMode)
          return newMode
        })
      }
      window.addEventListener('keydown', handleKeyPress)
      return () => window.removeEventListener('keydown', handleKeyPress)
    }, [])

    useEffect(() => {
      applyDarkMode(darkMode)
    }, [darkMode])

    function startRestaurantLogin() {
      setAuthError(null)
      sessionStorage.setItem(LOGIN_INTENT_KEY, '1')
      keycloak.login({ redirectUri: MERCHANT_REDIRECT_URI, prompt: 'login' }).catch((err) => {
        sessionStorage.removeItem(LOGIN_INTENT_KEY)
        console.error(err)
      })
    }

    function startPropertyLogin() {
      sessionStorage.setItem('scanny-rent-login-intent', '1')
      keycloak.login({
        redirectUri: window.location.origin + '/rent/dashboard',
        prompt: 'login',
      }).catch(() => {
        sessionStorage.removeItem('scanny-rent-login-intent')
      })
    }

    function handleGetStarted() {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      window.dispatchEvent(new Event('koddly:choose-workspace'))
    }

    function handleLogout() {
      setPhase('redirecting')
      sessionStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(LOGIN_INTENT_KEY)
      clearStaffSession()
      window.setTimeout(() => {
        logoutMerchant(LANDING_URI)
      }, 650)
    }

    const kcUsername = keycloak.authenticated && keycloak.tokenParsed
      ? (keycloak.tokenParsed.name || keycloak.tokenParsed.preferred_username || keycloak.tokenParsed.email || '')
      : ''

    if (phase === 'boot' || phase === 'redirecting') {
      return <AuthBootScreen mode={phase} />
    }

    // 404 — unknown path, render before the Keycloak boot/landing logic
    if (isUnknownPath) {
      return <NotFoundPage onGoHome={() => { window.location.href = '/' }} />
    }
    if (phase === 'app') {
      return (
        <Suspense fallback={<AuthBootScreen mode="boot" />}>
          <App
            onLogout={handleLogout}
            kcUsername={kcUsername}
          />
        </Suspense>
      )
    }

    if (marketingSlug) {
      return <MarketingLayout slug={marketingSlug} onGetStarted={handleGetStarted} />
    }

    return (
      <>
        {authError ? (
          <div
            role="alert"
            style={{
              position: 'fixed',
              top: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 1000,
              maxWidth: 'min(520px, 92vw)',
              padding: '10px 14px',
              borderRadius: 8,
              background: '#7f1d1d',
              color: '#fff',
              fontSize: 14,
              boxShadow: '0 8px 24px rgba(0,0,0,.25)',
            }}
          >
            {authError}
          </div>
        ) : null}
        <Suspense fallback={null}>
          <LandingPage
            onGetStarted={handleGetStarted}
            onOpenRestaurantPortal={startRestaurantLogin}
            onCreateEventTicket={() => {
              window.location.href = '/events'
            }}
            onOpenRentManager={startPropertyLogin}
          />
        </Suspense>
      </>
    )
  }

  // Start Keycloak in the background — do not block first paint for anonymous visitors.
  // Complete OAuth redirect via check-sso; do not promote ambient SSO into a portal session.
  initKeycloak()
    .then((authenticated) => {
      const hadSession = sessionStorage.getItem(SESSION_KEY) === '1'
      const hadIntent = sessionStorage.getItem(LOGIN_INTENT_KEY) === '1'
      if (authenticated && hasPortalSession() && (hadSession || hadIntent || isPortalPath())) {
        enterPortal()
        return
      }
      if (!hadIntent && !isPortalPath()) {
        sessionStorage.removeItem(SESSION_KEY)
      }
    })
    .catch(() => {
      sessionStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(LOGIN_INTENT_KEY)
    })

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <>
        <Root />
        <CookieConsent />
      </>
    </StrictMode>,
  )
}
