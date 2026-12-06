import { useCallback, useEffect, useState } from 'react'
import { rentDashboardApi } from '../api'
import type { DepositLedgerResponse, RentUnit, UnitDashboardRow } from '../types'
import { money, periodDisplay } from './format'
import { btnPrimaryStyle, btnSecondaryStyle } from './styles'
import { ModalShell } from './opsShared'
import { QRCodePanel } from './QRCodePanel'
import { StatusBadge } from './StatusBadge'

function depositStatusLabel(status: string) {
  if (status === 'HELD') return 'Held'
  if (status === 'PARTIAL') return 'Partially settled'
  if (status === 'REFUNDED') return 'Refunded'
  return 'None recorded'
}

function depositStatusColor(status: string) {
  if (status === 'HELD') return '#059669'
  if (status === 'PARTIAL') return '#d97706'
  if (status === 'REFUNDED') return '#64748b'
  return 'var(--muted-foreground)'
}

function entryTypeLabel(type: string) {
  if (type === 'RECEIVED') return 'Received'
  if (type === 'REFUND') return 'Refunded'
  if (type === 'DEDUCTION') return 'Deducted'
  return type
}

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
  const [flash, setFlash] = useState<string | null>(null)
  const [ledger, setLedger] = useState<DepositLedgerResponse | null>(null)
  const [ledgerLoading, setLedgerLoading] = useState(false)

  const loadLedger = useCallback(async () => {
    setLedgerLoading(true)
    try {
      const res = await rentDashboardApi.getDepositLedger(propertyId, unit.id)
      setLedger(res)
    } catch {
      setLedger(null)
    } finally {
      setLedgerLoading(false)
    }
  }, [propertyId, unit.id])

  useEffect(() => {
    void loadLedger()
  }, [loadLedger])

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

  async function refundDeposit(full: boolean) {
    if (!ledger || ledger.depositHeld <= 0) return
    const amount = full
      ? ledger.depositHeld
      : Number(window.prompt(`Refund amount (held ${ledger.depositHeld.toLocaleString()} ${currency})`, String(ledger.depositHeld)))
    if (!Number.isFinite(amount) || amount <= 0) return
    if (amount > ledger.depositHeld) {
      setErr(`Amount exceeds deposit held (${ledger.depositHeld.toLocaleString()} ${currency})`)
      return
    }
    const note = full
      ? 'Full security deposit refunded'
      : (window.prompt('Refund note (optional)', 'Partial security deposit refund') ?? 'Partial security deposit refund')
    setBusy(true)
    setErr(null)
    try {
      const res = await rentDashboardApi.addDepositLedgerEntry(propertyId, unit.id, {
        entryType: 'REFUND',
        amount: Math.round(amount),
        note: note || undefined,
      })
      setLedger(res)
      setFlash(full ? 'Security deposit marked refunded.' : 'Partial refund recorded.')
      onChanged()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not record refund')
    } finally {
      setBusy(false)
    }
  }

  const status = ledger?.status ?? 'NONE'
  const statusColor = depositStatusColor(status)

  return (
    <ModalShell title={`Unit ${unit.unitNumber}`} subtitle={unit.floor || 'No floor'} onClose={onClose} width={760}>
      {err && <p className="scanny-error" style={{ marginBottom: 12, fontSize: 13 }}>{err}</p>}
      {flash && <p className="scanny-hint scanny-hint-ok" style={{ marginBottom: 12 }}>{flash}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, alignItems: 'start' }}>
        {/* Left column */}
        <div style={{ display: 'grid', gap: 16 }}>
          <section>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Unit</p>
            <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 14px', fontSize: 13 }}>
              <div>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>Monthly rent</p>
                <p style={{ margin: '2px 0 0', fontWeight: 700 }}>{money(unit.monthlyAmount, currency)}</p>
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>Floor</p>
                <p style={{ margin: '2px 0 0', fontWeight: 600 }}>{unit.floor || '—'}</p>
              </div>
              {(unit.bedrooms != null || unit.bathrooms != null) && (
                <>
                  <div>
                    <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>Bedrooms</p>
                    <p style={{ margin: '2px 0 0', fontWeight: 600 }}>{unit.bedrooms ?? '—'}</p>
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>Bathrooms</p>
                    <p style={{ margin: '2px 0 0', fontWeight: 600 }}>{unit.bathrooms ?? '—'}</p>
                  </div>
                </>
              )}
            </div>
            {unit.amenities && (
              <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.45 }}>
                {unit.amenities.replace(/\[SECURITY_DEPOSIT_REQUIRED\]/g, '').replace(/,\s*,/g, ',').replace(/^,\s*|,\s*$/g, '').trim() || '—'}
              </p>
            )}
          </section>

          <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Tenant</p>
            {tenant ? (
              <div style={{ marginTop: 6 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 15 }}>{tenant.name}</p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{tenant.phone}</p>
                {tenant.email && <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{tenant.email}</p>}
                <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 12, color: 'var(--muted-foreground)', flexWrap: 'wrap' }}>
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

          <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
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
              </div>
            ) : (
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
                {tenant ? 'Charge will appear automatically for this cycle.' : 'No charge this period.'}
              </p>
            )}
            <p style={{ margin: '10px 0 0', fontSize: 11, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
              Utility bills are set in property Config — they apply to all occupied units.
            </p>
          </section>
        </div>

        {/* Right column */}
        <div style={{ display: 'grid', gap: 16 }}>
          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Security deposit
              </p>
              <span style={{
                fontSize: 11,
                fontWeight: 700,
                color: statusColor,
                background: `${statusColor}18`,
                border: `1px solid ${statusColor}33`,
                borderRadius: 5,
                padding: '2px 7px',
              }}>
                {ledgerLoading ? '…' : depositStatusLabel(status)}
              </span>
            </div>
            <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 12px', fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Held</span>
                <span style={{ fontWeight: 700 }}>{money(ledger?.depositHeld ?? 0, currency)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Received</span>
                <span style={{ fontWeight: 700 }}>{money(ledger?.depositReceived ?? 0, currency)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Refunded</span>
                <span style={{ fontWeight: 700 }}>{money(ledger?.depositRefunded ?? 0, currency)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Deducted</span>
                <span style={{ fontWeight: 700 }}>{money(ledger?.depositDeducted ?? 0, currency)}</span>
              </div>
            </div>
            {(ledger?.entries?.length ?? 0) > 0 && (
              <div style={{ marginTop: 10, maxHeight: 168, overflowY: 'auto', borderTop: '1px solid var(--border)', paddingTop: 8, display: 'grid', gap: 8 }}>
                {ledger!.entries.map((e) => (
                  <div key={e.id} style={{ display: 'grid', gap: 2, fontSize: 11 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: 'var(--muted-foreground)', fontWeight: 600 }}>
                        {entryTypeLabel(e.entryType)}
                        {e.createdAt
                          ? ` · ${new Date(e.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`
                          : ''}
                      </span>
                      <span style={{ fontWeight: 700 }}>{money(e.amount, currency)}</span>
                    </div>
                    {e.note?.trim() && (
                      <p style={{ margin: 0, color: 'var(--muted-foreground)', lineHeight: 1.35 }}>
                        {e.note.trim()}
                      </p>
                    )}
                    {e.createdBy && (
                      <p style={{ margin: 0, color: 'var(--muted-foreground)', opacity: 0.75, fontSize: 10 }}>
                        by {e.createdBy}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
            {(ledger?.depositHeld ?? 0) > 0 && (
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <button type="button" disabled={busy} onClick={() => void refundDeposit(true)} style={{ ...btnPrimaryStyle, padding: '6px 12px', fontSize: 12 }}>
                  Mark refunded
                </button>
                <button type="button" disabled={busy} onClick={() => void refundDeposit(false)} style={{ ...btnSecondaryStyle, padding: '6px 12px', fontSize: 12 }}>
                  Partial refund
                </button>
              </div>
            )}
            {status === 'REFUNDED' && (
              <p style={{ margin: '8px 0 0', fontSize: 11, color: 'var(--muted-foreground)' }}>
                Tenant pay page shows this refund with date and note.
              </p>
            )}
            {status === 'NONE' && !ledgerLoading && (
              <p style={{ margin: '8px 0 0', fontSize: 11, color: 'var(--muted-foreground)' }}>
                Posted automatically when a tenant is assigned with deposit paid.
              </p>
            )}
          </section>

          {unit.qrCodeUrl && (
            <section style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Unit QR
              </p>
              <p style={{ margin: '6px 0 10px', fontSize: 12, color: 'var(--muted-foreground)' }}>
                Tenant scans to view activity and pay rent.
              </p>
              <QRCodePanel
                url={unit.qrCodeUrl}
                label={`Unit ${unit.unitNumber}`}
                sublabel={tenant?.name ?? 'Door sticker'}
                defaultExpanded
                size={140}
              />
            </section>
          )}
        </div>
      </div>
    </ModalShell>
  )
}
