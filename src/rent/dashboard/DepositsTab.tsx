import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Landmark } from 'lucide-react'
import { rentDashboardApi } from '../api'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import type { DepositEntryType, DepositLedgerResponse, PropertyDashboard } from '../types'
import { money } from './format'
import { btnPrimaryStyle, fieldInputStyle, fieldLabelStyle } from './styles'
import {
  CenteredDanceLoader,
  EmptyState,
  errMsg,
  fmtDate,
  PageHeader,
  Pill,
  PropertySelect,
  SelectField,
  TH_CLASS,
} from './opsShared'

const TYPES: { key: DepositEntryType; label: string; color: string; sign: 1 | -1 }[] = [
  { key: 'RECEIVED', label: 'Received', color: '#059669', sign: 1 },
  { key: 'DEDUCTION', label: 'Deduction', color: '#d97706', sign: -1 },
  { key: 'REFUND', label: 'Refund', color: '#2563eb', sign: -1 },
]
const typeMeta = (t: string) => TYPES.find((x) => x.key === t)

export function DepositsTab({ dashboards }: { dashboards: PropertyDashboard[] }) {
  const properties = useMemo(
    () => dashboards.map((d) => ({ id: d.property.id, name: d.property.name })),
    [dashboards],
  )
  const [propertyId, setPropertyId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [ledger, setLedger] = useState<DepositLedgerResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [entryType, setEntryType] = useState<DepositEntryType>('RECEIVED')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const activePropertyId = propertyId || properties[0]?.id || ''
  const dashboard = dashboards.find((d) => d.property.id === activePropertyId)
  const units = useMemo(() => dashboard?.units.map((r) => r.unit) ?? [], [dashboard])
  const activeUnitId = units.some((u) => u.id === unitId) ? unitId : (units[0]?.id ?? '')
  const unit = units.find((u) => u.id === activeUnitId)
  const currency = dashboard?.property.currency ?? 'UGX'

  const load = useCallback(async () => {
    if (!activePropertyId || !activeUnitId) {
      setLedger(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setLedger(await rentDashboardApi.listDepositLedger(activePropertyId, activeUnitId))
    } catch (e) {
      setLedger(null)
      setError(errMsg(e, 'Could not load deposit ledger'))
    } finally {
      setLoading(false)
    }
  }, [activePropertyId, activeUnitId])

  useEffect(() => { void load() }, [load])

  // Running balance is computed oldest → newest, displayed newest first.
  const rows = useMemo(() => {
    const asc = [...(ledger?.entries ?? [])].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )
    const out: ((typeof asc)[number] & { balance: number })[] = []
    for (const e of asc) {
      const prev = out.length > 0 ? out[out.length - 1].balance : 0
      out.push({ ...e, balance: prev + (typeMeta(e.entryType)?.sign ?? 1) * e.amount })
    }
    return out.reverse()
  }, [ledger])

  async function addEntry(e: FormEvent) {
    e.preventDefault()
    const amt = Math.round(Number(amount))
    if (!amt || amt < 1) { setFormError('Enter an amount of at least 1'); return }
    if (!activePropertyId || !activeUnitId) return
    setSaving(true)
    setFormError(null)
    try {
      const updated = await rentDashboardApi.addDepositLedgerEntry(activePropertyId, activeUnitId, {
        entryType,
        amount: amt,
        note: note.trim() || undefined,
      })
      setLedger(updated)
      setAmount('')
      setNote('')
    } catch (err) {
      setFormError(errMsg(err, 'Could not add entry'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader title="Deposits" subtitle="Security deposit ledger per unit" />

      {properties.length === 0 ? (
        <EmptyState icon={<Landmark size={32} />} title="No properties yet" hint="Add a property and units to track deposits." />
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
            <label style={{ display: 'grid', gap: 6 }}>
              <span style={fieldLabelStyle}>Property</span>
              <PropertySelect properties={properties} value={activePropertyId} onChange={(v) => { setPropertyId(v); setUnitId('') }} />
            </label>
            <label style={{ display: 'grid', gap: 6 }}>
              <span style={fieldLabelStyle}>Unit</span>
              <SelectField value={activeUnitId} onChange={setUnitId} disabled={units.length === 0} ariaLabel="Unit">
                {units.length === 0 && <option value="">No units</option>}
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.unitNumber}{u.activeTenant ? ` · ${u.activeTenant.name}` : ' · vacant'}
                  </option>
                ))}
              </SelectField>
            </label>
          </div>

          {error && <p className="scanny-error" style={{ marginBottom: 12 }}>{error}</p>}

          {units.length === 0 ? (
            <EmptyState icon={<Landmark size={32} />} title="No units in this property" />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14, alignItems: 'start' }}>
              <div style={{ gridColumn: 'span 2', minWidth: 0 }} className="deposits-ledger-col">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 12 }}>
                  {[
                    { label: 'Held now', value: money(ledger?.depositHeld ?? 0, currency), color: '#2563eb' },
                    { label: 'Expected deposit', value: money(unit?.depositAmount ?? 0, currency), color: 'var(--foreground)' },
                    { label: 'Entries', value: String(ledger?.entries.length ?? 0), color: 'var(--foreground)' },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-border bg-card" style={{ padding: '10px 14px' }}>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</p>
                      <p style={{ margin: '3px 0 0', fontSize: 18, fontWeight: 800, color: s.color }}>{s.value}</p>
                    </div>
                  ))}
                </div>

                {loading && !ledger ? (
                  <CenteredDanceLoader label="Loading ledger…" size={100} />
                ) : (
                  <div className="overflow-hidden rounded-xl border border-border bg-card" style={{ opacity: loading ? 0.6 : 1 }}>
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-b border-border">
                          <TableHead className={`pl-5 ${TH_CLASS}`}>Date</TableHead>
                          <TableHead className={TH_CLASS}>Type</TableHead>
                          <TableHead className={TH_CLASS}>Amount</TableHead>
                          <TableHead className={TH_CLASS}>Balance</TableHead>
                          <TableHead className={TH_CLASS}>Note</TableHead>
                          <TableHead className={`pr-5 ${TH_CLASS}`}>By</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.length === 0 ? (
                          <TableRow className="hover:bg-transparent">
                            <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">No ledger entries for this unit yet.</TableCell>
                          </TableRow>
                        ) : rows.map((r) => {
                          const m = typeMeta(r.entryType)
                          return (
                            <TableRow key={r.id} className="border-b border-border hover:bg-muted/40">
                              <TableCell className="pl-5 py-2.5 text-sm text-foreground">{fmtDate(r.createdAt)}</TableCell>
                              <TableCell><Pill color={m?.color ?? '#6b7280'}>{m?.label ?? r.entryType}</Pill></TableCell>
                              <TableCell className="text-sm font-mono font-medium" style={{ color: m?.color }}>
                                {m?.sign === -1 ? '−' : '+'}{money(r.amount, currency)}
                              </TableCell>
                              <TableCell className="text-sm font-mono text-foreground">{money(r.balance, currency)}</TableCell>
                              <TableCell className="text-xs text-muted-foreground" style={{ maxWidth: 200 }}>
                                <span title={r.note ?? ''} style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.note || '—'}</span>
                              </TableCell>
                              <TableCell className="pr-5 text-xs text-muted-foreground">{r.createdBy || '—'}</TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>

              <form onSubmit={(e) => void addEntry(e)} className="rounded-xl border border-border bg-card" style={{ padding: '16px 18px', display: 'grid', gap: 12 }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>Add entry · Unit {unit?.unitNumber}</p>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span style={fieldLabelStyle}>Type</span>
                  <SelectField value={entryType} onChange={(v) => setEntryType(v as DepositEntryType)} disabled={saving} ariaLabel="Entry type">
                    {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </SelectField>
                </label>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span style={fieldLabelStyle}>Amount ({currency})</span>
                  <input className="scanny-input" type="number" min={1} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} style={fieldInputStyle} disabled={saving} />
                </label>
                <label style={{ display: 'grid', gap: 6 }}>
                  <span style={fieldLabelStyle}>Note</span>
                  <textarea className="scanny-input" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} style={{ ...fieldInputStyle, resize: 'vertical' }} placeholder={entryType === 'DEDUCTION' ? 'e.g. Repainting' : 'Optional'} disabled={saving} />
                </label>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>
                  Deductions and refunds can't exceed the amount currently held.
                  {!unit?.activeTenant && ' This unit has no active lease, so the entry won\'t be linked to one.'}
                </p>
                {formError && <p className="scanny-error" style={{ margin: 0 }}>{formError}</p>}
                <button type="submit" disabled={saving} style={{ ...btnPrimaryStyle, justifyContent: 'center' }}>
                  {saving ? 'Saving…' : 'Add entry'}
                </button>
              </form>
            </div>
          )}
        </>
      )}
      <style>{`@media (max-width: 760px) { .deposits-ledger-col { grid-column: auto !important; } }`}</style>
    </div>
  )
}
