import { useCallback, useEffect, useState } from 'react'
import { Gift, RefreshCw, TicketPercent } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Business } from '../api/types'
import {
  crmApi,
  type CrmAnalytics,
  type CrmWelcomeSettings,
  type WelcomeRewardKind,
} from '../api/services'

const REWARD_OPTIONS: Array<{ value: WelcomeRewardKind; label: string; hint: string }> = [
  { value: 'FREE_DRINK', label: 'Free drink', hint: 'First-timers get a drink on you' },
  { value: 'FREE_BITE', label: 'Free bite', hint: 'A small snack or starter' },
  { value: 'FREE_FOOD', label: 'Free food', hint: 'A food item of your choice' },
]

export function CustomersPage({ business }: { business: Business }) {
  const [analytics, setAnalytics] = useState<CrmAnalytics | null>(null)
  const [welcome, setWelcome] = useState<CrmWelcomeSettings | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [rewardKind, setRewardKind] = useState<WelcomeRewardKind>('FREE_DRINK')
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [redeemCode, setRedeemCode] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const [a, w] = await Promise.all([
        crmApi.analytics(business.id),
        crmApi.getWelcome(business.id),
      ])
      setAnalytics(a)
      setWelcome(w)
      setEnabled(w.enabled)
      setRewardKind((w.rewardKind as WelcomeRewardKind) || 'FREE_DRINK')
      setTitle(w.title || '')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load offers')
    } finally {
      setLoading(false)
    }
  }, [business.id])

  useEffect(() => {
    void reload()
  }, [reload])

  async function handleSaveWelcome() {
    setSaving(true)
    try {
      const saved = await crmApi.saveWelcome(business.id, {
        enabled,
        rewardKind,
        title: title.trim() || undefined,
        expiryDays: welcome?.expiryDays || 7,
      })
      setWelcome(saved)
      setEnabled(saved.enabled)
      setRewardKind((saved.rewardKind as WelcomeRewardKind) || 'FREE_DRINK')
      setTitle(saved.title || '')
      toast.success(saved.enabled ? 'First-visit gift is on' : 'First-visit gift is off')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save welcome gift')
    } finally {
      setSaving(false)
    }
  }

  async function handleRedeem() {
    if (!redeemCode.trim()) {
      toast.error('Enter the code from the guest’s phone')
      return
    }
    try {
      await crmApi.redeem(business.id, redeemCode.trim())
      toast.success('Welcome gift redeemed')
      setRedeemCode('')
      void reload()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Redeem failed')
    }
  }

  if (loading && !welcome) {
    return (
      <section className="crm-page">
        <p className="crm-empty">Loading…</p>
      </section>
    )
  }

  return (
    <section className="crm-page">
      <header className="crm-header">
        <div>
          <h2>Offers</h2>
          <p>
            Optional first-visit gift for new phones. Bound to their device — no OTP or email.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void reload()} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : undefined} />
          Refresh
        </Button>
      </header>

      <div className="metric-grid crm-metrics crm-metrics-simple" aria-label="Offer metrics">
        <div>
          <span>ISSUED</span>
          <strong>{analytics?.offersIssued ?? 0}</strong>
        </div>
        <div>
          <span>REDEEMED</span>
          <strong>{analytics?.offersRedeemed ?? 0}</strong>
        </div>
        <div>
          <span>STATUS</span>
          <strong>{welcome?.enabled ? 'On' : 'Off'}</strong>
        </div>
      </div>

      <div className="crm-panel crm-gift-bar">
        <div className="crm-panel-head">
          <Gift size={16} />
          <div>
            <h3>First-visit gift</h3>
            <p>Off by default. Turn on only if you want first-timers to get something free.</p>
          </div>
        </div>

        <label className="crm-toggle-row">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>Offer a free item to first-time visitors</span>
        </label>

        <div className={`crm-welcome-options${enabled ? '' : ' is-disabled'}`}>
          <div className="crm-reward-picks" role="radiogroup" aria-label="Free item type">
            {REWARD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`crm-reward-pick${rewardKind === opt.value ? ' is-active' : ''}`}
                onClick={() => setRewardKind(opt.value)}
                disabled={!enabled}
              >
                <strong>{opt.label}</strong>
                <span>{opt.hint}</span>
              </button>
            ))}
          </div>

          <label className="crm-field crm-field-grow">
            <span>Label guests see (optional)</span>
            <Input
              placeholder={REWARD_OPTIONS.find((o) => o.value === rewardKind)?.label}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!enabled}
            />
          </label>
        </div>

        <div className="crm-welcome-actions">
          <Button type="button" onClick={() => void handleSaveWelcome()} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          {welcome?.enabled ? (
            <span className="crm-pill crm-pill-yes">Live for new devices</span>
          ) : (
            <span className="crm-pill">Not offering yet</span>
          )}
        </div>
      </div>

      <div className="crm-panel" style={{ maxWidth: 420 }}>
        <div className="crm-panel-head">
          <TicketPercent size={16} />
          <div>
            <h3>Redeem</h3>
            <p>Guest shows the code on their phone. Tap redeem.</p>
          </div>
        </div>
        <div className="crm-stack">
          <Input
            placeholder="Code on guest phone"
            value={redeemCode}
            onChange={(e) => setRedeemCode(e.target.value)}
            autoCapitalize="characters"
          />
          <Button type="button" onClick={() => void handleRedeem()}>
            Redeem
          </Button>
        </div>
      </div>
    </section>
  )
}
