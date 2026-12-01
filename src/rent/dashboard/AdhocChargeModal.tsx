import { type FormEvent, useState } from 'react'
import { rentDashboardApi } from '../api'
import { btnPrimaryStyle, btnSecondaryStyle, fieldInputStyle, fieldLabelStyle } from './styles'
import { errMsg, ModalShell, SelectField } from './opsShared'

/** Simple modal to bill a tenant a utility / other / deposit charge outside the rent cycle. */
export function AdhocChargeModal({
  propertyId,
  unitId,
  unitNumber,
  tenantId,
  tenantName,
  currency,
  onClose,
  onCreated,
}: {
  propertyId: string
  unitId: string
  unitNumber: string
  tenantId: string
  tenantName: string
  currency: string
  onClose: () => void
  onCreated: () => void
}) {
  const [chargeType, setChargeType] = useState('UTILITY')
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const amt = Math.round(Number(amount))
    if (!amt || amt < 1) { setError('Enter an amount of at least 1'); return }
    setSaving(true)
    setError(null)
    try {
      await rentDashboardApi.createAdhocCharge(propertyId, {
        tenantId,
        unitId,
        amount: amt,
        chargeType,
        label: label.trim() || undefined,
        dueDate: dueDate || undefined,
      })
      onCreated()
      onClose()
    } catch (err) {
      setError(errMsg(err, 'Could not create charge'))
      setSaving(false)
    }
  }

  return (
    <ModalShell title="Add charge" subtitle={`${tenantName} · Unit ${unitNumber}`} onClose={() => !saving && onClose()} width={380}>
      <form onSubmit={(e) => void submit(e)} style={{ display: 'grid', gap: 12 }}>
        <label style={{ display: 'grid', gap: 6 }}>
          <span style={fieldLabelStyle}>Type</span>
          <SelectField value={chargeType} onChange={setChargeType} disabled={saving} ariaLabel="Charge type">
            <option value="UTILITY">Utility (water, power, garbage…)</option>
            <option value="OTHER">Other</option>
            <option value="DEPOSIT">Deposit</option>
          </SelectField>
        </label>
        <label style={{ display: 'grid', gap: 6 }}>
          <span style={fieldLabelStyle}>Label</span>
          <input className="scanny-input" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={255} placeholder="e.g. Water — November" style={fieldInputStyle} disabled={saving} />
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <label style={{ display: 'grid', gap: 6 }}>
            <span style={fieldLabelStyle}>Amount ({currency})</span>
            <input className="scanny-input" type="number" min={1} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} style={fieldInputStyle} disabled={saving} autoFocus />
          </label>
          <label style={{ display: 'grid', gap: 6 }}>
            <span style={fieldLabelStyle}>Due date</span>
            <input className="scanny-input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={fieldInputStyle} disabled={saving} />
          </label>
        </div>
        {error && <p className="scanny-error" style={{ margin: 0 }}>{error}</p>}
        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" disabled={saving} onClick={onClose} style={{ ...btnSecondaryStyle, flex: 1, justifyContent: 'center' }}>Cancel</button>
          <button type="submit" disabled={saving} style={{ ...btnPrimaryStyle, flex: 1, justifyContent: 'center' }}>{saving ? 'Saving…' : 'Create charge'}</button>
        </div>
      </form>
    </ModalShell>
  )
}
