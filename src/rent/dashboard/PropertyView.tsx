import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Megaphone, Plus, X } from 'lucide-react'
import { rentDashboardApi } from '../api'
import { DanceLoader } from '../../components/DanceLoader'
import { DatePicker } from '../../components/ui/date-picker'
import { Table, TableHeader, TableBody, TableRow, TableHead } from '@/components/ui/table'
import type { PropertyDashboard, RentUnit, TenantSummary } from '../types'
import AddTenantModal from '../AddTenantModal'
import { BroadcastPanel } from '../BroadcastPanel'
import { currentPeriod, money } from './format'
import {
  btnPrimaryStyle,
  btnSecondaryStyle,
  fieldInputStyle,
  fieldLabelStyle,
  fieldSelectStyle,
  fieldSelectWrapStyle,
  selectChevronStyle,
} from './styles'
import { QRCodePanel } from './QRCodePanel'
import { UnitRow } from './UnitRow'

export function PropertyView({ propertyId, role, onBack, onDataChanged }: { propertyId: string; role: string; onBack: () => void; onDataChanged?: () => void }) {
  const canManage = role === 'MANAGER' || role === 'OWNER_MANAGER'

  const [dashboard, setDashboard] = useState<PropertyDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState<string>(currentPeriod())
  const [activeTab, setActiveTab] = useState<'units' | 'broadcasts' | 'config' | 'access'>('units')

  // Add unit inline form
  const [showAddUnit, setShowAddUnit] = useState(false)
  const [addUnitNum, setAddUnitNum] = useState('')
  const [addUnitFloor, setAddUnitFloor] = useState('')
  const [addUnitAmount, setAddUnitAmount] = useState('')
  const [addUnitBedrooms, setAddUnitBedrooms] = useState('')
  const [addUnitBathrooms, setAddUnitBathrooms] = useState('')
  const [addUnitAmenities, setAddUnitAmenities] = useState('')
  const [addUnitSecurityDeposit, setAddUnitSecurityDeposit] = useState(false)
  const [addingUnit, setAddingUnit] = useState(false)
  const [addUnitError, setAddUnitError] = useState<string | null>(null)

  // Edit unit modal
  const [editUnit, setEditUnit] = useState<RentUnit | null>(null)
  const [editUnitNum, setEditUnitNum] = useState('')
  const [editUnitFloor, setEditUnitFloor] = useState('')
  const [editUnitAmount, setEditUnitAmount] = useState('')
  const [editUnitBedrooms, setEditUnitBedrooms] = useState('')
  const [editUnitBathrooms, setEditUnitBathrooms] = useState('')
  const [editUnitAmenities, setEditUnitAmenities] = useState('')
  const [savingUnit, setSavingUnit] = useState(false)
  const [editUnitError, setEditUnitError] = useState<string | null>(null)

  // Tenant management modal (view / edit occupied units)
  const [manageTenantUnit, setManageTenantUnit] = useState<RentUnit | null>(null)
  const [tenantPanel, setTenantPanel] = useState<'view' | 'edit'>('view')
  const [addTenantUnit, setAddTenantUnit] = useState<RentUnit | null>(null)
  const [editTenantPhone, setEditTenantPhone] = useState('')
  const [editTenantEmail, setEditTenantEmail] = useState('')
  const [editTenantLeaseEnd, setEditTenantLeaseEnd] = useState('')
  const [tenantOpBusy, setTenantOpBusy] = useState(false)
  const [tenantOpError, setTenantOpError] = useState<string | null>(null)

  // Unit QR modal
  const [activeQrUnit, setActiveQrUnit] = useState<RentUnit | null>(null)

  // Property settings form
  const [propName, setPropName] = useState('')
  const [propAddress, setPropAddress] = useState('')
  const [propCity, setPropCity] = useState('')
  const [propOwnerName, setPropOwnerName] = useState('')
  const [propOwnerMomo, setPropOwnerMomo] = useState('')
  const [propTimezone, setPropTimezone] = useState('Africa/Kampala')
  const [propPartial, setPropPartial] = useState(true)
  const [propMinPayment, setPropMinPayment] = useState('0')
  const [savingProp, setSavingProp] = useState(false)

  // Access form
  const [grantEmail, setGrantEmail] = useState('')
  const [grantRole, setGrantRole] = useState('MANAGER')
  const [grantingAccess, setGrantingAccess] = useState(false)
  const [grantError, setGrantError] = useState<string | null>(null)
  const [grantOk, setGrantOk] = useState(false)

  // Fee config form
  const [feeLateFeeType, setFeeLateFeeType] = useState('NONE')
  const [feeLateFeeAmount, setFeeLateFeeAmount] = useState('0')
  const [feePlatformOverride, setFeePlatformOverride] = useState('0')
  const [feeGracePeriod, setFeeGracePeriod] = useState('0')
  const [feeOverdueDays, setFeeOverdueDays] = useState('0')
  const [savingFees, setSavingFees] = useState(false)
  const [feeSaveError, setFeeSaveError] = useState<string | null>(null)
  const [feeSaveOk, setFeeSaveOk] = useState(false)

  const seededRef = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const d = await rentDashboardApi.getPropertyDashboard(propertyId, period)
      setDashboard(d)
      if (!seededRef.current) {
        setPropName(d.property.name)
        setPropAddress(d.property.address)
        setPropCity(d.property.city)
        setPropOwnerName(d.property.ownerName)
        setPropOwnerMomo(d.property.ownerMomo)
        setPropTimezone(d.property.timezone)
        setPropPartial(d.property.partialPaymentAllowed)
        setPropMinPayment(String(d.property.minPaymentAmount))
        // Seed fee fields
        setFeeLateFeeType(d.property.lateFeeType || 'NONE')
        setFeeLateFeeAmount(
          d.property.lateFeeType === 'PERCENT'
            ? String(d.property.lateFeeAmount / 100)
            : String(d.property.lateFeeAmount)
        )
        setFeePlatformOverride(String(d.property.platformFeeOverride))
        setFeeGracePeriod(String(d.property.gracePeriodDays ?? 0))
        setFeeOverdueDays(String(d.property.overdueAfterDays ?? 0))
        seededRef.current = true
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load property')
    } finally {
      setLoading(false)
    }
  }, [propertyId, period])

  useEffect(() => {
    void load()
  }, [load])

  const currency = dashboard?.property.currency ?? 'UGX'

  async function handleAddUnit(e: FormEvent) {
    e.preventDefault()
    setAddUnitError(null)
    if (!addUnitNum.trim()) {
      setAddUnitError('Unit number is required')
      return
    }
    const monthly = Number(addUnitAmount)
    if (!addUnitAmount || Number.isNaN(monthly)) {
      setAddUnitError('Monthly rent is required')
      return
    }
    setAddingUnit(true)
    try {
      // Add security deposit marker to amenities if checked
      let amenitiesStr = addUnitAmenities.trim()
      if (addUnitSecurityDeposit && !amenitiesStr.includes('[SECURITY_DEPOSIT_REQUIRED]')) {
        amenitiesStr = amenitiesStr ? `${amenitiesStr}, [SECURITY_DEPOSIT_REQUIRED]` : '[SECURITY_DEPOSIT_REQUIRED]'
      }
      
      const created = await rentDashboardApi.addUnit(propertyId, {
        unitNumber: addUnitNum.trim(),
        floor: addUnitFloor.trim() || undefined,
        monthlyAmount: monthly,
        bedrooms: addUnitBedrooms ? Number(addUnitBedrooms) : undefined,
        bathrooms: addUnitBathrooms ? Number(addUnitBathrooms) : undefined,
        amenities: amenitiesStr || undefined,
      })
      setAddUnitNum('')
      setAddUnitFloor('')
      setAddUnitAmount('')
      setAddUnitBedrooms('')
      setAddUnitBathrooms('')
      setAddUnitAmenities('')
      setAddUnitSecurityDeposit(false)
      setShowAddUnit(false)
      await load()
      // Notify parent to refresh overview
      if (onDataChanged) onDataChanged()
      // Immediately show the unit QR that was generated on create
      if (created?.qrCodeUrl) setActiveQrUnit(created)
    } catch (err) {
      setAddUnitError(err instanceof Error ? err.message : 'Could not add unit')
    } finally {
      setAddingUnit(false)
    }
  }

  function openEditUnit(unit: RentUnit) {
    setEditUnit(unit)
    setEditUnitNum(unit.unitNumber)
    setEditUnitFloor(unit.floor)
    setEditUnitAmount(String(unit.monthlyAmount))
    setEditUnitBedrooms(unit.bedrooms != null ? String(unit.bedrooms) : '')
    setEditUnitBathrooms(unit.bathrooms != null ? String(unit.bathrooms) : '')
    setEditUnitAmenities(unit.amenities || '')
    setEditUnitError(null)
  }

  async function handleSaveUnit(e: FormEvent) {
    e.preventDefault()
    if (!editUnit) return
    setEditUnitError(null)
    const monthly = Number(editUnitAmount)
    if (Number.isNaN(monthly)) {
      setEditUnitError('Monthly rent must be a number')
      return
    }
    setSavingUnit(true)
    try {
      await rentDashboardApi.updateUnit(propertyId, editUnit.id, {
        unitNumber: editUnitNum.trim(),
        floor: editUnitFloor.trim() || undefined,
        monthlyAmount: monthly,
        bedrooms: editUnitBedrooms ? Number(editUnitBedrooms) : undefined,
        bathrooms: editUnitBathrooms ? Number(editUnitBathrooms) : undefined,
        amenities: editUnitAmenities.trim() || undefined,
      })
      setEditUnit(null)
      await load()
      // Notify parent to refresh overview
      if (onDataChanged) onDataChanged()
    } catch (err) {
      setEditUnitError(err instanceof Error ? err.message : 'Could not save unit')
    } finally {
      setSavingUnit(false)
    }
  }

  function openManageTenant(unit: RentUnit) {
    if (!unit.activeTenant) {
      setAddTenantUnit(unit)
      return
    }
    setManageTenantUnit(unit)
    setTenantPanel('view')
    setTenantOpError(null)
  }

  function openEditTenant(tenant: TenantSummary) {
    setEditTenantPhone(tenant.phone)
    setEditTenantEmail(tenant.email)
    setEditTenantLeaseEnd(tenant.leaseEnd ? tenant.leaseEnd.slice(0, 10) : '')
    setTenantPanel('edit')
    setTenantOpError(null)
  }

  async function handleUpdateTenant(e: FormEvent) {
    e.preventDefault()
    if (!manageTenantUnit?.activeTenant) return
    setTenantOpError(null)
    setTenantOpBusy(true)
    try {
      await rentDashboardApi.updateTenant(propertyId, manageTenantUnit.id, manageTenantUnit.activeTenant.id, {
        phone: editTenantPhone.trim() || undefined,
        email: editTenantEmail.trim() || undefined,
        leaseEnd: editTenantLeaseEnd || '',
      })
      setTenantPanel('view')
      await load()
      if (onDataChanged) onDataChanged()
    } catch (err) {
      setTenantOpError(err instanceof Error ? err.message : 'Could not update tenant')
    } finally {
      setTenantOpBusy(false)
    }
  }

  async function handleDeactivateTenant(unitId: string, tenantId: string) {
    if (!window.confirm('Deactivate this tenant? They will no longer be able to pay via their link.')) return
    setTenantOpBusy(true)
    try {
      await rentDashboardApi.deactivateTenant(propertyId, unitId, tenantId)
      setManageTenantUnit(null)
      await load()
      if (onDataChanged) onDataChanged()
    } catch (err) {
      setTenantOpError(err instanceof Error ? err.message : 'Could not deactivate tenant')
    } finally {
      setTenantOpBusy(false)
    }
  }

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault()
    // Save property details + fees in one call
    setFeeSaveError(null)
    setFeeSaveOk(false)
    setSavingFees(true)
    setSavingProp(true)
    try {
      const storedAmount = feeLateFeeType === 'PERCENT'
        ? Math.round(Number(feeLateFeeAmount) * 100)
        : Math.round(Number(feeLateFeeAmount))
      await rentDashboardApi.updateProperty(propertyId, {
        // Property details
        name:                propName.trim(),
        address:             propAddress.trim(),
        city:                propCity.trim(),
        ownerName:           propOwnerName.trim(),
        ownerMomo:           propOwnerMomo.trim(),
        timezone:            propTimezone.trim(),
        partialPaymentAllowed: propPartial,
        minPaymentAmount:    Number(propMinPayment) || 0,
        // Fees
        lateFeeType:         feeLateFeeType,
        lateFeeAmount:       storedAmount,
        platformFeeOverride: Math.round(Number(feePlatformOverride)) || 0,
        gracePeriodDays:     Number(feeGracePeriod) || 0,
        overdueAfterDays:    Number(feeOverdueDays) || 0,
      })
      setFeeSaveOk(true)
      await load()
    } catch (err) {
      setFeeSaveError(err instanceof Error ? err.message : 'Could not save configuration')
    } finally {
      setSavingFees(false)
      setSavingProp(false)
    }
  }


  async function handleGrantAccess(e: FormEvent) {
    e.preventDefault()
    setGrantError(null)
    setGrantOk(false)
    if (!grantEmail.trim()) {
      setGrantError('Email is required')
      return
    }
    setGrantingAccess(true)
    try {
      await rentDashboardApi.grantAccess(propertyId, grantEmail.trim(), grantRole)
      setGrantEmail('')
      setGrantOk(true)
      await load()
    } catch (err) {
      setGrantError(err instanceof Error ? err.message : 'Could not grant access')
    } finally {
      setGrantingAccess(false)
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading && !dashboard) {
    return (
      <div className="scanny-page" style={{ padding: '16px 12px 60px' }}>
        <button type="button" onClick={onBack} className="scanny-back">
          ← Portfolio
        </button>
        <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
          <DanceLoader label="Opening property…" size={100} />
        </div>
      </div>
    )
  }

  if (error && !dashboard) {
    return (
      <div className="scanny-page" style={{ padding: '16px 12px 60px' }}>
        <button type="button" onClick={onBack} className="scanny-back">
          ← Portfolio
        </button>
        <p className="scanny-error" style={{ padding: 16 }}>
          {error}
        </p>
      </div>
    )
  }

  const d = dashboard!
  const tabs: { key: 'units' | 'broadcasts' | 'config' | 'access'; label: string; icon?: React.ReactNode }[] = [
    { key: 'units',  label: 'Units'  },
    { key: 'broadcasts', label: 'Broadcasts', icon: <Megaphone size={14} /> },
    ...(canManage ? [{ key: 'config' as const, label: 'Config' }] : []),
    ...(canManage ? [{ key: 'access' as const, label: 'Access' }] : []),
  ]

  return (
    <div className="scanny-page" style={{ padding: '16px 12px 60px' }}>
      {/* Back button and Header with Property QR on the right */}
      <div style={{ display: 'flex', gap: 20, marginBottom: 16 }}>
        <div style={{ flex: 1 }}>
          <button type="button" onClick={onBack} className="scanny-back">
            ← Portfolio
          </button>

          <div style={{ marginTop: 16 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 10,
                background: 'var(--muted)',
                color: 'var(--muted-foreground)',
              }}
            >
              {role}
            </span>
            <h1 style={{ margin: '8px 0 2px', fontSize: 22, fontWeight: 800 }}>{d.property.name}</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
              {[d.property.address, d.property.city].filter(Boolean).join(', ')}
            </p>
          </div>
        </div>

        {/* Property QR - always visible on the right */}
        <div style={{ flexShrink: 0 }}>
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)', padding: '14px', width: 220 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)', display: 'block', marginBottom: 8 }}>Property QR</span>
            <QRCodePanel
              url={d.property.qrCodeUrl}
              label={d.property.name}
              sublabel="All units"
              defaultExpanded={true}
              size={140}
            />
            {canManage && (
              <button
                type="button"
                onClick={() => rentDashboardApi.downloadBulkQrPdf(propertyId, d.property.name)}
                style={{ ...btnSecondaryStyle, marginTop: 10, width: '100%', justifyContent: 'center' }}
              >
                Bulk PDF
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--border)', marginBottom: 16 }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '10px 16px',
              fontSize: 14,
              fontWeight: 700,
              background: 'none',
              border: 'none',
              borderBottom: activeTab === t.key ? '2px solid var(--primary)' : '2px solid transparent',
              color: activeTab === t.key ? 'var(--primary)' : 'var(--muted-foreground)',
              cursor: 'pointer',
              fontFamily: 'inherit',
              marginBottom: -1,
            }}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="scanny-error" style={{ marginBottom: 16 }}>
          {error}
        </p>
      )}

      {/* ── Units tab ─────────────────────────────────────────────────────── */}
      {activeTab === 'units' && (
        <div>
          {/* Period controls row */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              Billing period
              <input
                type="month"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                style={{ ...fieldInputStyle, width: 'auto', padding: '6px 8px' }}
              />
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => rentDashboardApi.triggerCsvExport(propertyId, period)}
                style={btnSecondaryStyle}
              >
                Export CSV
              </button>
              {canManage && (
                <button type="button" onClick={() => setShowAddUnit(true)} style={btnSecondaryStyle}>
                  <Plus size={16} /> Add unit
                </button>
              )}
            </div>
          </div>

          {/* Stats row — compact single-row card */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(6, 1fr)',
            gap: 0,
            border: '1px solid var(--border)',
            borderRadius: 12,
            overflow: 'hidden',
            marginBottom: 16,
            background: 'var(--card)',
          }}>
            {[
              { label: 'Units',     value: String(d.totalUnits) },
              { label: 'Occupied',  value: String(d.occupiedUnits) },
              { label: 'Paid',      value: String(d.paidThisPeriod),    color: 'var(--primary)' },
              { label: 'Unpaid',    value: String(d.unpaidThisPeriod) },
              { label: 'Overdue',   value: String(d.overdueCount),      color: d.overdueCount > 0 ? 'var(--destructive)' : undefined },
              { label: 'Collected', value: money(d.totalCollectedThisPeriod, currency), color: 'var(--primary)' },
            ].map((s, i) => (
              <div key={s.label} style={{ padding: '14px 16px', borderRight: i < 5 ? '1px solid var(--border)' : undefined }}>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)', fontWeight: 500 }}>{s.label}</p>
                <p style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 700, color: s.color ?? 'var(--foreground)' }}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Units table + add unit */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Units</h3>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>Rent, tenants and payment status for the period</p>
              </div>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent border-b border-border">
                    <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Unit</TableHead>
                    <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Tenant</TableHead>
                    <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Monthly rent</TableHead>
                    <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Status</TableHead>
                    <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.units.map((row) => (
                    <UnitRow
                      key={row.unit.id}
                      row={row}
                      currency={currency}
                      canManage={canManage}
                      onShowQr={setActiveQrUnit}
                      onEditUnit={openEditUnit}
                      onManageTenant={openManageTenant}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>

              {/* Recent payments */}
              {d.recentPayments.length > 0 && (
                <section>
                  <h3 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 8px' }}>Recent payments</h3>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {d.recentPayments.map((p) => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 8, background: 'var(--card)', fontSize: 13 }}>
                        <span style={{ fontFamily: 'ui-monospace, monospace' }}>{p.transactionRef}</span>
                        <span>{money(p.amount, currency)} · {p.status}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
        </div>
      )}

      {/* ── Broadcasts tab ────────────────────────────────────────────────── */}
      {activeTab === 'broadcasts' && (
        <BroadcastPanel propertyId={propertyId} units={d.units.map(row => row.unit)} />
      )}

      {/* ── Config tab ────────────────────────────────────────────────────── */}
      {activeTab === 'config' && canManage && (
        <form onSubmit={(e) => void handleSaveConfig(e)} style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 600 }}>

          {/* ── Live summary cards ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {[
              { label: 'Late fee',  value: d.property.lateFeeType === 'FLAT'
                  ? `${(d.property.lateFeeAmount || 0).toLocaleString()} UGX`
                  : d.property.lateFeeType === 'PERCENT'
                    ? `${((d.property.lateFeeAmount || 0) / 100).toFixed(2)}%`
                    : 'None' },
              { label: 'Grace period', value: `${d.property.gracePeriodDays || 0} days` },
              { label: 'Platform fee', value: d.property.platformFeeOverride > 0
                  ? `${d.property.platformFeeOverride.toLocaleString()} UGX`
                  : 'Default' },
            ].map((s) => (
              <div key={s.label} style={{ padding: '12px 14px', background: 'var(--muted)', borderRadius: 10 }}>
                <p style={{ margin: 0, fontSize: 10, color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{s.label}</p>
                <p style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 700, color: 'var(--foreground)' }}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* ── Section: Property details ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.08em', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
              Property details
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Property name</span>
                <input className="scanny-input" value={propName} onChange={(e) => setPropName(e.target.value)} style={fieldInputStyle} disabled={savingProp} />
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>City</span>
                <input className="scanny-input" value={propCity} onChange={(e) => setPropCity(e.target.value)} style={fieldInputStyle} disabled={savingProp} />
              </label>
            </div>
            <label style={{ display: 'grid', gap: 6 }}>
              <span style={fieldLabelStyle}>Address</span>
              <input className="scanny-input" value={propAddress} onChange={(e) => setPropAddress(e.target.value)} style={fieldInputStyle} disabled={savingProp} />
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Owner name</span>
                <input className="scanny-input" value={propOwnerName} onChange={(e) => setPropOwnerName(e.target.value)} style={fieldInputStyle} disabled={savingProp} />
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Owner MoMo number</span>
                <input className="scanny-input" value={propOwnerMomo} onChange={(e) => setPropOwnerMomo(e.target.value)} style={fieldInputStyle} disabled={savingProp} />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Timezone</span>
                <input className="scanny-input" value={propTimezone} onChange={(e) => setPropTimezone(e.target.value)} style={fieldInputStyle} disabled={savingProp} placeholder="Africa/Kampala" />
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Currency</span>
                <input className="scanny-input" value={d.property.currency} style={fieldInputStyle} disabled readOnly />
              </label>
            </div>
          </div>

          {/* ── Section: Payment settings ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.08em', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
              Payment settings
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Min payment amount (UGX)</span>
                <input className="scanny-input" type="number" min={0} value={propMinPayment} onChange={(e) => setPropMinPayment(e.target.value)} style={fieldInputStyle} disabled={savingProp} />
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>0 = no minimum floor</span>
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Platform fee override (UGX)</span>
                <input className="scanny-input" type="number" min={0} step={500} value={feePlatformOverride} onChange={(e) => setFeePlatformOverride(e.target.value)} style={fieldInputStyle} disabled={savingFees} />
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>0 = use platform default</span>
              </label>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={propPartial} onChange={(e) => setPropPartial(e.target.checked)} disabled={savingProp} style={{ width: 16, height: 16 }} />
              <div>
                <span style={{ fontSize: 14, fontWeight: 500 }}>Allow partial payments</span>
                <p style={{ margin: '1px 0 0', fontSize: 11, color: 'var(--muted-foreground)' }}>Tenants can pay any amount between the minimum and the full balance</p>
              </div>
            </label>
          </div>

          {/* ── Section: Late fees ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.08em', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
              Late fees
            </div>
            <label style={{ display: 'grid', gap: 6 }}>
              <span style={fieldLabelStyle}>Late fee type</span>
              <div style={fieldSelectWrapStyle}>
                <select value={feeLateFeeType} onChange={(e) => { setFeeLateFeeType(e.target.value); setFeeLateFeeAmount('0') }} style={fieldSelectStyle} disabled={savingFees}>
                  <option value="NONE">None — no late fee</option>
                  <option value="FLAT">Flat amount (UGX)</option>
                  <option value="PERCENT">Percentage of rent</option>
                </select>
                <ChevronDown size={16} aria-hidden="true" style={selectChevronStyle} />
              </div>
            </label>
            {feeLateFeeType !== 'NONE' && (
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>{feeLateFeeType === 'FLAT' ? 'Late fee amount (UGX)' : 'Late fee percentage'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input className="scanny-input" type="number" min={0} step={feeLateFeeType === 'PERCENT' ? 0.01 : 1000} value={feeLateFeeAmount} onChange={(e) => setFeeLateFeeAmount(e.target.value)} style={{ ...fieldInputStyle, width: 160 }} disabled={savingFees} />
                  <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>{feeLateFeeType === 'PERCENT' ? '%' : 'UGX'}</span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                  {feeLateFeeType === 'FLAT'
                    ? `Added once when a charge goes overdue. Tenant owes rent + ${Number(feeLateFeeAmount).toLocaleString()} UGX.`
                    : `${Number(feeLateFeeAmount).toFixed(2)}% of the rent charge added when overdue.`}
                </span>
              </label>
            )}
          </div>

          {/* ── Section: Grace period & overdue ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--foreground)', textTransform: 'uppercase', letterSpacing: '0.08em', borderBottom: '1px solid var(--border)', paddingBottom: 8 }}>
              Grace period & overdue timing
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Grace period (days)</span>
                <input className="scanny-input" type="number" min={0} max={30} value={feeGracePeriod} onChange={(e) => setFeeGracePeriod(e.target.value)} style={{ ...fieldInputStyle, width: 120 }} disabled={savingFees} />
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>Days after due date before overdue is possible.</span>
              </label>
              <label style={{ display: 'grid', gap: 6 }}>
                <span style={fieldLabelStyle}>Mark overdue after (days)</span>
                <input className="scanny-input" type="number" min={0} max={60} value={feeOverdueDays} onChange={(e) => setFeeOverdueDays(e.target.value)} style={{ ...fieldInputStyle, width: 120 }} disabled={savingFees} />
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>Total days past due before late fees apply. 0 = system default (7).</span>
              </label>
            </div>
            {/* Visual timeline */}
            <div style={{ padding: '12px 14px', background: 'var(--muted)', borderRadius: 10, fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.6 }}>
              Due date {'→'} <strong>{feeGracePeriod || 0}d grace</strong> {'→'} overdue possible {'→'} late fee after <strong>{feeOverdueDays || 7}d</strong> total
              {feeLateFeeType !== 'NONE' && (
                <span> ({feeLateFeeType === 'FLAT' ? `${Number(feeLateFeeAmount).toLocaleString()} UGX` : `${Number(feeLateFeeAmount).toFixed(2)}%`} added)</span>
              )}
            </div>
          </div>

          {feeSaveError && <p className="scanny-error">{feeSaveError}</p>}
          {feeSaveOk && <p className="scanny-hint scanny-hint-ok">Configuration saved.</p>}
          <button type="submit" disabled={savingFees || savingProp} style={btnPrimaryStyle}>
            {(savingFees || savingProp) ? 'Saving…' : 'Save configuration'}
          </button>
        </form>
      )}

      {/* ── Access tab ────────────────────────────────────────────────────── */}
      {activeTab === 'access' && canManage && (
        <div style={{ maxWidth: 560 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 10px' }}>People with access</h3>
          <div style={{ display: 'grid', gap: 8, marginBottom: 24 }}>
            {d.accessList.length === 0 && (
              <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No other accounts have access.</p>
            )}
            {d.accessList.map((a) => (
              <div
                key={a.accountId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  background: 'var(--card)',
                  fontSize: 13,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{a.accountName}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{a.accountEmail}</div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: 'var(--muted)', color: 'var(--muted-foreground)' }}>
                  {a.role}
                </span>
              </div>
            ))}
          </div>

          <h3 style={{ fontSize: 14, fontWeight: 700, margin: '0 0 10px' }}>Grant access</h3>
          <form onSubmit={handleGrantAccess} style={{ display: 'grid', gap: 10 }}>
            <label style={{ display: 'grid' }}>
              <span style={fieldLabelStyle}>Email</span>
              <input className="scanny-input" type="email" value={grantEmail} onChange={(e) => setGrantEmail(e.target.value)} style={fieldInputStyle} placeholder="manager@email.com" disabled={grantingAccess} />
            </label>
            <label style={{ display: 'grid' }}>
              <span style={fieldLabelStyle}>Role</span>
              <div style={fieldSelectWrapStyle}>
                <select value={grantRole} onChange={(e) => setGrantRole(e.target.value)} style={fieldSelectStyle} disabled={grantingAccess}>
                  <option value="MANAGER">Manager</option>
                  <option value="OWNER_MANAGER">Owner manager</option>
                  <option value="OWNER">Owner</option>
                </select>
                <ChevronDown size={16} aria-hidden="true" style={selectChevronStyle} />
              </div>
            </label>
            {grantError && <p className="scanny-error">{grantError}</p>}
            {grantOk && <p className="scanny-hint scanny-hint-ok">Access granted.</p>}
            <button type="submit" disabled={grantingAccess} style={btnPrimaryStyle}>
              {grantingAccess ? 'Granting…' : 'Grant access'}
            </button>
          </form>
        </div>
      )}

      {/* ── Add unit modal ───────────────────────────────────────────────── */}
      {showAddUnit && (
        <div
          onClick={() => setShowAddUnit(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0,0,0,0.5)',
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
              maxWidth: 540,
              background: 'var(--card)',
              borderRadius: 16,
              padding: 24,
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <form onSubmit={handleAddUnit} style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Add unit</h2>
                <button type="button" onClick={() => setShowAddUnit(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                  <X size={22} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Unit number *</span>
                  <input className="scanny-input" value={addUnitNum} onChange={(e) => setAddUnitNum(e.target.value)} style={fieldInputStyle} placeholder="A1" disabled={addingUnit} required />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Floor</span>
                  <input className="scanny-input" value={addUnitFloor} onChange={(e) => setAddUnitFloor(e.target.value)} style={fieldInputStyle} placeholder="Ground Floor" disabled={addingUnit} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Monthly rent *</span>
                  <input className="scanny-input" type="number" value={addUnitAmount} onChange={(e) => setAddUnitAmount(e.target.value)} style={fieldInputStyle} placeholder="500000" disabled={addingUnit} required />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Bedrooms</span>
                  <input className="scanny-input" type="number" min="0" value={addUnitBedrooms} onChange={(e) => setAddUnitBedrooms(e.target.value)} style={fieldInputStyle} placeholder="2" disabled={addingUnit} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Bathrooms</span>
                  <input className="scanny-input" type="number" min="0" value={addUnitBathrooms} onChange={(e) => setAddUnitBathrooms(e.target.value)} style={fieldInputStyle} placeholder="1" disabled={addingUnit} />
                </label>
              </div>
              <label style={{ display: 'grid' }}>
                <span style={fieldLabelStyle}>Amenities</span>
                <textarea className="scanny-input" value={addUnitAmenities} onChange={(e) => setAddUnitAmenities(e.target.value)} style={{...fieldInputStyle, minHeight: 70, resize: 'vertical'}} placeholder="WiFi, AC, Parking, Furnished, Balcony..." disabled={addingUnit} />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 10, cursor: 'pointer', background: addUnitSecurityDeposit ? 'rgba(234, 88, 12, 0.05)' : 'transparent' }}>
                <input 
                  type="checkbox" 
                  checked={addUnitSecurityDeposit} 
                  onChange={(e) => setAddUnitSecurityDeposit(e.target.checked)}
                  disabled={addingUnit}
                  style={{ width: 18, height: 18, cursor: 'pointer', accentColor: 'var(--primary)' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Security Deposit Required</div>
                  <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
                    When checked, "Security deposit required" will be shown on the vacant units page
                  </div>
                </div>
              </label>
              {addUnitError && <p className="scanny-error" style={{ fontSize: 13, margin: 0 }}>{addUnitError}</p>}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowAddUnit(false)} disabled={addingUnit} style={btnSecondaryStyle}>
                  Cancel
                </button>
                <button type="submit" disabled={addingUnit} style={btnPrimaryStyle}>
                  {addingUnit ? 'Adding…' : 'Add unit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit unit modal ─────────────────────────────────────────────── */}
      {editUnit && (
        <div
          onClick={() => setEditUnit(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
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
              maxWidth: 420,
              background: 'var(--card)',
              borderRadius: 16,
              padding: '24px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Edit unit {editUnit.unitNumber}</h2>
              <button type="button" onClick={() => setEditUnit(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveUnit} style={{ display: 'grid', gap: 12 }} noValidate>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Unit number</span>
                  <input className="scanny-input" value={editUnitNum} onChange={(e) => setEditUnitNum(e.target.value)} style={fieldInputStyle} disabled={savingUnit} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Floor</span>
                  <input className="scanny-input" value={editUnitFloor} onChange={(e) => setEditUnitFloor(e.target.value)} style={fieldInputStyle} disabled={savingUnit} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Monthly rent</span>
                  <input className="scanny-input" type="number" value={editUnitAmount} onChange={(e) => setEditUnitAmount(e.target.value)} style={fieldInputStyle} disabled={savingUnit} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Bedrooms</span>
                  <input className="scanny-input" type="number" min="0" value={editUnitBedrooms} onChange={(e) => setEditUnitBedrooms(e.target.value)} style={fieldInputStyle} disabled={savingUnit} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Bathrooms</span>
                  <input className="scanny-input" type="number" min="0" value={editUnitBathrooms} onChange={(e) => setEditUnitBathrooms(e.target.value)} style={fieldInputStyle} disabled={savingUnit} />
                </label>
              </div>
              <label style={{ display: 'grid' }}>
                <span style={fieldLabelStyle}>Amenities</span>
                <textarea className="scanny-input" value={editUnitAmenities} onChange={(e) => setEditUnitAmenities(e.target.value)} style={{...fieldInputStyle, minHeight: 60, resize: 'vertical'}} placeholder="WiFi, AC, Parking, Furnished, Balcony..." disabled={savingUnit} />
              </label>
              {editUnitError && <p className="scanny-error">{editUnitError}</p>}
              <button type="submit" disabled={savingUnit} style={btnPrimaryStyle}>
                {savingUnit ? 'Saving…' : 'Save unit'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── Tenant management modal ──────────────────────────────────────── */}
      {manageTenantUnit && (
        <div
          onClick={() => setManageTenantUnit(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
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
              padding: '24px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {tenantPanel === 'view' ? 'Tenant' : 'Edit tenant'} — Unit {manageTenantUnit.unitNumber}
              </h2>
              <button type="button" onClick={() => setManageTenantUnit(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                <X size={20} />
              </button>
            </div>

            {tenantOpError && <p className="scanny-error" style={{ marginBottom: 12 }}>{tenantOpError}</p>}

            {/* View panel */}
            {tenantPanel === 'view' && manageTenantUnit.activeTenant && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Name</p>
                  <p style={{ margin: '2px 0 0', fontWeight: 600 }}>{manageTenantUnit.activeTenant.name}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Phone</p>
                  <p style={{ margin: '2px 0 0' }}>{manageTenantUnit.activeTenant.phone}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Email</p>
                  <p style={{ margin: '2px 0 0' }}>{manageTenantUnit.activeTenant.email || '—'}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Move-in</p>
                  <p style={{ margin: '2px 0 0' }}>{manageTenantUnit.activeTenant.moveInDate ? manageTenantUnit.activeTenant.moveInDate.slice(0, 10) : '—'}</p>
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Lease end</p>
                  <p style={{ margin: '2px 0 0' }}>{manageTenantUnit.activeTenant.leaseEnd ? manageTenantUnit.activeTenant.leaseEnd.slice(0, 10) : 'Open-ended'}</p>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => openEditTenant(manageTenantUnit.activeTenant!)} style={btnSecondaryStyle}>
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={tenantOpBusy}
                    onClick={() => handleDeactivateTenant(manageTenantUnit.id, manageTenantUnit.activeTenant!.id)}
                    style={{ ...btnSecondaryStyle, color: 'var(--destructive)', borderColor: 'var(--destructive)' }}
                  >
                    Deactivate
                  </button>
                </div>
              </div>
            )}

            {/* Edit panel */}
            {tenantPanel === 'edit' && (
              <form onSubmit={handleUpdateTenant} style={{ display: 'grid', gap: 12 }} noValidate>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Phone</span>
                  <input className="scanny-input" type="tel" value={editTenantPhone} onChange={(e) => setEditTenantPhone(e.target.value)} style={fieldInputStyle} disabled={tenantOpBusy} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Email</span>
                  <input className="scanny-input" type="email" value={editTenantEmail} onChange={(e) => setEditTenantEmail(e.target.value)} style={fieldInputStyle} disabled={tenantOpBusy} />
                </label>
                <label style={{ display: 'grid' }}>
                  <span style={fieldLabelStyle}>Lease end</span>
                  <DatePicker 
                    value={editTenantLeaseEnd} 
                    onChange={setEditTenantLeaseEnd} 
                    disabled={tenantOpBusy}
                    placeholder="Select lease end date"
                  />
                </label>
                <button type="submit" disabled={tenantOpBusy} style={btnPrimaryStyle}>
                  {tenantOpBusy ? 'Saving…' : 'Save tenant'}
                </button>
                <button type="button" onClick={() => setTenantPanel('view')} style={btnSecondaryStyle}>
                  Back
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Unit QR modal ────────────────────────────────────────────────── */}
      {activeQrUnit && (
        <div
          onClick={() => setActiveQrUnit(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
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
              maxWidth: 420,
              background: 'var(--card)',
              borderRadius: 16,
              padding: '24px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>QR — Unit {activeQrUnit.unitNumber}</h2>
              <button type="button" onClick={() => setActiveQrUnit(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                <X size={20} />
              </button>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--muted-foreground)' }}>
              Give this QR to the tenant — they can view activity and pay rent for this unit.
            </p>
            <QRCodePanel
              url={activeQrUnit.qrCodeUrl ?? ''}
              label={`Unit ${activeQrUnit.unitNumber}`}
              sublabel={activeQrUnit.activeTenant?.name ?? 'Door sticker / tenant QR'}
              defaultExpanded
            />
            {canManage && (
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => rentDashboardApi.downloadUnitQr(propertyId, activeQrUnit.id, activeQrUnit.unitNumber)}
                  style={btnSecondaryStyle}
                >
                  Download QR
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {addTenantUnit && (
        <AddTenantModal
          propertyId={propertyId}
          unit={addTenantUnit}
          currency={currency}
          onClose={() => setAddTenantUnit(null)}
          onAdded={async () => {
            await load()
            if (onDataChanged) onDataChanged()
          }}
        />
      )}
    </div>
  )
}
