import { type CSSProperties, type FormEvent, useState } from 'react'
import { X } from 'lucide-react'
import { rentDashboardApi } from './api'
import { DatePicker } from '../components/ui/date-picker'
import type { RentUnit } from './types'

function money(amount: number, currency: string) {
  return `${amount.toLocaleString()} ${currency}`
}

const fieldLabelStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: 'var(--muted-foreground)',
  marginBottom: 4,
}

const fieldInputStyle: CSSProperties = {
  width: '100%',
  padding: '9px 12px',
  borderRadius: 8,
  border: '1.5px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
  fontFamily: 'inherit',
}

const btnPrimaryStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  padding: '10px 16px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 700,
  border: 'none',
  background: 'var(--primary)',
  color: 'var(--primary-foreground)',
  cursor: 'pointer',
  fontFamily: 'inherit',
}

const btnSecondaryStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  padding: '10px 16px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 700,
  border: '1.5px solid var(--border)',
  background: 'var(--card)',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontFamily: 'inherit',
}

function dueDaySuffix(day: number) {
  if (day === 1 || day === 21) return 'st'
  if (day === 2 || day === 22) return 'nd'
  if (day === 3 || day === 23) return 'rd'
  return 'th'
}

export default function AddTenantModal({
  propertyId,
  unit,
  currency,
  onClose,
  onAdded,
}: {
  propertyId: string
  unit: RentUnit
  currency: string
  onClose: () => void
  onAdded: () => void | Promise<void>
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [monthsPaid, setMonthsPaid] = useState('1')
  const [depositPaid, setDepositPaid] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dueDay = Math.min(28, Math.max(1, Number(startDate.slice(8, 10)) || 1))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim() || !phone.trim()) {
      setError('Name and phone are required')
      return
    }
    if (!startDate) {
      setError('Start date is required')
      return
    }
    const prepaid = Math.max(0, Math.min(36, Number(monthsPaid) || 0))
    setBusy(true)
    try {
      await rentDashboardApi.addTenant(propertyId, unit.id, {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        activationDate: startDate,
        prepaidMonths: prepaid,
        securityDepositReceived: depositPaid,
      })
      await onAdded()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add tenant')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2100,
        background: 'rgba(0,0,0,0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          background: 'var(--card)',
          borderRadius: 16,
          padding: 24,
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
          maxHeight: '90vh',
          overflowY: 'auto',
          fontFamily: 'inherit',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Add tenant — Unit {unit.unitNumber}
          </h2>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {error && <p className="scanny-error" style={{ marginBottom: 12 }}>{error}</p>}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }} noValidate>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Name *</span>
            <input
              className="scanny-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={fieldInputStyle}
              disabled={busy}
              autoFocus
            />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Phone *</span>
            <input
              className="scanny-input"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              style={fieldInputStyle}
              disabled={busy}
            />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Email</span>
            <input
              className="scanny-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={fieldInputStyle}
              disabled={busy}
            />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Start date *</span>
            <DatePicker
              value={startDate}
              onChange={setStartDate}
              disabled={busy}
              placeholder="Select start date"
            />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Months already paid *</span>
            <input
              className="scanny-input"
              type="number"
              min={0}
              max={36}
              value={monthsPaid}
              onChange={(e) => setMonthsPaid(e.target.value)}
              style={fieldInputStyle}
              disabled={busy}
            />
          </label>
          {startDate && (
            <p style={{ margin: 0, fontSize: 12, color: 'var(--muted-foreground)' }}>
              Due day auto-set to the {dueDay}{dueDaySuffix(dueDay)} each month
              · first {Math.max(0, Number(monthsPaid) || 0)} month(s) marked paid
              · lease term matches months paid
            </p>
          )}
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={depositPaid}
              onChange={(e) => setDepositPaid(e.target.checked)}
              disabled={busy}
            />
            <span>
              Security deposit received
              {unit.depositAmount > 0 ? ` (${money(unit.depositAmount, currency)})` : ''}
            </span>
          </label>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <button type="submit" disabled={busy} style={{ ...btnPrimaryStyle, flex: 1 }}>
              {busy ? 'Assigning…' : 'Assign tenant'}
            </button>
            <button type="button" disabled={busy} onClick={onClose} style={btnSecondaryStyle}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
