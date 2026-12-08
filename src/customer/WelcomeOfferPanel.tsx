import { Gift, X } from 'lucide-react'
import type { DeviceWelcome } from '../api/services'

function kindLabel(kind: string | null | undefined) {
  switch (kind) {
    case 'FREE_BITE':
      return 'free bite'
    case 'FREE_FOOD':
      return 'free food'
    case 'FREE_DRINK':
      return 'free drink'
    default:
      return 'welcome gift'
  }
}

export function WelcomeOfferPanel({
  welcome,
  businessName,
  onClose,
}: {
  welcome: DeviceWelcome
  businessName?: string
  onClose: () => void
}) {
  const open = welcome.enabled && welcome.hasOffer && welcome.status === 'ISSUED' && welcome.code

  return (
    <div className="customer-overlay" role="dialog" aria-modal="true" aria-label="Welcome gift">
      <div className="customer-overlay-card cm-welcome-sheet">
        <div className="customer-overlay-header">
          <div>
            <h2>{open ? 'Your welcome gift' : 'Welcome'}</h2>
            <p className="cm-muted" style={{ margin: '4px 0 0' }}>
              {businessName ? `${businessName} · ` : ''}
              no signup, no code texts
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {!welcome.enabled ? (
          <div className="cm-welcome-empty">
            <Gift size={28} />
            <p>No gift yet</p>
            <span className="cm-muted">Check back if this place turns one on.</span>
          </div>
        ) : open ? (
          <div className="cm-welcome-card">
            <p className="cm-welcome-kicker">First visit on this phone</p>
            <h3>{welcome.title || `Enjoy a ${kindLabel(welcome.rewardKind)}`}</h3>
            <p className="cm-muted">{welcome.description}</p>
            <div className="cm-welcome-code" aria-label="Show this code to staff">
              {welcome.code}
            </div>
            <p className="cm-muted cm-welcome-hint">Show this screen to staff to redeem.</p>
            {welcome.expiresAt ? (
              <p className="cm-muted">
                Valid until {new Date(welcome.expiresAt).toLocaleDateString()}
              </p>
            ) : null}
          </div>
        ) : welcome.status === 'REDEEMED' ? (
          <div className="cm-welcome-empty">
            <Gift size={28} />
            <p>Already used on this phone</p>
            <span className="cm-muted">Thanks for visiting — enjoy your stay.</span>
          </div>
        ) : (
          <div className="cm-welcome-empty">
            <Gift size={28} />
            <p>No open gift on this phone</p>
            <span className="cm-muted">
              {welcome.firstVisit
                ? 'Pull to refresh or reopen the menu if you expected one.'
                : 'This device already claimed the first-visit gift.'}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export function WelcomeOfferBanner({
  welcome,
  onOpen,
}: {
  welcome: DeviceWelcome
  onOpen: () => void
}) {
  if (!welcome.enabled || !welcome.hasOffer || welcome.status !== 'ISSUED' || !welcome.code) {
    return null
  }
  return (
    <button type="button" className="cm-welcome-banner" onClick={onOpen}>
      <Gift size={16} />
      <span>
        <strong>{welcome.title || `Free ${kindLabel(welcome.rewardKind)}`}</strong>
        <em>Show staff · {welcome.code}</em>
      </span>
    </button>
  )
}
