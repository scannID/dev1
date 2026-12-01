import { useState } from 'react'
import { X } from 'lucide-react'
import { rentDashboardApi } from '../api'
import type { RentUnit, UnitDashboardRow } from '../types'
import { money, periodDisplay } from './format'
import { btnSecondaryStyle } from './styles'
import { AdhocChargeModal } from './AdhocChargeModal'
import { QRCodePanel } from './QRCodePanel'
import { StatusBadge } from './StatusBadge'

export function UnitSheet({
  row,
  propertyId,
  currency,
  onClose,
  onChanged,
  onRequestAddTenant,
}: {
  row: UnitDashboardRow
  propertyId: string
  currency: string
  onClose: () => void
  onChanged: () => void
  onRequestAddTenant: (unit: RentUnit) => void
}) {
  const { unit, currentCharge } = row
  const tenant = unit.activeTenant
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [showAdhoc, setShowAdhoc] = useState(false)
  const [chargeFlash, setChargeFlash] = useState<string | null>(null)

  async function removeTenant() {
    if (!tenant) return
    if (!window.confirm('Deactivate this tenant?')) return
    setBusy(true)
    setErr(null)
    try {
      await rentDashboardApi.deactivateTenant(propertyId, unit.id, tenant.id)
      onChanged()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not deactivate tenant')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.35)' }}
      />
      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          maxWidth: 380,
          zIndex: 1101,
          background: 'var(--card)',
          boxShadow: '-12px 0 40px rgba(0,0,0,0.15)',
          overflowY: 'auto',
          padding: '20px 22px 40px',
          fontFamily: 'inherit',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Unit {unit.unitNumber}</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>{unit.floor || 'No floor'}</p>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
            <X size={20} />
          </button>
        </div>

        {err && <p className="scanny-error" style={{ marginBottom: 12, fontSize: 13 }}>{err}</p>}

        {/* Tenant block */}
        <section style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 14 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Tenant</p>
          {tenant ? (
            <div style={{ marginTop: 6 }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: 15 }}>{tenant.name}</p>
              <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{tenant.phone}</p>
              {tenant.email && <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{tenant.email}</p>}
              <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 12, color: 'var(--muted-foreground)' }}>
                {tenant.moveInDate && <span>Move-in {tenant.moveInDate.slice(0, 10)}</span>}
                {tenant.leaseEnd && <span>Lease ends {tenant.leaseEnd.slice(0, 10)}</span>}
              </div>
              <button type="button" disabled={busy} onClick={removeTenant} style={{ ...btnSecondaryStyle, marginTop: 10, color: 'var(--destructive)', borderColor: 'var(--destructive)', padding: '6px 12px' }}>
                Remove tenant
              </button>
            </div>
          ) : (
            <div style={{ marginTop: 6 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>Vacant</p>
              <button
                type="button"
                onClick={() => onRequestAddTenant(unit)}
                style={{ ...btnSecondaryStyle, marginTop: 8, padding: '6px 12px' }}
              >
                Add tenant
              </button>
            </div>
          )}
        </section>

        {/* Unit QR — always shown so managers can print/share door stickers */}
        {unit.qrCodeUrl && (
          <section style={{ borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 14 }}>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Unit QR
            </p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
              Give this to the tenant — they scan it to view activity and pay rent.
            </p>
            <QRCodePanel
              url={unit.qrCodeUrl}
              label={`Unit ${unit.unitNumber}`}
              sublabel={tenant?.name ?? 'Door sticker'}
              defaultExpanded
              size={160}
            />
          </section>
        )}

        {/* Charge block */}
        <section>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Current charge</p>
          {currentCharge ? (
            <div style={{ marginTop: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <StatusBadge status={currentCharge.status} />
                <span style={{ fontSize: 13 }}>{money(currentCharge.amount, currency)}</span>
              </div>
              {currentCharge.outstandingAmount > 0 && currentCharge.status !== 'PAID' && (
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--destructive)' }}>
                  Outstanding {money(currentCharge.outstandingAmount, currency)}
                </p>
              )}
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
                Due {currentCharge.dueDate.slice(0, 10)} · {periodDisplay(currentCharge.periodLabel)}
              </p>
              {currentCharge.status !== 'PAID' && currentCharge.outstandingAmount > 0 && (
                <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
                  Status updates automatically when payment clears.
                </p>
              )}
            </div>
          ) : (
            <div style={{ marginTop: 6 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
                {tenant ? 'Charge will appear automatically for this cycle.' : 'No charge this period.'}
              </p>
            </div>
          )}
        </section>

        {tenant && (
          <button
            type="button"
            onClick={() => setShowAdhoc(true)}
            style={{ ...btnSecondaryStyle, marginTop: 14, padding: '6px 12px' }}
          >
            + Add utility / other charge
          </button>
        )}
        {chargeFlash && <p className="scanny-hint scanny-hint-ok" style={{ margin: '10px 0 0' }}>{chargeFlash}</p>}

        <p style={{ margin: '20px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Monthly rent {money(unit.monthlyAmount, currency)}
        </p>
      </div>
      {showAdhoc && tenant && (
        <AdhocChargeModal
          propertyId={propertyId}
          unitId={unit.id}
          unitNumber={unit.unitNumber}
          tenantId={tenant.id}
          tenantName={tenant.name}
          currency={currency}
          onClose={() => setShowAdhoc(false)}
          onCreated={() => { setChargeFlash('Charge created.'); onChanged() }}
        />
      )}
    </>
  )
}
