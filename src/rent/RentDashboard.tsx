import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import QRCodeStyling from 'qr-code-styling'
import { Building2, AlertTriangle, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, DollarSign, FileText, Home, LayoutGrid, LogOut, Maximize2, Megaphone, Menu, Minimize2, Moon, Plus, Search, SlidersHorizontal, Sun, Users, Wallet, Wrench, X } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts'
import { rentDashboardApi } from './api'
import { logoutRentManager } from '../keycloak'
import { applyDarkMode, persistDarkMode, readDarkMode } from '../lib/theme'
import { usePagination } from '../hooks/usePagination'
import { PaginationBar } from '../components/PaginationBar'
import { DanceLoader } from '../components/DanceLoader'
import { DatePicker } from '../components/ui/date-picker'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import type {
  PortfolioEntry,
  PropertyDashboard,
  RentAccount,
  RentCharge,
  RentProperty,
  RentUnit,
  TenantSummary,
  UnitDashboardRow,
  MaintenanceRequest,
} from './types'
import AddPropertyModal from './AddPropertyModal'
import AddTenantModal from './AddTenantModal'
import { BroadcastPanel } from './BroadcastPanel'
import { rewriteLocalScanUrl } from '../lib/scanBase'

// ── RED sparkline animation for vacant units ──────────────────────────────────────
const style = document.createElement('style')
style.textContent = `
  @keyframes red-sparkle-travel {
    0% {
      border-image-source: linear-gradient(
        90deg,
        rgb(239, 68, 68) 0%,
        rgb(239, 68, 68) 40%,
        rgb(255, 100, 100) 45%,
        rgb(255, 150, 150) 50%,
        rgb(255, 100, 100) 55%,
        rgb(239, 68, 68) 60%,
        rgb(239, 68, 68) 100%
      );
    }
    100% {
      border-image-source: linear-gradient(
        90deg,
        rgb(239, 68, 68) -100%,
        rgb(239, 68, 68) -60%,
        rgb(255, 100, 100) -55%,
        rgb(255, 150, 150) -50%,
        rgb(255, 100, 100) -45%,
        rgb(239, 68, 68) -40%,
        rgb(239, 68, 68) 0%
      );
    }
  }
  
  @keyframes red-glow-pulse {
    0%, 100% {
      box-shadow: 
        0 0 8px rgba(239, 68, 68, 0.3),
        inset 0 0 8px rgba(239, 68, 68, 0.05);
    }
    50% {
      box-shadow: 
        0 0 12px rgba(239, 68, 68, 0.5),
        inset 0 0 12px rgba(239, 68, 68, 0.1);
    }
  }
  
  .vacant-unit-pulse {
    position: relative;
    border: 2px solid rgb(239, 68, 68) !important;
    background: linear-gradient(
      90deg,
      rgba(239, 68, 68, 0.02) 0%,
      rgba(239, 68, 68, 0.04) 25%,
      rgba(255, 150, 150, 0.08) 50%,
      rgba(239, 68, 68, 0.04) 75%,
      rgba(239, 68, 68, 0.02) 100%
    );
    background-size: 200% 100%;
    animation: 
      red-glow-pulse 2s ease-in-out infinite,
      red-sparkle-travel 1.5s linear infinite;
    background-position: 0% 0%;
  }
  
  @keyframes bg-sweep {
    0% {
      background-position: -200% 0%;
    }
    100% {
      background-position: 200% 0%;
    }
  }
  
  .vacant-unit-pulse::before {
    content: '';
    position: absolute;
    top: -2px;
    left: -2px;
    right: -2px;
    bottom: -2px;
    border: 2px solid transparent;
    border-radius: inherit;
    background: linear-gradient(
      90deg,
      transparent 0%,
      transparent 40%,
      rgba(255, 150, 150, 0.6) 48%,
      rgba(255, 200, 200, 0.8) 50%,
      rgba(255, 150, 150, 0.6) 52%,
      transparent 60%,
      transparent 100%
    ) border-box;
    background-size: 200% 100%;
    animation: bg-sweep 1.5s linear infinite;
    pointer-events: none;
    mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
    -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
    mask-composite: exclude;
    -webkit-mask-composite: xor;
  }
`
document.head.appendChild(style)

// ── Helpers ──────────────────────────────────────────────────────────────────

function money(n: number, currency = 'UGX') {
  return `${n.toLocaleString()} ${currency}`
}

function periodDisplay(label: string) {
  try {
    const [year, month] = label.split('-').map(Number)
    return new Date(year, month - 1).toLocaleDateString([], { month: 'long', year: 'numeric' })
  } catch {
    return label
  }
}

function currentPeriod(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function daysUntil(iso: string | null): number | null {
  if (!iso) return null
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return null
  return Math.ceil((t - Date.now()) / (1000 * 60 * 60 * 24))
}

// ── StatusBadge ───────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<string, { bg: string; color: string }> = {
  PAID: { bg: '#dcfce7', color: '#166534' },
  UNPAID: { bg: '#fee2e2', color: '#991b1b' },
  PARTIAL: { bg: '#fef3c7', color: '#92400e' },
  OVERDUE: { bg: '#fce7f3', color: '#9d174d' },
  WAIVED: { bg: '#f3f4f6', color: '#6b7280' },
}

function StatusBadge({ status, isVacant }: { status: string; isVacant?: boolean }) {
  const s = STATUS_STYLES[status] ?? { bg: '#f3f4f6', color: '#6b7280' }
  
  // Override with red styling for vacant units
  const finalStyle = isVacant 
    ? { bg: 'rgb(254, 226, 226)', color: 'rgb(239, 68, 68)' }
    : s
  
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 700,
        background: finalStyle.bg,
        color: finalStyle.color,
        border: isVacant ? '1px solid rgb(239, 68, 68)' : 'none',
      }}
    >
      {status}
    </span>
  )
}

// ── QRCodePanel ───────────────────────────────────────────────────────────────

function QRCodePanel({
  url,
  label,
  sublabel,
  defaultExpanded: _defaultExpanded = true,
  size = 180,
}: {
  url: string
  label: string
  sublabel?: string
  defaultExpanded?: boolean
  size?: number
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [genError, setGenError] = useState<string | null>(null)
  const qrCodeRef = useRef<QRCodeStyling | null>(null)

  const scanUrl = rewriteLocalScanUrl(url)

  useEffect(() => {
    if (!scanUrl) {
      setDataUrl(null)
      setGenError('No QR URL')
      return
    }
    
    try {
      setGenError(null)
      
      // Create Instagram-style QR code with rounded dots
      const qrCode = new QRCodeStyling({
        width: Math.max(size, 400),
        height: Math.max(size, 400),
        data: scanUrl,
        margin: 10,
        qrOptions: {
          errorCorrectionLevel: 'M',
        },
        dotsOptions: {
          type: 'rounded',
          color: '#18211f', // Match restaurant QR dark ink
        },
        cornersSquareOptions: {
          type: 'extra-rounded',
          color: '#18211f',
        },
        cornersDotOptions: {
          type: 'dot',
          color: '#18211f',
        },
        backgroundOptions: {
          color: '#ffffff',
        },
        imageOptions: {
          crossOrigin: 'anonymous',
          margin: 10,
          imageSize: 0.3,
        },
        image: '/koddlylogo3.png',
      })
      
      qrCodeRef.current = qrCode
      
      // Generate data URL for printing and display
      qrCode.getRawData('png').then((blob) => {
        if (blob) {
          const reader = new FileReader()
          reader.onload = () => {
            setDataUrl(reader.result as string)
          }
          // Convert Buffer to Blob if needed (in browser, getRawData returns Blob)
          const blobData = blob instanceof Blob ? blob : new Blob([new Uint8Array(blob)])
          reader.readAsDataURL(blobData)
        }
      }).catch(() => {
        setGenError('Could not generate QR image')
      })
      
    } catch {
      setGenError('Could not generate QR image')
    }
    
    return () => {
      qrCodeRef.current = null
    }
  }, [scanUrl, size])

  function handlePrint() {
    if (!dataUrl) return
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(
      `<html><head><title>QR — ${label}</title><style>body{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;gap:12px;}img{width:260px;height:260px;}p{margin:0;font-size:14px;color:#111;}small{font-size:12px;color:#6b7280;word-break:break-all;max-width:280px;text-align:center;}</style></head><body><p><strong>${label}</strong></p>${sublabel ? `<p style="font-size:13px;color:#6b7280">${sublabel}</p>` : ''}<img src="${dataUrl}" alt="QR code" /><small>${scanUrl}</small><script>window.onload=()=>{window.print();window.close()}</scr` + `ipt></body></html>`,
    )
    w.document.close()
  }

  return (
    <div>
      {/* QR image */}
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`QR code for ${label}`}
          style={{
            width: size,
            height: size,
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: '#fff',
            display: 'block',
            margin: '0 auto',
          }}
        />
      ) : (
        <p style={{ color: genError ? 'var(--destructive)' : 'var(--muted-foreground)', fontSize: 13, textAlign: 'center' }}>
          {genError ?? 'Generating…'}
        </p>
      )}

      {/* Buttons below QR */}
      {dataUrl && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{ fontSize: 11, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', cursor: 'pointer', color: 'var(--foreground)' }}
          >
            Print
          </button>
          <a
            href={dataUrl}
            download={`${label.replace(/\s+/g, '-')}.png`}
            style={{ fontSize: 11, padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', textDecoration: 'none', color: 'var(--foreground)', textAlign: 'center' }}
          >
            Download PNG
          </a>
        </div>
      )}
    </div>
  )
}

// ── Stat (used inside PropertyView units tab) ─────────────────────────────────

function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div
      style={{
        background: 'var(--card)',
        borderRadius: 8,
        border: '1px solid var(--border)',
        padding: '12px 14px',
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: 11,
          fontWeight: 600,
          color: 'var(--muted-foreground)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
        }}
      >
        {label}
      </p>
      <p style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 800, color: color ?? 'var(--foreground)' }}>
        {value}
      </p>
    </div>
  )
}

// ── Shared input styling ──────────────────────────────────────────────────────

const fieldInputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '9px 11px',
  fontSize: 14,
  border: '1.5px solid var(--border)',
  borderRadius: 8,
  background: 'var(--card)',
  color: 'var(--foreground)',
  fontFamily: 'inherit',
  outline: 'none',
}

/** Bordered shell for selects — chevron sits inside this box. */
const fieldSelectWrapStyle: React.CSSProperties = {
  position: 'relative',
  width: '100%',
  boxSizing: 'border-box',
  border: '1.5px solid var(--border)',
  borderRadius: 8,
  background: 'var(--card)',
  overflow: 'hidden',
}

/** Borderless select inside the shell (native arrow hidden). */
const fieldSelectStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  appearance: 'none',
  WebkitAppearance: 'none',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  backgroundImage: 'none',
  color: 'var(--foreground)',
  fontFamily: 'inherit',
  fontSize: 14,
  padding: '9px 40px 9px 11px',
  margin: 0,
  cursor: 'pointer',
}

const selectChevronStyle: React.CSSProperties = {
  position: 'absolute',
  right: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  color: 'var(--muted-foreground)',
  pointerEvents: 'none',
  display: 'block',
}

const fieldLabelStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--foreground)',
  marginBottom: 4,
}

const btnPrimaryStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '9px 16px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 700,
  border: '1.5px solid var(--primary)',
  background: 'var(--primary)',
  color: 'var(--primary-foreground)',
  cursor: 'pointer',
  fontFamily: 'inherit',
}

const btnSecondaryStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '9px 16px',
  borderRadius: 8,
  fontSize: 14,
  fontWeight: 700,
  border: '1.5px solid var(--border)',
  background: 'var(--card)',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontFamily: 'inherit',
}

// ── UnitRow (table row inside PropertyView units tab) ─────────────────────────

function UnitRow({
  row,
  currency,
  canManage,
  onShowQr,
  onEditUnit,
  onManageTenant,
}: {
  row: UnitDashboardRow
  currency: string
  canManage: boolean
  onShowQr: (unit: RentUnit) => void
  onEditUnit: (unit: RentUnit) => void
  onManageTenant: (unit: RentUnit) => void
}) {
  const { unit, currentCharge } = row
  const tenant = unit.activeTenant
  const isVacant = !tenant
  
  return (
    <TableRow className={`border-b border-border hover:bg-muted/40 ${isVacant ? 'vacant-unit-pulse' : ''}`}>
      <TableCell className="pl-5 py-2.5">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="text-sm font-bold text-foreground">{unit.unitNumber}</span>
          {unit.floor && <span className="text-xs text-muted-foreground">· {unit.floor}</span>}
          {canManage && (
            <button type="button" onClick={() => onEditUnit(unit)} title="Edit unit" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: 'var(--muted-foreground)', lineHeight: 1 }}>✎</button>
          )}
        </div>
      </TableCell>
      <TableCell className="py-2.5">
        {tenant ? (
          <div>
            <p className="text-sm font-medium text-foreground" style={{ margin: 0 }}>{tenant.name}</p>
            <p className="text-xs text-muted-foreground" style={{ margin: '1px 0 0' }}>
              {tenant.phone}{tenant.leaseEnd ? ` · ${tenant.leaseEnd.slice(0, 10)}` : ''}
            </p>
            {canManage && (
              <button type="button" onClick={() => onManageTenant(unit)} className="scanny-link-btn" style={{ fontSize: 11, marginTop: 2 }}>Manage</button>
            )}
          </div>
        ) : (
          <div>
            <span className="text-sm font-semibold" style={{ color: 'rgb(239, 68, 68)' }}>Vacant</span>
            {canManage && (
              <button type="button" onClick={() => onManageTenant(unit)} className="scanny-link-btn" style={{ display: 'block', fontSize: 11, marginTop: 2 }}>Add tenant</button>
            )}
          </div>
        )}
      </TableCell>
      <TableCell className="text-sm font-mono font-medium py-2.5">
        <span style={{ color: isVacant ? 'rgb(239, 68, 68)' : 'var(--foreground)' }}>
          {money(unit.monthlyAmount, currency)}
        </span>
      </TableCell>
      <TableCell className="py-2.5">
        {currentCharge ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <StatusBadge status={currentCharge.status} isVacant={isVacant} />
            {currentCharge.outstandingAmount > 0 && currentCharge.status !== 'PAID' && (
              <span className="text-xs text-muted-foreground">bal {money(currentCharge.outstandingAmount, currency)}</span>
            )}
          </div>
        ) : tenant ? (
          <span className="text-muted-foreground text-sm">Auto</span>
        ) : <span className="text-muted-foreground text-sm">—</span>}
      </TableCell>
      <TableCell className="pr-5 py-2.5">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {unit.qrCodeUrl && (
            <button type="button" onClick={() => onShowQr(unit)} className="scanny-link-btn" style={{ fontSize: 12 }}>Unit QR</button>
          )}
          {!unit.qrCodeUrl && <span className="text-muted-foreground text-sm">—</span>}
        </div>
      </TableCell>
    </TableRow>
  )
}

// ── PropertyView (full management screen, opened from the Units tab) ──────────

function PropertyView({ propertyId, role, onBack, onDataChanged }: { propertyId: string; role: string; onBack: () => void; onDataChanged?: () => void }) {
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

// ── PortfolioList ──────────────────────────────────────────────────────────────

const PORTFOLIO_PAGE_SIZE_OPTIONS = [8, 16, 24, 50] as const

function PortfolioList({
  portfolio,
  onSelect,
  onAddProperty,
}: {
  portfolio: PortfolioEntry[]
  onSelect: (id: string, role: string) => void
  onAddProperty: () => void
}) {
  const [pageSize, setPageSize] = useState<number>(8)
  const [page, setPage] = useState(0)

  // Reset to page 0 whenever the portfolio or page size changes
  useEffect(() => { setPage(0) }, [portfolio.length, pageSize])

  if (portfolio.length === 0) {
    return (
      <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--muted-foreground)' }}>
        <Building2 size={36} style={{ opacity: 0.3, marginBottom: 12 }} />
        <p style={{ marginTop: 0, fontSize: 14 }}>No properties yet.</p>
        <button type="button" onClick={onAddProperty} style={{ marginTop: 16, padding: '8px 18px', borderRadius: 8, border: 'none', background: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
          Add property
        </button>
      </div>
    )
  }

  const totalPages = Math.max(1, Math.ceil(portfolio.length / pageSize))
  const safePage = Math.min(page, totalPages - 1)
  const pageItems = portfolio.slice(safePage * pageSize, safePage * pageSize + pageSize)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Properties</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{portfolio.length} {portfolio.length === 1 ? 'property' : 'properties'}</p>
        </div>
        <button type="button" onClick={onAddProperty} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Plus size={14} /> Add property
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-border">
              <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Property</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">City</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Units</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Occupied</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Collected</TableHead>
              <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Overdue</TableHead>
              <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageItems.map((p) => (
              <TableRow
                key={p.propertyId}
                className="border-b border-border hover:bg-muted/40 cursor-pointer"
                onClick={() => onSelect(p.propertyId, p.role)}
              >
                <TableCell className="pl-5 py-3">
                  <p className="text-sm font-medium text-foreground">{p.propertyName}</p>
                </TableCell>
                <TableCell className="text-sm text-foreground">{p.city || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-sm text-foreground">{p.totalUnits}</TableCell>
                <TableCell className="text-sm text-foreground">{p.occupiedUnits}</TableCell>
                <TableCell className="text-sm font-mono font-medium text-foreground">{p.totalCollectedThisMonth > 0 ? money(p.totalCollectedThisMonth, p.currency) : <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell>
                  {p.overdueCount > 0
                    ? <span style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', background: '#dc262618', border: '1px solid #dc262633', borderRadius: 5, padding: '2px 7px' }}>! {p.overdueCount}</span>
                    : <span className="text-xs text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="pr-5">
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', background: 'var(--muted)', borderRadius: 5, padding: '2px 7px' }}>{p.role}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* ── Pagination footer ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
        {/* Page size selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted-foreground)' }}>
          <span>Show</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            style={{
              fontSize: 12, padding: '2px 6px', borderRadius: 6,
              border: '1px solid var(--border)', background: 'var(--card)',
              color: 'var(--foreground)', cursor: 'pointer',
            }}
          >
            {PORTFOLIO_PAGE_SIZE_OPTIONS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span>per page</span>
        </div>

        {/* Prev / Next */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--muted-foreground)' }}>
            <span>
              {safePage * pageSize + 1}–{Math.min((safePage + 1) * pageSize, portfolio.length)} of {portfolio.length}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 28, height: 28, borderRadius: 6,
                  border: '1px solid var(--border)', background: 'var(--card)',
                  cursor: safePage === 0 ? 'not-allowed' : 'pointer',
                  opacity: safePage === 0 ? 0.4 : 1,
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 28, height: 28, borderRadius: 6,
                  border: '1px solid var(--border)', background: 'var(--card)',
                  cursor: safePage >= totalPages - 1 ? 'not-allowed' : 'pointer',
                  opacity: safePage >= totalPages - 1 ? 0.4 : 1,
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── AddUnitModal (used by the overview "Add unit" actions) ────────────────────

function AddUnitModal({ propertyId, onClose, onCreated }: { propertyId: string; onClose: () => void; onCreated: (unit: RentUnit) => void }) {
  const [unitNumber, setUnitNumber] = useState('')
  const [floor, setFloor] = useState('')
  const [monthlyAmount, setMonthlyAmount] = useState('')
  const [depositAmount, setDepositAmount] = useState('')
  const [dueDayOfMonth, setDueDayOfMonth] = useState('5')
  const [gracePeriodDays, setGracePeriodDays] = useState('0')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!unitNumber.trim()) {
      setError('Unit number is required')
      return
    }
    const monthly = Number(monthlyAmount)
    if (!monthlyAmount || Number.isNaN(monthly)) {
      setError('Monthly amount is required')
      return
    }
    setSaving(true)
    try {
      const created = await rentDashboardApi.addUnit(propertyId, {
        unitNumber: unitNumber.trim(),
        floor: floor.trim() || undefined,
        monthlyAmount: monthly,
        depositAmount: depositAmount ? Number(depositAmount) : undefined,
        dueDayOfMonth: Number(dueDayOfMonth) || 5,
        gracePeriodDays: Number(gracePeriodDays) || 0,
      })
      onCreated(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add unit')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      onClick={onClose}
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
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Add unit</h2>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }} noValidate>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Unit number *</span>
            <input className="scanny-input" value={unitNumber} onChange={(e) => setUnitNumber(e.target.value)} style={fieldInputStyle} disabled={saving} placeholder="A1" />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Floor</span>
            <input className="scanny-input" value={floor} onChange={(e) => setFloor(e.target.value)} style={fieldInputStyle} disabled={saving} placeholder="Ground" />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Monthly amount *</span>
            <input className="scanny-input" type="number" value={monthlyAmount} onChange={(e) => setMonthlyAmount(e.target.value)} style={fieldInputStyle} disabled={saving} placeholder="500000" />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Deposit</span>
            <input className="scanny-input" type="number" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} style={fieldInputStyle} disabled={saving} placeholder="0" />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Due day of month</span>
            <input className="scanny-input" type="number" value={dueDayOfMonth} onChange={(e) => setDueDayOfMonth(e.target.value)} style={fieldInputStyle} disabled={saving} />
          </label>
          <label style={{ display: 'grid' }}>
            <span style={fieldLabelStyle}>Grace period (days)</span>
            <input className="scanny-input" type="number" value={gracePeriodDays} onChange={(e) => setGracePeriodDays(e.target.value)} style={fieldInputStyle} disabled={saving} />
          </label>
          {error && <p className="scanny-error">{error}</p>}
          <button type="submit" disabled={saving} style={btnPrimaryStyle}>
            {saving ? 'Adding…' : 'Add unit'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ── UnitSheet (overview slide-over) ────────────────────────────────────────────

function UnitSheet({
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

        <p style={{ margin: '20px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Monthly rent {money(unit.monthlyAmount, currency)}
        </p>
      </div>
    </>
  )
}

// ── MaintenanceTab ────────────────────────────────────────────────────────────

function isOpenMaintenance(status: string) {
  return status === 'OPEN' || status === 'IN_PROGRESS'
}

function countOpenMaintenance(byProp: Record<string, MaintenanceRequest[]>) {
  return Object.values(byProp).reduce(
    (sum, items) => sum + items.filter((r) => isOpenMaintenance(r.status)).length,
    0,
  )
}

function MaintenanceTab({
  properties,
  onOpenCountChange,
}: {
  properties: { id: string; name: string }[]
  onOpenCountChange?: (count: number) => void
}) {
  const [byProp, setByProp] = useState<Record<string, MaintenanceRequest[]>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const propertyKey = properties.map((p) => p.id).join(',')

  useEffect(() => {
    onOpenCountChange?.(countOpenMaintenance(byProp))
  }, [byProp, onOpenCountChange])

  useEffect(() => {
    if (properties.length === 0) {
      setByProp({})
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    Promise.all(
      properties.map((p) =>
        rentDashboardApi.listMaintenance(p.id)
          .then((items) => ({ id: p.id, items, ok: true as const }))
          .catch((err) => ({
            id: p.id,
            items: [] as MaintenanceRequest[],
            ok: false as const,
            message: err instanceof Error ? err.message : 'Failed to load',
          }))
      )
    ).then((results) => {
      if (cancelled) return
      const map: Record<string, MaintenanceRequest[]> = {}
      const failures = results.filter((r) => !r.ok)
      results.forEach(({ id, items }) => { map[id] = items })
      setByProp(map)
      if (failures.length > 0) {
        setLoadError(failures[0]?.message ?? 'Could not load maintenance requests')
      }
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [propertyKey])

  const nameById = Object.fromEntries(properties.map((p) => [p.id, p.name]))
  const allRequests = properties.flatMap((p) =>
    (byProp[p.id] ?? []).map((r) => ({
      ...r,
      propName: r.propertyName || nameById[p.id] || p.name,
    }))
  ).sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())

  async function handleStatus(propId: string, reqId: string, status: string) {
    setUpdatingId(reqId)
    try {
      const updated = await rentDashboardApi.updateMaintenanceStatus(propId, reqId, status)
      setByProp((prev) => ({
        ...prev,
        [propId]: (prev[propId] ?? []).map((r) => r.id === reqId ? updated : r),
      }))
    } catch { /* silent */ }
    setUpdatingId(null)
  }

  const statusColor = (s: string) =>
    s === 'RESOLVED' ? '#059669' : s === 'IN_PROGRESS' ? '#2563eb' : s === 'OPEN' ? '#d97706' : '#6b7280'

  const statusLabel = (s: string) =>
    s === 'RESOLVED' ? 'Resolved' : s === 'IN_PROGRESS' ? 'In progress' : s === 'OPEN' ? 'Open' : s

  const fmtDate = (iso: string) => {
    try { return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) } catch { return iso }
  }

  if (loading) return (
    <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
      <DanceLoader label="Loading maintenance requests…" size={100} />
    </div>
  )

  if (allRequests.length === 0) {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-card" style={{ padding: '60px 20px', textAlign: 'center' }}>
        <Wrench size={32} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
        <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700 }}>No requests yet</p>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--muted-foreground)' }}>
          {loadError ?? 'Tenant maintenance requests will appear here.'}
        </p>
        <button
          type="button"
          onClick={() => {
            // Force reload by tweaking key via state bump through propertyKey dependency —
            // remount is simpler: clear and re-fetch.
            setLoading(true)
            setLoadError(null)
            Promise.all(
              properties.map((p) =>
                rentDashboardApi.listMaintenance(p.id)
                  .then((items) => ({ id: p.id, items, ok: true as const }))
                  .catch((err) => ({
                    id: p.id,
                    items: [] as MaintenanceRequest[],
                    ok: false as const,
                    message: err instanceof Error ? err.message : 'Failed to load',
                  }))
              )
            ).then((results) => {
              const map: Record<string, MaintenanceRequest[]> = {}
              const failures = results.filter((r) => !r.ok)
              results.forEach(({ id, items }) => { map[id] = items })
              setByProp(map)
              if (failures.length > 0) {
                setLoadError(failures[0]?.message ?? 'Could not load maintenance requests')
              }
            }).finally(() => setLoading(false))
          }}
          style={{ ...btnSecondaryStyle, fontSize: 12, padding: '6px 12px' }}
        >
          Refresh
        </button>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      {loadError && (
        <p className="scanny-error" style={{ margin: 0, padding: '10px 16px' }}>{loadError}</p>
      )}
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent border-b border-border">
            <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Issue</TableHead>
            <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Tenant</TableHead>
            <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Unit</TableHead>
            <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Property</TableHead>
            <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Submitted</TableHead>
            <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Status</TableHead>
            <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {allRequests.map((r) => {
            const col = statusColor(r.status)
            return (
              <TableRow key={r.id} className="border-b border-border hover:bg-muted/40">
                <TableCell className="pl-5 py-2.5">
                  <p className="text-sm font-medium text-foreground">{r.title}</p>
                  {r.description && <p className="text-xs text-muted-foreground mt-0.5" style={{ maxWidth: 220, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.description}</p>}
                </TableCell>
                <TableCell className="text-sm text-foreground">{r.tenantName || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-sm text-foreground">{r.unitNumber || <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="text-sm text-foreground">{r.propName}</TableCell>
                <TableCell className="text-sm text-foreground">{fmtDate(r.submittedAt)}</TableCell>
                <TableCell>
                  <span style={{ fontSize: 11, fontWeight: 700, color: col, background: `${col}18`, border: `1px solid ${col}33`, borderRadius: 5, padding: '2px 7px' }}>
                    {statusLabel(r.status)}
                  </span>
                </TableCell>
                <TableCell className="pr-5">
                  {r.status !== 'RESOLVED' && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      {r.status === 'OPEN' && (
                        <button
                          type="button"
                          disabled={updatingId === r.id}
                          onClick={() => void handleStatus(r.propertyId, r.id, 'IN_PROGRESS')}
                          style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5, border: '1px solid var(--border)', background: 'var(--muted)', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--foreground)' }}
                        >
                          Start
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingId === r.id}
                        onClick={() => void handleStatus(r.propertyId, r.id, 'RESOLVED')}
                        style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5, border: 'none', background: '#059669', color: '#fff', cursor: 'pointer', fontFamily: 'inherit' }}
                      >
                        {updatingId === r.id ? '…' : 'Resolve'}
                      </button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

// ── Main RentDashboard ────────────────────────────────────────────────────────

type SidebarTab = 'overview' | 'units' | 'tenants' | 'rent' | 'maintenance' | 'leases' | 'config'

function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 900)
  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth < 900)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return mobile
}

export default function RentDashboard({ onLogout }: { onLogout?: () => void }) {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('overview')
  const [selectedProperty, setSelectedProperty] = useState<{ id: string; role: string } | null>(null)
  const [activePropId, setActivePropId] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() => readDarkMode())
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem('scanny-rent-sidebar-collapsed') === '1' } catch { return false }
  })
  // Unit Floorplan Matrix: fullscreen overlay + filtering for large portfolios
  const [matrixFullscreen, setMatrixFullscreen] = useState(false)
  const [matrixFilter, setMatrixFilter] = useState<'all' | 'occupied' | 'vacant'>('all')
  const [matrixSearch, setMatrixSearch] = useState('')
  const [viewAllLocations, setViewAllLocations] = useState(false)
  const [viewAllDispatch, setViewAllDispatch] = useState(false)
  const [viewAllLeases, setViewAllLeases] = useState(false)
  // Fullscreen properties list pagination
  const [matrixFsPage, setMatrixFsPage] = useState(0)
  const [matrixFsPageSize, setMatrixFsPageSize] = useState(8)
  // Per-property pagination in fullscreen view (propertyId -> page number)
  const [propertyUnitPages, setPropertyUnitPages] = useState<Record<string, number>>({})
  // Single property fullscreen view
  const [singlePropertyView, setSinglePropertyView] = useState<string | null>(null)
  // Rent Roll donut chart hover state
  const [rentRollHoveredIdx, setRentRollHoveredIdx] = useState<number | null>(null)

  // Apply dark mode class whenever it changes
  useEffect(() => { applyDarkMode(darkMode) }, [darkMode])

  // Remember the sidebar collapse preference across reloads
  useEffect(() => {
    try { localStorage.setItem('scanny-rent-sidebar-collapsed', sidebarCollapsed ? '1' : '0') } catch { /* ignore */ }
  }, [sidebarCollapsed])

  // Press D to toggle dark mode (same as merchant app)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'd' && e.key !== 'D') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement ||
          t instanceof HTMLSelectElement || (t instanceof HTMLElement && t.isContentEditable)) return
      e.preventDefault()
      setDarkMode((prev) => { persistDarkMode(!prev); return !prev })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const [account, setAccount] = useState<RentAccount | null>(null)
  const [portfolio, setPortfolio] = useState<PortfolioEntry[]>([])
  const [dashboard, setDashboard] = useState<PropertyDashboard | null>(null)
  const [allDashboards, setAllDashboards] = useState<PropertyDashboard[]>([])
  const [dashLoading, setDashLoading] = useState(false)
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null)
  const [overviewAddTenant, setOverviewAddTenant] = useState<{
    propertyId: string
    unit: RentUnit
    currency: string
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notifyingUnitId, setNotifyingUnitId] = useState<string | null>(null)
  const [notifyFlash, setNotifyFlash] = useState<string | null>(null)
  const [maintenanceOpenCount, setMaintenanceOpenCount] = useState(0)

  const isMobile = useIsMobile()
  const handleMaintenanceOpenCount = useCallback((count: number) => {
    setMaintenanceOpenCount(count)
  }, [])

  const notifyTenant = useCallback(async (row: {
    propId: string
    propName: string
    propCur: string
    unit: RentUnit
    currentCharge: RentCharge | null
  }) => {
    const tenant = row.unit.activeTenant
    const charge = row.currentCharge
    if (!tenant || !charge) return

    const overdueDays = charge.dueDate ? daysUntil(charge.dueDate) : null
    const overdueLabel =
      overdueDays != null && overdueDays < 0
        ? `${Math.abs(overdueDays)} day${Math.abs(overdueDays) === 1 ? '' : 's'} overdue`
        : 'overdue'

    const message = [
      `Hi ${tenant.name},`,
      '',
      `This is a reminder that rent for Unit ${row.unit.unitNumber} at ${row.propName} is ${overdueLabel}.`,
      '',
      `Outstanding: ${money(charge.outstandingAmount, row.propCur)}`,
      `Due date: ${charge.dueDate.slice(0, 10)}`,
      '',
      'Please pay as soon as possible using your unit QR code or payment link.',
      '',
      `— ${row.propName}`,
    ].join('\n')

    setNotifyingUnitId(row.unit.id)
    setError(null)
    setNotifyFlash(null)
    try {
      await rentDashboardApi.createBroadcast(row.propId, {
        title: `Rent reminder · Unit ${row.unit.unitNumber}`,
        message,
        targetAudience: 'UNIT_IDS',
        targetUnitIds: [row.unit.id],
        channels: ['IN_APP', 'WHATSAPP'],
        priority: 'URGENT',
      })
      setNotifyFlash(row.unit.id)
      window.setTimeout(() => {
        setNotifyFlash((prev) => (prev === row.unit.id ? null : prev))
      }, 2500)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not notify tenant')
    } finally {
      setNotifyingUnitId(null)
    }
  }, [])

  // Load account + portfolio on mount
  useEffect(() => {
    let cancelled = false
    Promise.all([rentDashboardApi.getMe(), rentDashboardApi.getPortfolio()])
      .then(([acct, portf]) => {
        if (cancelled) return
        setAccount(acct)
        setPortfolio(portf)
        if (portf.length > 0 && !activePropId) {
          setActivePropId(portf[0].propertyId)
        }
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load dashboard')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load dashboard for the active overview property
  const loadDashboard = useCallback(async () => {
    if (!activePropId) {
      setDashboard(null)
      return
    }
    setDashLoading(true)
    try {
      const d = await rentDashboardApi.getPropertyDashboard(activePropId)
      setDashboard(d)
      // Keep allDashboards in sync: replace or insert the freshly-loaded entry
      // so the Tenants/Rent/Leases tabs don't stale-read old data.
      setAllDashboards((prev) => {
        const idx = prev.findIndex((x) => x.property.id === d.property.id)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = d
          return next
        }
        // Add new dashboard if not found
        return [...prev, d]
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load property overview')
    } finally {
      setDashLoading(false)
    }
  }, [activePropId])

  // Load all property dashboards for the unit map (full unit lists).
  // Search / occupancy filtering is done client-side in the matrix so it stays
  // instant and doesn't race with the active-property load.
  const loadAllDashboards = useCallback(async () => {
    if (portfolio.length === 0) return
    try {
      const loaded = await Promise.all(
        portfolio.map((p) => rentDashboardApi.getPropertyDashboard(p.propertyId)),
      )
      setAllDashboards(loaded)
    } catch {
      // non-fatal
    }
  }, [portfolio])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    void loadAllDashboards()
  }, [loadAllDashboards])

  // Keep the Maintenance sidebar badge up to date even when that tab isn't open.
  useEffect(() => {
    if (portfolio.length === 0) {
      setMaintenanceOpenCount(0)
      return
    }
    let cancelled = false
    Promise.all(
      portfolio.map((p) =>
        rentDashboardApi.listMaintenance(p.propertyId)
          .then((items) => items)
          .catch(() => [] as MaintenanceRequest[]),
      ),
    ).then((lists) => {
      if (cancelled) return
      setMaintenanceOpenCount(
        lists.reduce((sum, items) => sum + items.filter((r) => isOpenMaintenance(r.status)).length, 0),
      )
    })
    return () => { cancelled = true }
  }, [portfolio])

  // Reset per-property unit pages when matrix filters change
  useEffect(() => {
    setPropertyUnitPages({})
    setMatrixFsPage(0)
  }, [matrixSearch, matrixFilter])

  function handleCreatedProperty(property: RentProperty) {
    setShowAdd(false)
    // Reload portfolio and select the new property
    rentDashboardApi
      .getPortfolio()
      .then((portf) => {
        setPortfolio(portf)
        setActivePropId(property.id)
        setSidebarTab('overview')
      })
      .catch(() => {})
  }

  function handleLogout() {
    sessionStorage.removeItem('scanny-rent-authenticated')
    sessionStorage.removeItem('scanny-rent-login-intent')
    if (onLogout) {
      onLogout()
    } else {
      // Fallback: end SSO session and return to public landing.
      void logoutRentManager(window.location.origin + '/')
    }
  }

  // ── Tab data — computed at component level so hooks are always called ─────
  // Use allDashboards when loaded; fall back to single dashboard; empty array when nothing yet.
  const tabDashboards = allDashboards.length > 0 ? allDashboards : (dashboard ? [dashboard] : [])

  const tenantRows = tabDashboards.flatMap((pd) =>
    pd.units.filter((r) => r.unit.activeTenant != null)
      .map((r) => ({ ...r, propertyName: pd.property.name, currency: pd.property.currency }))
  )

  const rentStatusOrder = ['OVERDUE', 'UNPAID', 'PARTIAL', 'PAID', 'WAIVED']
  const rentRows = tabDashboards.flatMap((pd) =>
    pd.units.filter((r) => r.unit.activeTenant != null && r.currentCharge != null)
      .map((r) => ({ ...r, propertyName: pd.property.name, currency: pd.property.currency }))
  ).sort((a, b) => rentStatusOrder.indexOf(a.currentCharge!.status) - rentStatusOrder.indexOf(b.currentCharge!.status))

  const leaseRows = tabDashboards.flatMap((pd) =>
    pd.units.filter((r) => r.unit.activeTenant != null).map((r) => {
      const t = r.unit.activeTenant!
      const daysLeft = t.leaseEnd ? Math.ceil((new Date(t.leaseEnd).getTime() - Date.now()) / 86400000) : null
      return { unit: r.unit, tenant: t, daysLeft, propertyName: pd.property.name }
    })
  ).sort((a, b) => {
    if (a.daysLeft === null && b.daysLeft === null) return 0
    if (a.daysLeft === null) return 1
    if (b.daysLeft === null) return -1
    return a.daysLeft - b.daysLeft
  })

  const tenantPg = usePagination(tenantRows, { initialPageSize: 20, resetKey: tabDashboards.length })
  const rentPg = usePagination(rentRows, { initialPageSize: 20, resetKey: tabDashboards.length })
  const leasePg = usePagination(leaseRows, { initialPageSize: 20, resetKey: tabDashboards.length })

  const navItems: { key: SidebarTab; label: string; icon: typeof LayoutGrid | null; badge?: number }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutGrid },
    { key: 'units', label: 'Properties', icon: Building2, badge: portfolio.length },
    { key: 'tenants', label: 'Tenants', icon: Users },
    { key: 'rent', label: 'Rent', icon: Wallet },
    { key: 'maintenance', label: 'Maintenance', icon: Wrench, badge: maintenanceOpenCount },
    { key: 'leases', label: 'Leases', icon: FileText },
    { key: 'config', label: 'Config', icon: SlidersHorizontal },
  ]

  // ── Sidebar ──────────────────────────────────────────────────────────────

  const collapsed = sidebarCollapsed

  const sidebarContent = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Koddly brand + collapse toggle */}
      <div
        style={{
          padding: collapsed ? '14px 8px 0' : '18px 18px 0',
          borderBottom: '1px solid var(--sidebar-border)',
          paddingBottom: 14,
          display: 'flex',
          flexDirection: collapsed ? 'column' : 'row',
          alignItems: 'center',
          gap: collapsed ? 8 : 9,
        }}
      >
        <img src="/koddlylogo3.png" alt="Koddly" width={26} height={26} style={{ borderRadius: 6, flexShrink: 0 }} />
        {!collapsed && (
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ fontSize: 15, fontWeight: 800, color: 'var(--sidebar-foreground)', display: 'block', lineHeight: 1.2 }}>Koddly</strong>
            <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--muted-foreground)', display: 'block' }}>Property Management</span>
          </div>
        )}
        <button
          type="button"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={() => setSidebarCollapsed((c) => !c)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: 7,
            border: '1px solid var(--sidebar-border)',
            background: 'var(--sidebar-accent)',
            color: 'var(--sidebar-foreground)',
            cursor: 'pointer',
            fontFamily: 'inherit',
            flexShrink: 0,
          }}
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>
      {/* Nav */}
      <nav style={{ flex: 1, padding: collapsed ? '4px 4px' : '4px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
        {navItems.map((item) => {
          const active = sidebarTab === item.key
          const Icon = item.icon
          return (
            <button
              key={item.key}
              type="button"
              title={collapsed ? item.label : undefined}
              onClick={() => {
                setSidebarTab(item.key)
                setSelectedProperty(null)
                setMobileNavOpen(false)
                setMatrixFullscreen(false)
                setSinglePropertyView(null)
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: collapsed ? 0 : 10,
                padding: collapsed ? '10px 0' : '10px 12px',
                borderRadius: 9,
                fontSize: 14,
                fontWeight: active ? 700 : 500,
                border: 'none',
                background: active ? 'var(--sidebar-accent)' : 'transparent',
                color: active ? 'var(--sidebar-primary)' : 'var(--sidebar-foreground)',
                cursor: 'pointer',
                fontFamily: 'inherit',
                textAlign: 'left',
              }}
            >
              {Icon ? <Icon size={18} /> : <span style={{ width: 18, display: 'inline-block' }} />}
              {!collapsed && <span style={{ flex: 1 }}>{item.label}</span>}
              {!collapsed && item.badge != null && item.badge > 0 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '1px 7px',
                    borderRadius: 10,
                    background: active ? 'var(--sidebar-primary)' : 'var(--sidebar-accent)',
                    color: active ? 'var(--sidebar-primary-foreground)' : 'var(--muted-foreground)',
                  }}
                >
                  {item.badge}
                </span>
              )}
              {!collapsed && active && <ChevronRight size={16} />}
            </button>
          )
        })}
      </nav>

      {/* Account + logout */}
      <div style={{ borderTop: '1px solid var(--sidebar-border)', padding: collapsed ? '12px 4px' : '14px 18px' }}>
        <div style={{ display: 'flex', flexDirection: collapsed ? 'column' : 'row', alignItems: 'center', gap: collapsed ? 8 : 10, marginBottom: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'var(--sidebar-accent)',
              color: 'var(--sidebar-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 14,
              flexShrink: 0,
            }}
          >
            {(account?.name ?? '?').charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--sidebar-foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {account?.name ?? 'Account'}
              </p>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {account?.email ?? ''}
              </p>
            </div>
          )}
        </div>
        {/* Theme + Logout — combined split button */}
        <div style={{ display: 'flex', flexDirection: collapsed ? 'column' : 'row', borderRadius: 9, border: '1.5px solid var(--sidebar-border)', overflow: 'hidden' }}>
          <button
            type="button"
            title={darkMode ? 'Switch to light mode (D)' : 'Switch to dark mode (D)'}
            onClick={() => setDarkMode((prev) => { persistDarkMode(!prev); return !prev })}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: collapsed ? 0 : 7,
              padding: '14px 0',
              background: darkMode ? 'var(--sidebar-accent)' : 'transparent',
              color: 'var(--sidebar-foreground)',
              border: 'none',
              borderRight: collapsed ? 'none' : '1px solid var(--sidebar-border)',
              borderBottom: collapsed ? '1px solid var(--sidebar-border)' : 'none',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            {!collapsed && (darkMode ? ' Light' : ' Dark')}
          </button>
          <button
            type="button"
            title={collapsed ? 'Log out' : undefined}
            onClick={() => setShowLogoutConfirm(true)}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: collapsed ? 0 : 7,
              padding: '14px 0',
              background: 'transparent',
              color: 'var(--sidebar-foreground)',
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 700,
            }}
          >
            <LogOut size={16} />{!collapsed && ' Log out'}
          </button>
        </div>
      </div>
    </div>
  )

  // ── Overview rendering ──────────────────────────────────────────────────

  function renderOverview() {
    // ── Full page views for "View All" ──
    if (viewAllLocations) {
      const allD = allDashboards.length > 0 ? allDashboards : (dashboard ? [dashboard] : [])
      return (
        <div>
          <button type="button" onClick={() => setViewAllLocations(false)} className="scanny-back" style={{ marginBottom: 16 }}>
            ← Back to Overview
          </button>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>All Properties</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{allD.length} properties in your portfolio</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {allD.map((pd) => {
              const propOccPct = pd.totalUnits > 0 ? Math.round((pd.occupiedUnits / pd.totalUnits) * 100) : 0
              return (
                <div key={pd.property.id} style={{ padding: '20px', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{pd.property.name}</h3>
                    <span style={{ fontSize: 14, fontWeight: 700, color: propOccPct >= 90 ? 'var(--primary)' : 'var(--muted-foreground)' }}>
                      {propOccPct}%
                    </span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--muted-foreground)' }}>
                    {[pd.property.address, pd.property.city].filter(Boolean).join(', ') || 'No address'}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 8 }}>
                    <span style={{ color: 'var(--muted-foreground)' }}>{pd.occupiedUnits}/{pd.totalUnits} Units</span>
                    <span style={{ color: 'var(--muted-foreground)' }}>{propOccPct}% occupied</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', marginBottom: 12 }}>
                    <div style={{ height: '100%', width: `${propOccPct}%`, background: 'var(--primary)', borderRadius: 99 }} />
                  </div>
                  <button
                    type="button"
                    onClick={() => { 
                      setViewAllLocations(false)
                      setSidebarTab('units')
                      setSelectedProperty({ id: pd.property.id, role: 'OWNER' })
                    }}
                    style={{ ...btnPrimaryStyle, width: '100%', padding: '8px 16px', fontSize: 13 }}
                  >
                    View Details
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    if (viewAllDispatch) {
      const allD = allDashboards.length > 0 ? allDashboards : (dashboard ? [dashboard] : [])
      const overdueItems = allD.flatMap((pd) =>
        pd.units.filter((r) => r.currentCharge && (r.currentCharge.status === 'OVERDUE' || r.currentCharge.status === 'UNPAID') && r.unit.activeTenant)
          .map((r) => ({ ...r, propId: pd.property.id, propName: pd.property.name, propCur: pd.property.currency }))
      )
      return (
        <div>
          <button type="button" onClick={() => setViewAllDispatch(false)} className="scanny-back" style={{ marginBottom: 16 }}>
            ← Back to Overview
          </button>
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <AlertTriangle size={22} color="oklch(0.55 0.18 30)" />
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Urgent Dispatch Queue</h1>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>{overdueItems.length} overdue payments requiring attention</p>
          </div>
          {overdueItems.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)' }}>
              <CheckCircle2 size={48} style={{ color: 'var(--primary)', marginBottom: 16 }} />
              <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>All clear — no action needed!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {overdueItems.map((row) => (
                <div key={`ov-${row.unit.id}`} style={{ padding: '20px 24px', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#dc2626', flexShrink: 0 }} />
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, flex: 1 }}>
                      {row.unit.activeTenant?.name}
                    </h3>
                    <span style={{ fontSize: 11, fontWeight: 700, background: '#dc2626', color: '#fff', borderRadius: 6, padding: '3px 10px' }}>OVERDUE</span>
                  </div>
                  <div style={{ paddingLeft: 20, marginBottom: 12 }}>
                    <p style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800, color: '#dc2626' }}>
                      {money(row.currentCharge!.outstandingAmount, row.propCur)}
                    </p>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
                      Unit {row.unit.unitNumber} · {row.propName}
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
                      Overdue {row.currentCharge?.dueDate ? `${daysUntil(row.currentCharge.dueDate) != null ? Math.abs(daysUntil(row.currentCharge.dueDate)!) : ''} days` : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 10, paddingLeft: 20 }}>
                    <button
                      type="button"
                      disabled={notifyingUnitId === row.unit.id}
                      onClick={() => void notifyTenant(row)}
                      style={{
                        ...btnPrimaryStyle,
                        fontSize: 13,
                        padding: '8px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        opacity: notifyingUnitId === row.unit.id ? 0.7 : 1,
                      }}
                    >
                      <Megaphone size={15} />
                      {notifyingUnitId === row.unit.id
                        ? 'Sending…'
                        : notifyFlash === row.unit.id
                          ? 'Notified'
                          : 'Notify Tenant'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )
    }

    if (viewAllLeases) {
      const allD = allDashboards.length > 0 ? allDashboards : (dashboard ? [dashboard] : [])
      const leaseExpiryItems = allD.flatMap((pd) =>
        pd.units.filter((r) => {
          const t = r.unit.activeTenant; if (!t || !t.leaseEnd) return false
          const days = daysUntil(t.leaseEnd); return days != null && days >= 0 && days <= 60
        }).map((r) => ({ ...r, propId: pd.property.id, propName: pd.property.name, propCur: pd.property.currency }))
      )
      return (
        <div>
          <button type="button" onClick={() => setViewAllLeases(false)} className="scanny-back" style={{ marginBottom: 16 }}>
            ← Back to Overview
          </button>
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <CalendarDays size={22} color="var(--primary)" />
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Lease Expiration Pipeline</h1>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
              {leaseExpiryItems.length} leases expiring in the next 60 days
            </p>
          </div>
          {leaseExpiryItems.length === 0 ? (
            <div style={{ padding: '60px 20px', textAlign: 'center', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)' }}>
              <CheckCircle2 size={48} style={{ color: 'var(--primary)', marginBottom: 16 }} />
              <p style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>No leases expiring soon</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {leaseExpiryItems.map((row) => {
                const days = daysUntil(row.unit.activeTenant!.leaseEnd)!
                const isUrgent = days <= 14
                return (
                  <div key={row.unit.id} style={{ padding: '20px 24px', border: '1px solid var(--border)', borderRadius: 12, background: 'var(--card)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{row.unit.unitNumber}</h3>
                        <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>·</span>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>{row.unit.activeTenant!.name}</span>
                      </div>
                      <p style={{ margin: '0 0 4px', fontSize: 12, color: 'var(--muted-foreground)' }}>{row.propName}</p>
                      <p style={{ margin: 0, fontSize: 12, color: 'var(--muted-foreground)' }}>
                        Lease ends: {row.unit.activeTenant!.leaseEnd ? new Date(row.unit.activeTenant!.leaseEnd).toLocaleDateString() : '—'}
                      </p>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ margin: 0, fontSize: 32, fontWeight: 800, lineHeight: 1, color: isUrgent ? 'oklch(0.55 0.18 30)' : 'var(--foreground)' }}>
                        {days}
                      </p>
                      <p style={{ margin: '4px 0 0', fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)' }}>
                        {isUrgent ? 'URGENT' : 'DAYS LEFT'}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}>
                      <button type="button" style={{ ...btnPrimaryStyle, fontSize: 12, padding: '6px 16px', whiteSpace: 'nowrap' }}>Renewing</button>
                      <button type="button" style={{ ...btnSecondaryStyle, fontSize: 12, padding: '6px 16px', whiteSpace: 'nowrap' }}>Vacating</button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    // ── Normal overview page ──
    if (loading) return (
      <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
        <DanceLoader label="Loading your portfolio…" size={100} />
      </div>
    )
    if (error && !dashboard) return <p className="scanny-error" style={{ padding: 20 }}>{error}</p>
    if (!activePropId || portfolio.length === 0) {
      return (
        <div style={{ padding: '40px 20px', textAlign: 'center' }}>
          <Building2 size={36} style={{ opacity: 0.3, marginBottom: 12 }} />
          <p style={{ marginTop: 0, fontSize: 15 }}>No properties yet.</p>
          <button type="button" onClick={() => setShowAdd(true)} style={{ ...btnPrimaryStyle, marginTop: 16 }}>
            <Plus size={16} /> Add property
          </button>
        </div>
      )
    }
    if (dashLoading && !dashboard) return (
      <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
        <DanceLoader label="Loading overview…" size={100} />
      </div>
    )
    if (!dashboard) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted-foreground)' }}>No data.</div>

    const d = dashboard
    const currency = d.property.currency
    const allD = allDashboards.length > 0 ? allDashboards : [d]
    const totalUnitsAll = allD.reduce((s, pd) => s + pd.totalUnits, 0)
    const occupiedUnitsAll = allD.reduce((s, pd) => s + pd.occupiedUnits, 0)
    const vacantAll = totalUnitsAll - occupiedUnitsAll
    const occupancyPct = totalUnitsAll > 0 ? Math.round((occupiedUnitsAll / totalUnitsAll) * 100) : 0
    const collected = allD.reduce((s, pd) => s + pd.totalCollectedThisPeriod, 0)
    const expected = allD.reduce((s, pd) => s + pd.units.reduce((a, r) => a + (r.unit.activeTenant ? r.unit.monthlyAmount : 0), 0), 0)
    const overdueAmount = allD.reduce((s, pd) => s + pd.units.reduce((a, r) => a + (r.currentCharge?.status === 'OVERDUE' ? r.currentCharge.outstandingAmount : 0), 0), 0)
    const overdueTenantCount = allD.reduce((s, pd) => s + pd.units.filter((r) => r.currentCharge?.status === 'OVERDUE').length, 0)
    const overdueItems = allD.flatMap((pd) =>
      pd.units.filter((r) => r.currentCharge && (r.currentCharge.status === 'OVERDUE' || r.currentCharge.status === 'UNPAID') && r.unit.activeTenant)
        .map((r) => ({ ...r, propId: pd.property.id, propName: pd.property.name, propCur: pd.property.currency }))
    )
    const leaseExpiryItems = allD.flatMap((pd) =>
      pd.units.filter((r) => {
        const t = r.unit.activeTenant; if (!t || !t.leaseEnd) return false
        const days = daysUntil(t.leaseEnd); return days != null && days >= 0 && days <= 60
      }).map((r) => ({ ...r, propId: pd.property.id, propName: pd.property.name, propCur: pd.property.currency }))
    )
    const attentionCount = overdueItems.length
    const dashboardsToSearch = allDashboards.length > 0 ? allDashboards : [d]
    const selectedDash = dashboardsToSearch.find((pd) => pd.units.some((r) => r.unit.id === selectedUnitId)) ?? null
    const selectedRow = selectedDash?.units.find((r) => r.unit.id === selectedUnitId) ?? null

    function tileStatus(row: import('./types').UnitDashboardRow): 'paid' | 'late' | 'vacant' | 'ok' {
      if (!row.unit.activeTenant) return 'vacant'
      const s = row.currentCharge?.status
      if (s === 'OVERDUE' || s === 'UNPAID') return 'late'
      if (s === 'PAID' || s === 'WAIVED') return 'paid'
      return 'ok'
    }

    const tileStyles: Record<string, { bg: string; fg: string; border: string; tag?: string; tagBg?: string; tagFg?: string }> = {
      paid:   { bg: 'var(--primary)',       fg: 'var(--primary-foreground)', border: 'transparent' },
      late:   { bg: 'oklch(0.55 0.18 30)',  fg: '#fff', border: 'transparent', tag: 'LATE', tagBg: '#dc2626', tagFg: '#fff' },
      vacant: { bg: 'var(--muted)',          fg: 'var(--muted-foreground)',   border: 'var(--border)', tag: 'VACANT', tagBg: 'var(--muted)', tagFg: 'var(--muted-foreground)' },
      ok:     { bg: 'var(--primary)',       fg: 'var(--primary-foreground)', border: 'transparent' },
    }

    // ── Matrix helpers (shared by the inline card and the fullscreen overlay) ──

    function matchesMatrixQuery(row: UnitDashboardRow, propertyName: string, propertyCity: string) {
      const q = matrixSearch.trim().toLowerCase()
      if (!q) return true
      const unitNum = row.unit.unitNumber.toLowerCase()
      const tenant = row.unit.activeTenant?.name?.toLowerCase() ?? ''
      const phone = row.unit.activeTenant?.phone?.toLowerCase() ?? ''
      return (
        unitNum.includes(q) ||
        tenant.includes(q) ||
        phone.includes(q) ||
        propertyName.toLowerCase().includes(q) ||
        (propertyCity || '').toLowerCase().includes(q)
      )
    }

    function filterMatrixUnits(propDash: PropertyDashboard): UnitDashboardRow[] {
      const propName = propDash.property.name
      const propCity = propDash.property.city || ''
      const q = matrixSearch.trim().toLowerCase()
      const propertyHit = !!q && (
        propName.toLowerCase().includes(q) ||
        propCity.toLowerCase().includes(q)
      )
      return propDash.units.filter((row) => {
        if (matrixFilter === 'vacant' && row.unit.activeTenant) return false
        if (matrixFilter === 'occupied' && !row.unit.activeTenant) return false
        if (!q) return true
        // Property name/city match → keep units that pass occupancy filter
        if (propertyHit) return true
        return matchesMatrixQuery(row, propName, propCity)
      })
    }

    function openAssignTenant(propDash: PropertyDashboard, unit: RentUnit) {
      setOverviewAddTenant({
        propertyId: propDash.property.id,
        unit,
        currency: propDash.property.currency,
      })
    }

    function renderMatrixGroups(wide: boolean, paginate: boolean = false) {
      let anyShown = false
      const UNITS_PER_PAGE = 24 // 24 units per page in fullscreen
      const groups = allD.map((propDash) => {
        const propOccPct = propDash.totalUnits > 0 ? Math.round((propDash.occupiedUnits / propDash.totalUnits) * 100) : 0
        const allUnits = filterMatrixUnits(propDash)
        if (allUnits.length === 0) return null
        anyShown = true

        // Get current page for this property (default to 0)
        const currentPage = propertyUnitPages[propDash.property.id] || 0
        const totalPages = Math.max(1, Math.ceil(allUnits.length / UNITS_PER_PAGE))
        const safeCurrentPage = Math.min(currentPage, totalPages - 1)

        // Paginate units if in fullscreen view
        const units = paginate
          ? allUnits.slice(safeCurrentPage * UNITS_PER_PAGE, (safeCurrentPage + 1) * UNITS_PER_PAGE)
          : allUnits

        return (
          <div key={propDash.property.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Building2 size={13} color="var(--muted-foreground)" />
                <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {propDash.property.name}
                </span>
                <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>
                  · {allUnits.length} shown / {propDash.totalUnits} unit{propDash.totalUnits !== 1 ? 's' : ''}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: propOccPct >= 80 ? 'var(--primary)' : 'oklch(0.55 0.18 30)' }}>{propOccPct}% Occupancy</span>
                {paginate && totalPages > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      disabled={safeCurrentPage === 0}
                      onClick={() => setPropertyUnitPages(prev => ({ ...prev, [propDash.property.id]: Math.max(0, safeCurrentPage - 1) }))}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: 24, height: 24, borderRadius: 5,
                        border: '1px solid var(--border)', background: 'var(--card)',
                        cursor: safeCurrentPage === 0 ? 'not-allowed' : 'pointer',
                        opacity: safeCurrentPage === 0 ? 0.4 : 1,
                      }}
                    >
                      <ChevronLeft size={12} />
                    </button>
                    <span style={{ fontSize: 10, color: 'var(--muted-foreground)', minWidth: 70, textAlign: 'center' }}>
                      {safeCurrentPage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeCurrentPage >= totalPages - 1}
                      onClick={() => setPropertyUnitPages(prev => ({ ...prev, [propDash.property.id]: Math.min(totalPages - 1, safeCurrentPage + 1) }))}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        width: 24, height: 24, borderRadius: 5,
                        border: '1px solid var(--border)', background: 'var(--card)',
                        cursor: safeCurrentPage >= totalPages - 1 ? 'not-allowed' : 'pointer',
                        opacity: safeCurrentPage >= totalPages - 1 ? 0.4 : 1,
                      }}
                    >
                      <ChevronRight size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: wide ? 12 : 10 }}>
              {units.map((row) => {
                const status = tileStatus(row)
                const ts = tileStyles[status]
                const isSelected = selectedUnitId === row.unit.id
                const isVacant = !row.unit.activeTenant
                return (
                  <button
                    key={row.unit.id}
                    type="button"
                    onClick={() => {
                      if (isVacant) {
                        openAssignTenant(propDash, row.unit)
                        return
                      }
                      setSelectedUnitId(isSelected ? null : row.unit.id)
                    }}
                    className={isVacant ? 'vacant-unit-pulse' : ''}
                    style={{
                      padding: '8px 12px', borderRadius: 8, minWidth: wide ? 96 : 80,
                      background: isSelected ? 'var(--sidebar-primary)' : ts.bg,
                      color: isSelected ? 'var(--sidebar-primary-foreground)' : ts.fg,
                      border: isVacant ? undefined : `1.5px solid ${isSelected ? 'var(--sidebar-primary)' : ts.border}`,
                      cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 2 }}>
                      <span style={{ fontWeight: 800, fontSize: 13 }}>{row.unit.unitNumber}</span>
                      {ts.tag && <span style={{ fontSize: 9, fontWeight: 700, background: ts.tagBg, color: ts.tagFg, borderRadius: 3, padding: '1px 4px' }}>{ts.tag}</span>}
                    </div>
                    <div style={{ fontSize: 10, opacity: 0.9 }}>
                      {row.unit.activeTenant ? money(row.unit.monthlyAmount, propDash.property.currency) : 'Available'}
                    </div>
                    {row.unit.activeTenant && (
                      <div style={{ fontSize: 9, opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: wide ? 110 : 90 }}>
                        {row.unit.activeTenant.name}
                      </div>
                    )}
                    {status === 'vacant' && (
                      <div style={{ fontSize: 9, color: 'var(--primary)', marginTop: 1, fontWeight: 700 }}>+ Add tenant</div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })
      return (
        <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {groups}
          {!anyShown && (
            <p style={{ margin: 0, padding: '20px 0', textAlign: 'center', fontSize: 13, color: 'var(--muted-foreground)' }}>
              No units match your filters.
            </p>
          )}
        </div>
      )
    }

    function renderSelectedFooter() {
      if (!selectedRow || !selectedDash) return null
      const isVacant = !selectedRow.unit.activeTenant
      const goManage = () => {
        setMatrixFullscreen(false)
        setSidebarTab('units')
        setSelectedProperty({ id: selectedDash.property.id, role: portfolio.find((p) => p.propertyId === selectedDash.property.id)?.role ?? 'OWNER_MANAGER' })
      }
      return (
        <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', background: 'var(--muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 30, height: 30, borderRadius: 7, background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Home size={14} color="var(--primary-foreground)" />
            </div>
            <div>
              <p style={{ margin: 0, fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Selected Unit</p>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>{selectedRow.unit.unitNumber} · {selectedDash.property.name}</p>
              {isVacant && (
                <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--muted-foreground)' }}>Vacant</p>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div>
              <p style={{ margin: 0, fontSize: 9, color: 'var(--muted-foreground)' }}>Monthly rent</p>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--primary)' }}>{money(selectedRow.unit.monthlyAmount, selectedDash.property.currency)}</p>
            </div>
            {selectedRow.unit.activeTenant?.leaseEnd && (
              <div>
                <p style={{ margin: 0, fontSize: 9, color: 'var(--muted-foreground)' }}>Lease expires</p>
                <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: (daysUntil(selectedRow.unit.activeTenant.leaseEnd) ?? 99) <= 30 ? 'oklch(0.55 0.18 30)' : 'var(--foreground)' }}>
                  {selectedRow.unit.activeTenant.leaseEnd ? `in ${daysUntil(selectedRow.unit.activeTenant.leaseEnd)} days` : '—'}
                </p>
              </div>
            )}
            {isVacant ? (
              <button
                type="button"
                onClick={() => openAssignTenant(selectedDash, selectedRow.unit)}
                style={{ ...btnPrimaryStyle, fontSize: 11, padding: '5px 12px' }}
              >
                Assign tenant
              </button>
            ) : (
              <>
                <button type="button" onClick={goManage} style={{ ...btnSecondaryStyle, fontSize: 11, padding: '5px 12px' }}>
                  View Lease
                </button>
                <button type="button" onClick={goManage} style={{ ...btnPrimaryStyle, fontSize: 11, padding: '5px 12px' }}>
                  Manage
                </button>
              </>
            )}
          </div>
        </div>
      )
    }

    const now = new Date()
    const monthLabel = now.toLocaleDateString([], { month: 'long', year: 'numeric' })
    const buildingNames = allD.map((pd) => pd.property.name).join(', ')

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* ── Top bar ── */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>Portfolio Overview</h1>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', padding: '2px 8px', borderRadius: 4, background: 'oklch(0.55 0.18 30)', color: '#fff' }}>LIVE</span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
              {monthLabel} · {allD.length} building{allD.length !== 1 ? 's' : ''} · {totalUnitsAll} units total ({buildingNames})
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => rentDashboardApi.triggerCsvExport(d.property.id)} style={{ ...btnSecondaryStyle, fontSize: 12, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
              <FileText size={13} /> Export CSV
            </button>
          </div>
        </div>

        {/* ── Stat cards ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          {/* Gross Scheduled Rent */}
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Gross Scheduled Rent</span>
              <DollarSign size={14} color="var(--muted-foreground)" />
            </div>
            <p style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>{money(expected, currency)}</p>
            <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 11 }}>
              <div>
                <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 10 }}>Collected</p>
                <p style={{ margin: 0, fontWeight: 700, color: 'var(--primary)' }}>{money(collected, currency)}</p>
              </div>
              <div>
                <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 10 }}>Outstanding</p>
                <p style={{ margin: 0, fontWeight: 700 }}>{money(expected - collected, currency)}</p>
              </div>
            </div>
          </div>

          {/* Occupancy Performance */}
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Occupancy Performance</span>
              <Home size={14} color="var(--muted-foreground)" />
            </div>
            <p style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>{occupancyPct}%</p>
            <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', margin: '8px 0' }}>
              <div style={{ height: '100%', width: `${occupancyPct}%`, background: 'var(--primary)', borderRadius: 99 }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--muted-foreground)' }}>
              <span>{occupiedUnitsAll} Leased</span>
              <span>|</span>
              <span>1 Notice</span>
              <span>|</span>
              <span>{vacantAll} Vacant</span>
            </div>
          </div>

          {/* Arrears & Delinquency */}
          <div style={{ background: 'var(--card)', border: `1px solid ${overdueAmount > 0 ? 'oklch(0.55 0.18 30 / 0.5)' : 'var(--border)'}`, borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Arrears & Delinquency</span>
              <AlertTriangle size={14} color={overdueAmount > 0 ? 'oklch(0.55 0.18 30)' : 'var(--muted-foreground)'} />
            </div>
            <p style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em', color: overdueAmount > 0 ? 'oklch(0.55 0.18 30)' : 'inherit' }}>
              {money(overdueAmount, currency)}
            </p>
            <div style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 4 }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Delinquent Amount</span>
                <span style={{ fontWeight: 700 }}>{overdueTenantCount} Tenant{overdueTenantCount !== 1 ? 's' : ''}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Due Now</span>
                <span style={{ fontWeight: 700, color: 'oklch(0.55 0.18 30)' }}>{money(overdueAmount, currency)}</span>
              </div>
            </div>
          </div>

          {/* Service Orders */}
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Service Orders Queue</span>
              <Wrench size={14} color="var(--muted-foreground)" />
            </div>
            <p style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>7</p>
            <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 9, fontWeight: 700, background: '#dc2626', color: '#fff', borderRadius: 4, padding: '2px 6px' }}>2 Emergency / High</span>
              <span style={{ fontSize: 9, fontWeight: 700, background: 'var(--muted)', color: 'var(--muted-foreground)', borderRadius: 4, padding: '2px 6px' }}>5 Standard</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 10, color: 'var(--muted-foreground)' }}>Avg resolution: 14.2 hrs</p>
          </div>
        </div>

        {/* ── Main layout: Rent Roll + Matrix on top, action cards below ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* LEFT COLUMN */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* ── Rent Roll Pie Chart & Unit Floorplan Matrix Row ── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'start' }}>
              
              {/* Rent Roll & Payment Status Pie Chart */}
              <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>Rent Roll & Payment Ledger</p>
                  <p style={{ margin: 0, fontSize: 10, color: 'var(--muted-foreground)' }}>Real-time settlement status across all tenants</p>
                </div>
                <div style={{ flex: 1, padding: '20px', display: 'flex', alignItems: 'center' }}>
                  {(() => {
                    // Calculate actual payment status from data
                    const allUnitsWithTenants = allD.flatMap(pd => pd.units.filter(r => r.unit.activeTenant))
                    const paidCount = allUnitsWithTenants.filter(r => r.currentCharge?.status === 'PAID').length
                    const partialCount = allUnitsWithTenants.filter(r => r.currentCharge?.status === 'PARTIAL').length
                    const unpaidCount = allUnitsWithTenants.filter(r => r.currentCharge?.status === 'UNPAID').length
                    const overdueCount = allUnitsWithTenants.filter(r => r.currentCharge?.status === 'OVERDUE').length
                    const noChargeCount = allUnitsWithTenants.filter(r => !r.currentCharge).length
                    
                    const chartData = [
                      { name: 'Paid', value: paidCount, color: '#10b981' },
                      { name: 'Partial', value: partialCount, color: '#f59e0b' },
                      { name: 'Unpaid', value: unpaidCount, color: '#94a3b8' },
                      { name: 'Overdue', value: overdueCount, color: '#dc2626' },
                      { name: 'No Charge', value: noChargeCount, color: 'var(--muted-foreground)' },
                    ].filter(d => d.value > 0)

                    const total = paidCount + partialCount + unpaidCount + overdueCount + noChargeCount
                    const paidPct = total > 0 ? Math.round((paidCount / total) * 100) : 0

                    // Custom donut chart with hover - using component-level state
                    const SIZE = 160
                    const CX = SIZE / 2
                    const CY = SIZE / 2
                    const OUTER_R = 68
                    const INNER_R = 44

                    const segments = chartData.map((seg, i) => ({
                      ...seg,
                      i,
                      frac: seg.value / total,
                    }))

                    // Build arc angles
                    let cursor = 0
                    const arcs = segments.map((seg) => {
                      const start = cursor * 360
                      cursor += seg.frac
                      return { ...seg, start, end: cursor * 360 }
                    })

                    const active = rentRollHoveredIdx !== null ? arcs[rentRollHoveredIdx] : null
                    const centreLabel = active ? active.name : `${paidPct}%`
                    const centreValue = active ? active.value.toLocaleString() : total.toLocaleString()
                    const centreSub = active ? 'units' : 'total units'

                    function polarToXY(angleDeg: number, r: number, cx: number, cy: number) {
                      const rad = ((angleDeg - 90) * Math.PI) / 180
                      return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
                    }

                    function arcPath(
                      startDeg: number,
                      endDeg: number,
                      outerR: number,
                      innerR: number,
                      cx: number,
                      cy: number,
                    ): string {
                      const GAP = 2
                      const s = startDeg + GAP / 2
                      const e = endDeg - GAP / 2
                      if (e - s <= 0) return ''
                      const largeArc = e - s > 180 ? 1 : 0
                      const o1 = polarToXY(s, outerR, cx, cy)
                      const o2 = polarToXY(e, outerR, cx, cy)
                      const i1 = polarToXY(e, innerR, cx, cy)
                      const i2 = polarToXY(s, innerR, cx, cy)
                      return [
                        `M ${o1.x} ${o1.y}`,
                        `A ${outerR} ${outerR} 0 ${largeArc} 1 ${o2.x} ${o2.y}`,
                        `L ${i1.x} ${i1.y}`,
                        `A ${innerR} ${innerR} 0 ${largeArc} 0 ${i2.x} ${i2.y}`,
                        'Z',
                      ].join(' ')
                    }

                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', width: '100%' }}>
                        {/* Donut */}
                        <div style={{ position: 'relative', flexShrink: 0 }}>
                          <svg
                            width={SIZE}
                            height={SIZE}
                            viewBox={`0 0 ${SIZE} ${SIZE}`}
                            style={{ display: 'block', overflow: 'visible' }}
                            role="img"
                            aria-label="Payment status donut chart"
                          >
                            {arcs.map((seg) => {
                              const isHovered = rentRollHoveredIdx === seg.i
                              const isAny = rentRollHoveredIdx !== null
                              return (
                                <path
                                  key={seg.name}
                                  d={arcPath(seg.start, seg.end, OUTER_R, INNER_R, CX, CY)}
                                  fill={seg.color}
                                  opacity={isAny && !isHovered ? 0.4 : 1}
                                  style={{
                                    transformOrigin: `${CX}px ${CY}px`,
                                    transform: `scale(${isHovered ? 1.05 : 1})`,
                                    transition: 'opacity 0.15s, transform 0.15s',
                                    cursor: 'pointer',
                                  }}
                                  onPointerEnter={() => setRentRollHoveredIdx(seg.i)}
                                  onPointerLeave={() => setRentRollHoveredIdx(null)}
                                >
                                  <title>
                                    {seg.name}: {seg.value.toLocaleString()} units
                                  </title>
                                </path>
                              )
                            })}

                            {/* Centre text */}
                            <text
                              x={CX}
                              y={CY - 10}
                              textAnchor="middle"
                              fontSize="8"
                              fill="var(--muted-foreground)"
                              fontFamily="'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
                              fontWeight="500"
                            >
                              {centreLabel}
                            </text>
                            <text
                              x={CX}
                              y={CY + 6}
                              textAnchor="middle"
                              fontSize="13"
                              fill="var(--foreground)"
                              fontFamily="'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
                              fontWeight="700"
                            >
                              {centreValue}
                            </text>
                            <text
                              x={CX}
                              y={CY + 18}
                              textAnchor="middle"
                              fontSize="7"
                              fill="var(--muted-foreground)"
                              fontFamily="'Outfit Variable', ui-sans-serif, system-ui, sans-serif"
                            >
                              {centreSub}
                            </text>
                          </svg>
                        </div>

                        {/* Legend + stats */}
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {arcs.map((seg) => {
                            const isHovered = rentRollHoveredIdx === seg.i
                            return (
                              <div
                                key={seg.name}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 8,
                                  padding: '4px 6px',
                                  borderRadius: 7,
                                  background: isHovered ? 'var(--muted)' : 'transparent',
                                  cursor: 'pointer',
                                  transition: 'background 0.12s',
                                }}
                                onPointerEnter={() => setRentRollHoveredIdx(seg.i)}
                                onPointerLeave={() => setRentRollHoveredIdx(null)}
                              >
                                <span
                                  style={{
                                    width: 9,
                                    height: 9,
                                    borderRadius: 3,
                                    background: seg.color,
                                    flexShrink: 0,
                                    opacity: rentRollHoveredIdx !== null && !isHovered ? 0.4 : 1,
                                    transition: 'opacity 0.15s',
                                  }}
                                />
                                <span
                                  style={{
                                    fontSize: 12,
                                    color: isHovered ? 'var(--foreground)' : 'var(--muted-foreground)',
                                    fontWeight: isHovered ? 600 : 400,
                                    transition: 'color 0.12s',
                                    flex: 1,
                                  }}
                                >
                                  {seg.name}
                                </span>
                                <span
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 700,
                                    color: isHovered ? seg.color : 'var(--foreground)',
                                    fontVariantNumeric: 'tabular-nums',
                                    transition: 'color 0.12s',
                                  }}
                                >
                                  {seg.value.toLocaleString()}
                                </span>
                              </div>
                            )
                          })}

                          {/* Payment rate bar */}
                          <div style={{ marginTop: 4, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 500,
                                  color: 'var(--muted-foreground)',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.08em',
                                }}
                              >
                                Payment rate
                              </span>
                              <span style={{ fontSize: 11, fontWeight: 700, color: '#10b981' }}>{paidPct}%</span>
                            </div>
                            <div
                              style={{
                                height: 5,
                                background: 'var(--muted)',
                                borderRadius: 3,
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${paidPct}%`,
                                  height: '100%',
                                  background: '#10b981',
                                  borderRadius: 3,
                                  transition: 'width 0.6s cubic-bezier(0.4,0,0.2,1)',
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </div>

            {/* ── Unit Floorplan Matrix ── */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 26, height: 26, borderRadius: 6, background: 'oklch(0.55 0.14 150 / 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <LayoutGrid size={14} color="var(--primary)" />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>Unit Floorplan Matrix</p>
                  <p style={{ margin: 0, fontSize: 10, color: 'var(--muted-foreground)' }}>Active telemetry by building and allocation status</p>
                </div>
              </div>
              <button
                type="button"
                title="Open matrix fullscreen"
                aria-label="Open matrix fullscreen"
                onClick={() => { setMatrixFullscreen(true); setMatrixFsPage(0) }}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 30, height: 30, borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
                  border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--foreground)',
                }}
              >
                <Maximize2 size={14} />
              </button>
            </div>

            {/* Property groups — show latest 3 properties, max 6 units each */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
              {(() => {
                const latestThree = allD.slice(0, 3)
                const OVERVIEW_UNITS_LIMIT = 6
                return latestThree.map((propDash) => {
                  const propOccPct = propDash.totalUnits > 0 ? Math.round((propDash.occupiedUnits / propDash.totalUnits) * 100) : 0
                  const allUnits = propDash.units  // Backend already filtered
                  const displayUnits = allUnits.slice(0, OVERVIEW_UNITS_LIMIT)
                  const hasMore = allUnits.length > OVERVIEW_UNITS_LIMIT
                  
                  return (
                    <div key={propDash.property.id} style={{ marginBottom: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Building2 size={13} color="var(--muted-foreground)" />
                          <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            {propDash.property.name}
                          </span>
                          <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>· {allUnits.length}/{propDash.totalUnits} unit{propDash.totalUnits !== 1 ? 's' : ''}</span>
                        </div>
                        <span style={{ fontSize: 10, fontWeight: 700, color: propOccPct >= 80 ? 'var(--primary)' : 'oklch(0.55 0.18 30)' }}>{propOccPct}% Occupancy</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                        {displayUnits.map((row) => {
                          const status = tileStatus(row)
                          const ts = tileStyles[status]
                          const isSelected = selectedUnitId === row.unit.id
                          const isVacant = !row.unit.activeTenant
                          return (
                            <button
                              key={row.unit.id}
                              type="button"
                              onClick={() => {
                                if (isVacant) {
                                  openAssignTenant(propDash, row.unit)
                                  return
                                }
                                setSelectedUnitId(isSelected ? null : row.unit.id)
                              }}
                              className={isVacant ? 'vacant-unit-pulse' : ''}
                              style={{
                                padding: '8px 12px', borderRadius: 8, minWidth: 80,
                                background: isSelected ? 'var(--sidebar-primary)' : ts.bg,
                                color: isSelected ? 'var(--sidebar-primary-foreground)' : ts.fg,
                                border: isVacant ? undefined : `1.5px solid ${isSelected ? 'var(--sidebar-primary)' : ts.border}`,
                                cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 2 }}>
                                <span style={{ fontWeight: 800, fontSize: 13 }}>{row.unit.unitNumber}</span>
                                {ts.tag && <span style={{ fontSize: 9, fontWeight: 700, background: ts.tagBg, color: ts.tagFg, borderRadius: 3, padding: '1px 4px' }}>{ts.tag}</span>}
                              </div>
                              {row.unit.activeTenant && (
                                <p style={{ margin: 0, fontSize: 9, opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {row.unit.activeTenant.name}
                                </p>
                              )}
                              {isVacant && (
                                <div style={{ fontSize: 9, color: 'var(--primary)', marginTop: 1, fontWeight: 700 }}>+ Add tenant</div>
                              )}
                            </button>
                          )
                        })}
                        {hasMore && (
                          <button
                            type="button"
                            onClick={() => setSinglePropertyView(propDash.property.id)}
                            style={{
                              padding: '8px 12px', borderRadius: 8, minWidth: 80,
                              background: 'var(--muted)',
                              color: 'var(--primary)',
                              border: '1.5px dashed var(--primary)',
                              cursor: 'pointer', fontFamily: 'inherit', textAlign: 'center',
                              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                              fontWeight: 700, fontSize: 11,
                            }}
                          >
                            <Maximize2 size={12} />
                            +{allUnits.length - OVERVIEW_UNITS_LIMIT} more
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              })()}
            </div>

            {/* View All Button Footer */}
            {allD.length > 3 && (
              <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  onClick={() => { setMatrixFullscreen(true); setMatrixFsPage(0) }}
                  style={{
                    width: '100%',
                    padding: '10px 16px',
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 700,
                    border: '1.5px solid var(--border)',
                    background: 'var(--card)',
                    color: 'var(--foreground)',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  View All Properties ({allD.length})
                  <Maximize2 size={14} />
                </button>
              </div>
            )}

            {/* Selected unit footer bar */}
            {renderSelectedFooter()}
          </div>
          {/* end Unit Floorplan Matrix card */}

            </div>
            {/* end Rent Roll & Matrix row */}

          </div>
          {/* end LEFT COLUMN */}

          {/* ── Bottom row: Location Breakdown, Urgent Dispatch, Lease Pipeline ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* ── Location Breakdown ── */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Building2 size={14} color="var(--primary)" />
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Location Breakdown</span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--muted-foreground)' }}>{allD.length} PROPERTIES</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {allD.slice(0, 4).map((pd) => {
                  const propOccPct = pd.totalUnits > 0 ? Math.round((pd.occupiedUnits / pd.totalUnits) * 100) : 0
                  return (
                    <div key={pd.property.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{pd.property.name}</p>
                        <span style={{ fontSize: 11, fontWeight: 700, color: propOccPct >= 90 ? 'var(--primary)' : 'var(--muted-foreground)' }}>
                          {propOccPct}%
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                        <span style={{ color: 'var(--muted-foreground)' }}>{pd.occupiedUnits}/{pd.totalUnits} Units ({propOccPct}% occupied)</span>
                      </div>
                      <div style={{ height: 4, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${propOccPct}%`, background: 'var(--primary)', borderRadius: 99 }} />
                      </div>
                    </div>
                  )
                })}
              </div>
              {allD.length > 4 && (
                <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{allD.length} total properties</span>
                  <button type="button" onClick={() => setViewAllLocations(true)} style={{ ...btnSecondaryStyle, fontSize: 11, padding: '4px 12px' }}>View All →</button>
                </div>
              )}
            </div>

            {/* Urgent Dispatch Queue */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertTriangle size={14} color="oklch(0.55 0.18 30)" />
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Urgent Dispatch Queue</span>
                </div>
                {attentionCount > 0 && (
                  <span style={{ fontSize: 10, fontWeight: 700, background: 'oklch(0.55 0.18 30)', color: '#fff', borderRadius: 4, padding: '3px 10px' }}>
                    {attentionCount} Overdue
                  </span>
                )}
              </div>
              {attentionCount === 0 ? (
                <p style={{ padding: '24px 20px', margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>All clear — no action needed.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {overdueItems.slice(0, 4).map((row) => (
                    <div key={`ov-${row.unit.id}`} style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#dc2626', flexShrink: 0, display: 'inline-block' }} />
                        <p style={{ margin: 0, fontSize: 14, fontWeight: 700, flex: 1 }}>
                          {row.unit.activeTenant?.name} owes {money(row.currentCharge!.outstandingAmount, row.propCur)}
                        </p>
                        <span style={{ fontSize: 10, fontWeight: 700, background: '#dc2626', color: '#fff', borderRadius: 4, padding: '2px 7px', flexShrink: 0 }}>OVERDUE</span>
                      </div>
                      <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--muted-foreground)', paddingLeft: 16 }}>
                        Unit {row.unit.unitNumber} ({row.propName}) · Rent overdue {row.currentCharge?.dueDate ? `${daysUntil(row.currentCharge.dueDate) != null ? Math.abs(daysUntil(row.currentCharge.dueDate)!) : ''} days` : ''}
                      </p>
                      <div style={{ display: 'flex', gap: 8, paddingLeft: 16 }}>
                        <button
                          type="button"
                          disabled={notifyingUnitId === row.unit.id}
                          onClick={() => void notifyTenant(row)}
                          style={{
                            ...btnPrimaryStyle,
                            fontSize: 12,
                            padding: '6px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            opacity: notifyingUnitId === row.unit.id ? 0.7 : 1,
                          }}
                        >
                          <Megaphone size={13} />
                          {notifyingUnitId === row.unit.id
                            ? 'Sending…'
                            : notifyFlash === row.unit.id
                              ? 'Notified'
                              : 'Notify Tenant'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {overdueItems.length > 4 && (
                <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{overdueItems.length} overdue</span>
                  <button type="button" onClick={() => setViewAllDispatch(true)} style={{ ...btnSecondaryStyle, fontSize: 11, padding: '4px 12px' }}>View All →</button>
                </div>
              )}
            </div>

            {/* ── Lease Expiration Pipeline ── */}
            <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CalendarDays size={14} color="var(--primary)" />
                  <span style={{ fontSize: 14, fontWeight: 700 }}>Lease Expiration Pipeline</span>
                </div>
                <span style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>NEXT 60 DAYS</span>
              </div>
              <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                {leaseExpiryItems.length === 0 ? (
                  <p style={{ padding: '24px 20px', margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>No leases expiring soon.</p>
                ) : (
                  leaseExpiryItems.slice(0, 4).map((row) => {
                    const days = daysUntil(row.unit.activeTenant!.leaseEnd)!
                    const isUrgent = days <= 14
                    return (
                      <div key={row.unit.id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <span style={{ fontSize: 12, fontWeight: 800 }}>{row.unit.unitNumber}</span>
                            <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>·</span>
                            <span style={{ fontSize: 11, fontWeight: 600 }}>{row.unit.activeTenant!.name}</span>
                          </div>
                          <p style={{ margin: 0, fontSize: 10, color: 'var(--muted-foreground)' }}>{row.propName}</p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: isUrgent ? 'oklch(0.55 0.18 30)' : 'var(--foreground)' }}>
                            {days}d
                          </p>
                          <p style={{ margin: 0, fontSize: 9, color: 'var(--muted-foreground)' }}>{isUrgent ? 'Urgent' : 'Upcoming'}</p>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button type="button" style={{ ...btnSecondaryStyle, fontSize: 10, padding: '4px 10px' }}>Renewing</button>
                          <button type="button" style={{ ...btnSecondaryStyle, fontSize: 10, padding: '4px 10px' }}>Vacating</button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
              {leaseExpiryItems.length > 0 && (
                <div style={{ padding: '10px 16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{leaseExpiryItems.length} leases expiring</span>
                  {leaseExpiryItems.length > 4 && (
                    <button type="button" onClick={() => setViewAllLeases(true)} style={{ ...btnSecondaryStyle, fontSize: 11, padding: '4px 12px' }}>View All →</button>
                  )}
                </div>
              )}
            </div>

          </div>

        </div>

        {/* ── Single Property Fullscreen View ── */}
        {singlePropertyView && (() => {
          const propDash = allD.find(pd => pd.property.id === singlePropertyView)
          if (!propDash) return null
          
          const propOccPct = propDash.totalUnits > 0 ? Math.round((propDash.occupiedUnits / propDash.totalUnits) * 100) : 0
          const allUnits = filterMatrixUnits(propDash)
          
          // Pagination
          const UNITS_PER_PAGE = 24
          const currentPage = propertyUnitPages[propDash.property.id] || 0
          const totalPages = Math.max(1, Math.ceil(allUnits.length / UNITS_PER_PAGE))
          const safeCurrentPage = Math.min(currentPage, totalPages - 1)
          const displayUnits = allUnits.slice(safeCurrentPage * UNITS_PER_PAGE, (safeCurrentPage + 1) * UNITS_PER_PAGE)
          
          return (
            <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'var(--background)', display: 'flex', flexDirection: 'column' }}>
              {/* Header */}
              <div style={{ padding: '14px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, background: 'var(--card)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: 'oklch(0.55 0.14 150 / 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Building2 size={15} color="var(--primary)" />
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>{propDash.property.name}</p>
                    <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>
                      {allUnits.length} units · {propDash.occupiedUnits} occupied · {propDash.totalUnits - propDash.occupiedUnits} vacant · {propOccPct}% occupancy
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setSinglePropertyView(null); setPropertyUnitPages(prev => ({ ...prev, [propDash.property.id]: 0 })) }}
                  style={{ ...btnSecondaryStyle, padding: '8px 14px' }}
                >
                  <X size={15} /> Close
                </button>
              </div>

              {/* Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
                <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
                  <div style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                      {displayUnits.map((row) => {
                        const status = tileStatus(row)
                        const ts = tileStyles[status]
                        const isSelected = selectedUnitId === row.unit.id
                        const isVacant = !row.unit.activeTenant
                        return (
                          <button
                            key={row.unit.id}
                            type="button"
                            onClick={() => {
                              if (isVacant) {
                                openAssignTenant(propDash, row.unit)
                                return
                              }
                              setSelectedUnitId(isSelected ? null : row.unit.id)
                            }}
                            className={isVacant ? 'vacant-unit-pulse' : ''}
                            style={{
                              padding: '8px 12px', borderRadius: 8, minWidth: 96,
                              background: isSelected ? 'var(--sidebar-primary)' : ts.bg,
                              color: isSelected ? 'var(--sidebar-primary-foreground)' : ts.fg,
                              border: isVacant ? undefined : `1.5px solid ${isSelected ? 'var(--sidebar-primary)' : ts.border}`,
                              cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginBottom: 2 }}>
                              <span style={{ fontWeight: 800, fontSize: 13 }}>{row.unit.unitNumber}</span>
                              {ts.tag && <span style={{ fontSize: 9, fontWeight: 700, background: ts.tagBg, color: ts.tagFg, borderRadius: 3, padding: '1px 4px' }}>{ts.tag}</span>}
                            </div>
                            <div style={{ fontSize: 10, opacity: 0.9 }}>
                              {row.unit.activeTenant ? money(row.unit.monthlyAmount, propDash.property.currency) : 'Available'}
                            </div>
                            {row.unit.activeTenant && <div style={{ fontSize: 9, opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 110 }}>{row.unit.activeTenant.name}</div>}
                            {status === 'vacant' && (
                              <div style={{ fontSize: 9, color: 'var(--primary)', marginTop: 1, fontWeight: 700 }}>+ Add tenant</div>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  
                  {/* Pagination footer */}
                  {totalPages > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--muted-foreground)' }}>
                      <span>{safeCurrentPage * UNITS_PER_PAGE + 1}–{Math.min((safeCurrentPage + 1) * UNITS_PER_PAGE, allUnits.length)} of {allUnits.length} units</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button 
                          type="button" 
                          disabled={safeCurrentPage === 0} 
                          onClick={() => setPropertyUnitPages(prev => ({ ...prev, [propDash.property.id]: Math.max(0, safeCurrentPage - 1) }))}
                          style={{ 
                            display: 'flex', alignItems: 'center', justifyContent: 'center', 
                            width: 26, height: 26, borderRadius: 6, 
                            border: '1px solid var(--border)', background: 'var(--card)', 
                            cursor: safeCurrentPage === 0 ? 'not-allowed' : 'pointer', 
                            opacity: safeCurrentPage === 0 ? 0.4 : 1 
                          }}
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button 
                          type="button" 
                          disabled={safeCurrentPage >= totalPages - 1} 
                          onClick={() => setPropertyUnitPages(prev => ({ ...prev, [propDash.property.id]: Math.min(totalPages - 1, safeCurrentPage + 1) }))}
                          style={{ 
                            display: 'flex', alignItems: 'center', justifyContent: 'center', 
                            width: 26, height: 26, borderRadius: 6, 
                            border: '1px solid var(--border)', background: 'var(--card)', 
                            cursor: safeCurrentPage >= totalPages - 1 ? 'not-allowed' : 'pointer', 
                            opacity: safeCurrentPage >= totalPages - 1 ? 0.4 : 1 
                          }}
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {renderSelectedFooter()}
                </div>
              </div>
            </div>
          )
        })()}

        {/* ── Fullscreen matrix overlay (like the Kitchen board: covers everything) ── */}
        {matrixFullscreen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'var(--background)', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <div style={{ padding: '14px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: 'var(--card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 28, height: 28, borderRadius: 7, background: 'oklch(0.55 0.14 150 / 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <LayoutGrid size={15} color="var(--primary)" />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Unit Floorplan Matrix</p>
                  <p style={{ margin: 0, fontSize: 11, color: 'var(--muted-foreground)' }}>
                    {allD.length} building{allD.length !== 1 ? 's' : ''} · {totalUnitsAll} units · {occupiedUnitsAll} occupied · {vacantAll} vacant
                  </p>
                </div>
              </div>
              {/* Search */}
              <div style={{ flex: 1, minWidth: 200, display: 'flex', justifyContent: 'center' }}>
                <div style={{ position: 'relative', width: '100%', maxWidth: 360 }}>
                  <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)' }} />
                  <input
                    value={matrixSearch}
                    onChange={(e) => setMatrixSearch(e.target.value)}
                    placeholder="Search property, unit number or tenant…"
                    style={{
                      width: '100%', padding: '9px 12px 9px 34px', borderRadius: 9,
                      border: '1px solid var(--border)', background: 'var(--background)',
                      color: 'var(--foreground)', fontFamily: 'inherit', fontSize: 13,
                    }}
                  />
                </div>
              </div>
              {/* Filter pills */}
              <div style={{ display: 'flex', gap: 6 }}>
                {([
                  { key: 'all', label: `All (${totalUnitsAll})` },
                  { key: 'occupied', label: `Occupied (${occupiedUnitsAll})` },
                  { key: 'vacant', label: `Vacant (${vacantAll})` },
                ] as const).map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setMatrixFilter(pill.key)}
                    style={{
                      fontSize: 11, fontWeight: 600, padding: '4px 12px', borderRadius: 6, cursor: 'pointer', fontFamily: 'inherit',
                      border: '1px solid transparent',
                      background: matrixFilter === pill.key ? 'var(--primary)' : 'var(--muted)',
                      color: matrixFilter === pill.key ? 'var(--primary-foreground)' : 'var(--muted-foreground)',
                    }}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMatrixFullscreen(false)
                  setSelectedUnitId(null)
                  setMatrixSearch('')
                  setMatrixFilter('all')
                  setMatrixFsPage(0)
                  setSinglePropertyView(null)
                }}
                style={{ ...btnSecondaryStyle, padding: '8px 14px' }}
              >
                <Minimize2 size={15} /> Exit fullscreen
              </button>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Properties list (paginated; respects search + occupancy filter) */}
                {(() => {
                  const filteredProps = allD.filter((pd) => filterMatrixUnits(pd).length > 0)
                  const [fsPage, setFsPage] = [matrixFsPage, setMatrixFsPage]
                  const totalFsPages = Math.max(1, Math.ceil(filteredProps.length / matrixFsPageSize))
                  const safeFsPage = Math.min(fsPage, totalFsPages - 1)
                  const pageProperties = filteredProps.slice(safeFsPage * matrixFsPageSize, (safeFsPage + 1) * matrixFsPageSize)
                  return (
                    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
                      {/* Properties header */}
                      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Building2 size={14} color="var(--muted-foreground)" />
                          <span style={{ fontSize: 13, fontWeight: 700 }}>Properties</span>
                          <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                            · {filteredProps.length} shown{filteredProps.length !== allD.length ? ` / ${allD.length}` : ''}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted-foreground)' }}>
                          <span>Show</span>
                          <select
                            value={matrixFsPageSize}
                            onChange={(e) => { setMatrixFsPageSize(Number(e.target.value)); setMatrixFsPage(0) }}
                            style={{
                              fontSize: 12, padding: '2px 6px', borderRadius: 6,
                              border: '1px solid var(--border)', background: 'var(--card)',
                              color: 'var(--foreground)', cursor: 'pointer',
                            }}
                          >
                            {[8, 16, 24, 50].map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                          <span>per page</span>
                        </div>
                      </div>
                      {/* Properties table */}
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid var(--border)' }}>
                              {['Property', 'City', 'Matching units', 'Occupied', 'Occupancy'].map((h) => (
                                <th key={h} style={{ padding: '8px 14px', textAlign: 'left', fontWeight: 600, color: 'var(--muted-foreground)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {pageProperties.length === 0 ? (
                              <tr>
                                <td colSpan={5} style={{ padding: '20px 14px', textAlign: 'center', color: 'var(--muted-foreground)' }}>
                                  No properties match your filters.
                                </td>
                              </tr>
                            ) : pageProperties.map((pd) => {
                              const matched = filterMatrixUnits(pd)
                              const matchedOccupied = matched.filter((r) => r.unit.activeTenant).length
                              const occ = pd.totalUnits > 0 ? Math.round((pd.occupiedUnits / pd.totalUnits) * 100) : 0
                              return (
                                <tr key={pd.property.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                  <td style={{ padding: '8px 14px', fontWeight: 600 }}>{pd.property.name}</td>
                                  <td style={{ padding: '8px 14px', color: 'var(--muted-foreground)' }}>{pd.property.city || '—'}</td>
                                  <td style={{ padding: '8px 14px' }}>{matched.length} / {pd.totalUnits}</td>
                                  <td style={{ padding: '8px 14px' }}>{matchedOccupied}</td>
                                  <td style={{ padding: '8px 14px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', minWidth: 50 }}>
                                        <div style={{ height: '100%', width: `${occ}%`, background: occ >= 80 ? 'var(--primary)' : 'oklch(0.55 0.18 30)', borderRadius: 99 }} />
                                      </div>
                                      <span style={{ fontWeight: 700, color: occ >= 80 ? 'var(--primary)' : 'oklch(0.55 0.18 30)', minWidth: 32 }}>{occ}%</span>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                      {/* Pagination footer */}
                      {(totalFsPages > 1 || filteredProps.length > 0) && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 14px', borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--muted-foreground)' }}>
                          <span>
                            {filteredProps.length === 0
                              ? '0 properties'
                              : `${safeFsPage * matrixFsPageSize + 1}–${Math.min((safeFsPage + 1) * matrixFsPageSize, filteredProps.length)} of ${filteredProps.length} properties`}
                          </span>
                          {totalFsPages > 1 && (
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button type="button" disabled={safeFsPage === 0} onClick={() => setFsPage((p) => Math.max(0, p - 1))} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', cursor: safeFsPage === 0 ? 'not-allowed' : 'pointer', opacity: safeFsPage === 0 ? 0.4 : 1 }}>
                                <ChevronLeft size={13} />
                              </button>
                              <button type="button" disabled={safeFsPage >= totalFsPages - 1} onClick={() => setFsPage((p) => Math.min(totalFsPages - 1, p + 1))} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--card)', cursor: safeFsPage >= totalFsPages - 1 ? 'not-allowed' : 'pointer', opacity: safeFsPage >= totalFsPages - 1 ? 0.4 : 1 }}>
                                <ChevronRight size={13} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })()}
                {/* Unit matrix */}
                <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
                  {renderMatrixGroups(true, true)}
                  {renderSelectedFooter()}
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedRow && selectedDash && !matrixFullscreen && !singlePropertyView && (
          <UnitSheet
            row={selectedRow}
            propertyId={selectedDash.property.id}
            currency={selectedDash.property.currency}
            onClose={() => setSelectedUnitId(null)}
            onChanged={() => void loadDashboard()}
            onRequestAddTenant={(unit) =>
              setOverviewAddTenant({
                propertyId: selectedDash.property.id,
                unit,
                currency: selectedDash.property.currency,
              })
            }
          />
        )}

        {overviewAddTenant && (
          <AddTenantModal
            propertyId={overviewAddTenant.propertyId}
            unit={overviewAddTenant.unit}
            currency={overviewAddTenant.currency}
            onClose={() => setOverviewAddTenant(null)}
            onAdded={async () => {
              await Promise.all([loadDashboard(), loadAllDashboards()])
            }}
          />
        )}
      </div>
    )
  }


  // ── Tenants tab ───────────────────────────────────────────────────────────

  function renderTenants() {
    if (loading) return (
      <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
        <DanceLoader label="Loading tenants…" size={100} />
      </div>
    )
    const vacant = tabDashboards.reduce((s, pd) => s + pd.units.filter((r) => !r.unit.activeTenant).length, 0)
    return (
      <div>
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Tenants</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{tenantRows.length} active · {vacant} vacant</p>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-b border-border">
                <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Tenant</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Unit</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Property</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Phone</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Monthly</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Status</TableHead>
                <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Lease ends</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenantPg.pageItems.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">No active tenants yet.</TableCell>
                </TableRow>
              ) : tenantPg.pageItems.map(({ unit, currentCharge, propertyName, currency: cur }) => {
                const t = unit.activeTenant!
                const sc = currentCharge?.status ?? null
                const col = sc === 'PAID' ? '#059669' : sc === 'OVERDUE' ? '#dc2626' : sc === 'PARTIAL' ? '#d97706' : sc === 'UNPAID' ? '#2563eb' : '#6b7280'
                return (
                  <TableRow key={unit.id} className="border-b border-border hover:bg-muted/40">
                    <TableCell className="pl-5 py-2.5">
                      <p className="text-sm font-medium text-foreground">{t.name}</p>
                      {t.email && <p className="text-xs text-muted-foreground mt-0.5">{t.email}</p>}
                    </TableCell>
                    <TableCell className="text-sm text-foreground">{unit.unitNumber}{unit.floor ? <span className="text-muted-foreground text-xs"> · {unit.floor}</span> : null}</TableCell>
                    <TableCell className="text-sm text-foreground">{propertyName}</TableCell>
                    <TableCell className="text-sm text-foreground">{t.phone || <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-sm font-medium font-mono text-foreground">{money(unit.monthlyAmount, cur)}</TableCell>
                    <TableCell>
                      {sc ? <span style={{ fontSize: 11, fontWeight: 700, color: col, background: `${col}18`, border: `1px solid ${col}33`, borderRadius: 5, padding: '2px 7px' }}>{sc === 'PAID' ? '✓ Paid' : sc === 'OVERDUE' ? '! Overdue' : sc === 'PARTIAL' ? '~ Partial' : sc === 'UNPAID' ? 'Unpaid' : sc}</span> : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="pr-5 text-sm text-foreground">
                      {t.leaseEnd ? new Date(t.leaseEnd).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : <span className="text-muted-foreground">Open-ended</span>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <div className="border-t border-border px-5 py-3">
            <PaginationBar pagination={tenantPg} hideWhenEmpty={false} />
          </div>
        </div>
      </div>
    )
  }

  // ── Rent tab ──────────────────────────────────────────────────────────────

  function renderRent() {
    if (loading) return (
      <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
        <DanceLoader label="Loading rent data…" size={100} />
      </div>
    )
    const paid = rentRows.filter((r) => r.currentCharge!.status === 'PAID').length
    const overdue = rentRows.filter((r) => r.currentCharge!.status === 'OVERDUE').length
    const unpaid = rentRows.filter((r) => r.currentCharge!.status === 'UNPAID').length
    const partial = rentRows.filter((r) => r.currentCharge!.status === 'PARTIAL').length
    const collected = tabDashboards.reduce((s, pd) => s + pd.totalCollectedThisPeriod, 0)
    const cur = dashboard?.property.currency ?? 'UGX'
    const period = tabDashboards[0]?.currentPeriod ? (() => { try { const [y, m] = tabDashboards[0].currentPeriod.split('-'); return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString([], { month: 'long', year: 'numeric' }) } catch { return tabDashboards[0].currentPeriod } })() : ''
    return (
      <div>
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Rent</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{period}</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px,1fr))', gap: 10, marginBottom: 16 }}>
          {[
            { label: 'Collected', value: money(collected, cur), color: 'var(--primary)' },
            { label: 'Paid', value: String(paid), color: '#059669' },
            { label: 'Overdue', value: String(overdue), color: '#dc2626' },
            { label: 'Unpaid', value: String(unpaid), color: '#d97706' },
            { label: 'Partial', value: String(partial), color: '#d97706' },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-border bg-card" style={{ padding: '10px 14px' }}>
              <p style={{ margin: 0, fontSize: 10, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{s.label}</p>
              <p style={{ margin: '3px 0 0', fontSize: 18, fontWeight: 800, color: s.color }}>{s.value}</p>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-b border-border">
                <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Tenant</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Unit</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Property</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Charge</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Paid</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Balance</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Status</TableHead>
                <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Due</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rentPg.pageItems.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">No charges for this period.</TableCell>
                </TableRow>
              ) : rentPg.pageItems.map(({ unit, currentCharge, propertyName, currency: rowCur }) => {
                const charge = currentCharge!
                const sc = charge.status
                const col = sc === 'PAID' ? '#059669' : sc === 'OVERDUE' ? '#dc2626' : sc === 'PARTIAL' ? '#d97706' : sc === 'UNPAID' ? '#2563eb' : '#6b7280'
                return (
                  <TableRow key={charge.id} className="border-b border-border hover:bg-muted/40">
                    <TableCell className="pl-5 py-2.5 text-sm font-medium text-foreground">{unit.activeTenant!.name}</TableCell>
                    <TableCell className="text-sm text-foreground">{unit.unitNumber}</TableCell>
                    <TableCell className="text-sm text-foreground">{propertyName}</TableCell>
                    <TableCell className="text-sm font-mono font-medium text-foreground">{money(charge.amount, rowCur)}</TableCell>
                    <TableCell className="text-sm font-mono text-foreground">{money(charge.paidAmount, rowCur)}</TableCell>
                    <TableCell className="text-sm font-mono text-foreground">{money(charge.outstandingAmount, rowCur)}</TableCell>
                    <TableCell>
                      <span style={{ fontSize: 11, fontWeight: 700, color: col, background: `${col}18`, border: `1px solid ${col}33`, borderRadius: 5, padding: '2px 7px' }}>{sc === 'PAID' ? '✓ Paid' : sc === 'OVERDUE' ? '! Overdue' : sc === 'PARTIAL' ? '~ Partial' : sc === 'UNPAID' ? 'Unpaid' : sc}</span>
                    </TableCell>
                    <TableCell className="pr-5 text-sm text-foreground">
                      {charge.dueDate ? new Date(charge.dueDate).toLocaleDateString([], { day: 'numeric', month: 'short' }) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <div className="border-t border-border px-5 py-3">
            <PaginationBar pagination={rentPg} hideWhenEmpty={false} />
          </div>
        </div>
      </div>
    )
  }

  // ── Maintenance tab ───────────────────────────────────────────────────────

  function renderMaintenance() {
    const properties = portfolio.length > 0
      ? portfolio.map((p) => ({ id: p.propertyId, name: p.propertyName }))
      : (allDashboards.length > 0 ? allDashboards : (dashboard ? [dashboard] : []))
          .map((pd) => ({ id: pd.property.id, name: pd.property.name }))
    return (
      <div>
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Maintenance</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>Tenant repair requests across all properties</p>
        </div>
        <MaintenanceTab properties={properties} onOpenCountChange={handleMaintenanceOpenCount} />
      </div>
    )
  }

  // ── Config tab state ──────────────────────────────────────────────────────

  const [configPropId, setConfigPropId] = useState<string | null>(null)
  const [configSearch, setConfigSearch] = useState('')
  const [cfgName, setCfgName] = useState('')
  const [cfgAddress, setCfgAddress] = useState('')
  const [cfgCity, setCfgCity] = useState('')
  const [cfgOwnerName, setCfgOwnerName] = useState('')
  const [cfgOwnerMomo, setCfgOwnerMomo] = useState('')
  const [cfgTimezone, setCfgTimezone] = useState('Africa/Kampala')
  const [cfgPartial, setCfgPartial] = useState(true)
  const [cfgMinPayment, setCfgMinPayment] = useState('0')
  const [cfgLateFeeType, setCfgLateFeeType] = useState('NONE')
  const [cfgLateFeeAmount, setCfgLateFeeAmount] = useState('0')
  const [cfgPlatformOverride, setCfgPlatformOverride] = useState('0')
  const [cfgGracePeriod, setCfgGracePeriod] = useState('0')
  const [cfgOverdueDays, setCfgOverdueDays] = useState('0')
  const [cfgSaving, setCfgSaving] = useState(false)
  const [cfgSaveOk, setCfgSaveOk] = useState(false)
  const [cfgSaveError, setCfgSaveError] = useState<string | null>(null)
  const cfgSeededRef = useRef<string | null>(null)

  function seedConfig(pd: typeof tabDashboards[0]) {
    if (cfgSeededRef.current === pd.property.id) return
    cfgSeededRef.current = pd.property.id
    const p = pd.property
    setCfgName(p.name)
    setCfgAddress(p.address)
    setCfgCity(p.city)
    setCfgOwnerName(p.ownerName)
    setCfgOwnerMomo(p.ownerMomo)
    setCfgTimezone(p.timezone || 'Africa/Kampala')
    setCfgPartial(p.partialPaymentAllowed)
    setCfgMinPayment(String(p.minPaymentAmount ?? 0))
    setCfgLateFeeType(p.lateFeeType || 'NONE')
    setCfgLateFeeAmount(
      p.lateFeeType === 'PERCENT'
        ? String((p.lateFeeAmount ?? 0) / 100)
        : String(p.lateFeeAmount ?? 0)
    )
    setCfgPlatformOverride(String(p.platformFeeOverride ?? 0))
    setCfgGracePeriod(String(p.gracePeriodDays ?? 0))
    setCfgOverdueDays(String(p.overdueAfterDays ?? 0))
  }

  async function handleSaveConfig(e: FormEvent, propertyId: string) {
    e.preventDefault()
    setCfgSaveError(null)
    setCfgSaveOk(false)
    setCfgSaving(true)
    try {
      const storedAmount = cfgLateFeeType === 'PERCENT'
        ? Math.round(Number(cfgLateFeeAmount) * 100)
        : Math.round(Number(cfgLateFeeAmount))
      await rentDashboardApi.updateProperty(propertyId, {
        name: cfgName.trim(),
        address: cfgAddress.trim(),
        city: cfgCity.trim(),
        ownerName: cfgOwnerName.trim(),
        ownerMomo: cfgOwnerMomo.trim(),
        timezone: cfgTimezone.trim(),
        partialPaymentAllowed: cfgPartial,
        minPaymentAmount: Number(cfgMinPayment) || 0,
        lateFeeType: cfgLateFeeType,
        lateFeeAmount: storedAmount,
        platformFeeOverride: Math.round(Number(cfgPlatformOverride)) || 0,
        gracePeriodDays: Number(cfgGracePeriod) || 0,
        overdueAfterDays: Number(cfgOverdueDays) || 0,
      })
      cfgSeededRef.current = null // force re-seed on next visit
      setCfgSaveOk(true)
      await loadAllDashboards()
    } catch (err) {
      setCfgSaveError(err instanceof Error ? err.message : 'Could not save configuration')
    } finally {
      setCfgSaving(false)
    }
  }

  const activeConfigPd =
    tabDashboards.find((pd) => pd.property.id === configPropId) ??
    tabDashboards[0] ??
    null

  useEffect(() => {
    if (sidebarTab !== 'config' || tabDashboards.length === 0) return
    const q = configSearch.trim().toLowerCase()
    const filtered = tabDashboards.filter((pd) => {
      if (!q) return true
      const prop = pd.property
      return [prop.name, prop.city, prop.address, prop.ownerName]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q))
    })
    if (filtered.length === 0) return
    const stillVisible = filtered.some((pd) => pd.property.id === configPropId)
    if (!stillVisible) {
      cfgSeededRef.current = null
      setConfigPropId(filtered[0].property.id)
      return
    }
    if (!activeConfigPd) return
    seedConfig(activeConfigPd)
  }, [sidebarTab, activeConfigPd, configPropId, configSearch, tabDashboards])

  function renderConfig() {
    if (loading) return (
      <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
        <DanceLoader label="Loading configuration…" size={100} />
      </div>
    )

    const searchQ = configSearch.trim().toLowerCase()
    const filteredConfigProps = tabDashboards.filter((pd) => {
      if (!searchQ) return true
      const p = pd.property
      return [p.name, p.city, p.address, p.ownerName]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(searchQ))
    })

    // Keep selection valid against the filtered list; fall back to first match / overall first.
    const activePd =
      filteredConfigProps.find((pd) => pd.property.id === configPropId) ??
      filteredConfigProps[0] ??
      activeConfigPd

    if (!activePd) {
      return (
        <div>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Config</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
              Property settings, fees and overdue timing
            </p>
          </div>
          <div
            className="overflow-hidden rounded-xl border border-border bg-card"
            style={{ padding: '48px 20px', textAlign: 'center' }}
          >
            <Building2 size={28} style={{ opacity: 0.25, display: 'block', margin: '0 auto 10px' }} />
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>No properties found</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
              Add a property first, then configure it here.
            </p>
          </div>
        </div>
      )
    }

    const p = activePd.property
    const sectionCard: React.CSSProperties = {
      border: '1px solid var(--border)',
      borderRadius: 14,
      background: 'var(--card)',
      padding: '18px 18px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
    }
    const sectionTitle: React.CSSProperties = {
      margin: 0,
      fontSize: 13,
      fontWeight: 700,
      color: 'var(--foreground)',
      letterSpacing: '0.01em',
    }
    const sectionHint: React.CSSProperties = {
      margin: '2px 0 0',
      fontSize: 12,
      color: 'var(--muted-foreground)',
      lineHeight: 1.4,
    }

    return (
      <div style={{ width: '100%' }}>
        <div style={{ marginBottom: 18 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Config</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
            Property settings, fees and overdue timing
          </p>
        </div>

        {/* Search + property selector */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
            gap: 12,
            marginBottom: 16,
          }}
          className="config-prop-toolbar"
        >
          <label style={{ display: 'grid', gap: 6, minWidth: 0 }}>
            <span style={fieldLabelStyle}>Search properties</span>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--muted-foreground)',
                  pointerEvents: 'none',
                }}
              />
              <input
                className="scanny-input"
                value={configSearch}
                onChange={(e) => setConfigSearch(e.target.value)}
                placeholder="Name, city, address, owner…"
                style={{ ...fieldInputStyle, paddingLeft: 36, width: '100%' }}
              />
            </div>
          </label>
          <label style={{ display: 'grid', gap: 6, minWidth: 0 }}>
            <span style={fieldLabelStyle}>
              Property
              <span style={{ marginLeft: 6, fontWeight: 500, color: 'var(--muted-foreground)', textTransform: 'none', letterSpacing: 0 }}>
                {filteredConfigProps.length} of {tabDashboards.length}
              </span>
            </span>
            <div style={fieldSelectWrapStyle}>
              <select
                value={activePd.property.id}
                onChange={(e) => {
                  setConfigPropId(e.target.value)
                  cfgSeededRef.current = null
                  setCfgSaveOk(false)
                  setCfgSaveError(null)
                }}
                style={fieldSelectStyle}
                disabled={filteredConfigProps.length === 0}
              >
                {filteredConfigProps.length === 0 ? (
                  <option value="">No matches</option>
                ) : (
                  filteredConfigProps.map((pd) => (
                    <option key={pd.property.id} value={pd.property.id}>
                      {pd.property.name}
                      {pd.property.city ? ` · ${pd.property.city}` : ''}
                    </option>
                  ))
                )}
              </select>
              <ChevronDown size={16} aria-hidden="true" style={selectChevronStyle} />
            </div>
          </label>
        </div>

        {filteredConfigProps.length === 0 ? (
          <div
            className="overflow-hidden rounded-xl border border-border bg-card"
            style={{ padding: '40px 20px', textAlign: 'center' }}
          >
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>No properties match “{configSearch.trim()}”</p>
            <button
              type="button"
              onClick={() => setConfigSearch('')}
              style={{ ...btnSecondaryStyle, marginTop: 12, fontSize: 12, padding: '6px 12px' }}
            >
              Clear search
            </button>
          </div>
        ) : (
          <>
            {/* Selected property strip + live summary */}
            <div
              style={{
                ...sectionCard,
                marginBottom: 14,
                background: 'var(--muted)',
                borderColor: 'transparent',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Editing
                  </p>
                  <p style={{ margin: '4px 0 0', fontSize: 17, fontWeight: 800, color: 'var(--foreground)' }}>
                    {p.name}
                  </p>
                  <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
                    {[p.address, p.city].filter(Boolean).join(', ') || 'No address set'}
                    {' · '}
                    {p.currency}
                  </p>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                {[
                  {
                    label: 'Late fee',
                    value:
                      p.lateFeeType === 'FLAT'
                        ? `${(p.lateFeeAmount || 0).toLocaleString()} UGX`
                        : p.lateFeeType === 'PERCENT'
                          ? `${((p.lateFeeAmount || 0) / 100).toFixed(2)}%`
                          : 'None',
                  },
                  { label: 'Grace', value: `${p.gracePeriodDays || 0}d` },
                  { label: 'Overdue', value: `${p.overdueAfterDays || 7}d` },
                  {
                    label: 'Platform fee',
                    value: p.platformFeeOverride > 0 ? `${p.platformFeeOverride.toLocaleString()} UGX` : 'Default',
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 10, color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      {s.label}
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: 13, fontWeight: 700, color: 'var(--foreground)' }}>
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => void handleSaveConfig(e, activePd.property.id)}
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'stretch' }}
              className="config-form-grid"
            >
              <div style={{ ...sectionCard, gridColumn: '1 / -1' }}>
                <div>
                  <p style={sectionTitle}>Property details</p>
                  <p style={sectionHint}>Basic identity and owner payout details for this building.</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }} className="config-fields-3">
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Property name</span>
                    <input className="scanny-input" value={cfgName} onChange={(e) => setCfgName(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>City</span>
                    <input className="scanny-input" value={cfgCity} onChange={(e) => setCfgCity(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Address</span>
                    <input className="scanny-input" value={cfgAddress} onChange={(e) => setCfgAddress(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Owner name</span>
                    <input className="scanny-input" value={cfgOwnerName} onChange={(e) => setCfgOwnerName(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Owner MoMo number</span>
                    <input className="scanny-input" value={cfgOwnerMomo} onChange={(e) => setCfgOwnerMomo(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Timezone</span>
                    <input className="scanny-input" value={cfgTimezone} onChange={(e) => setCfgTimezone(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} placeholder="Africa/Kampala" />
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Currency</span>
                    <input className="scanny-input" value={p.currency} style={fieldInputStyle} disabled readOnly />
                  </label>
                </div>
              </div>

              <div style={{ ...sectionCard, height: '100%', boxSizing: 'border-box' }}>
                <div>
                  <p style={sectionTitle}>Payment settings</p>
                  <p style={sectionHint}>Minimums, platform fee override, and partial payment rules.</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }} className="config-fields-2">
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Min payment amount (UGX)</span>
                    <input className="scanny-input" type="number" min={0} value={cfgMinPayment} onChange={(e) => setCfgMinPayment(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                    <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>0 = no minimum floor</span>
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Platform fee override (UGX)</span>
                    <input className="scanny-input" type="number" min={0} step={500} value={cfgPlatformOverride} onChange={(e) => setCfgPlatformOverride(e.target.value)} style={fieldInputStyle} disabled={cfgSaving} />
                    <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>0 = use platform default</span>
                  </label>
                </div>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    cursor: 'pointer',
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                    background: 'var(--muted)',
                  }}
                >
                  <input type="checkbox" checked={cfgPartial} onChange={(e) => setCfgPartial(e.target.checked)} disabled={cfgSaving} style={{ width: 16, height: 16, marginTop: 2 }} />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>Allow partial payments</span>
                    <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
                      Tenants can pay any amount between the minimum and the full balance.
                    </p>
                  </div>
                </label>
              </div>

              <div style={{ ...sectionCard, height: '100%', boxSizing: 'border-box' }}>
                <div>
                  <p style={sectionTitle}>Late fees</p>
                  <p style={sectionHint}>What gets added once a charge becomes overdue.</p>
                </div>
                <label style={{ display: 'grid', gap: 6, flex: 1 }}>
                  <span style={fieldLabelStyle}>Late fee type</span>
                  <div style={fieldSelectWrapStyle}>
                    <select
                      value={cfgLateFeeType}
                      onChange={(e) => { setCfgLateFeeType(e.target.value); setCfgLateFeeAmount('0') }}
                      style={fieldSelectStyle}
                      disabled={cfgSaving}
                    >
                      <option value="NONE">None — no late fee</option>
                      <option value="FLAT">Flat amount (UGX)</option>
                      <option value="PERCENT">Percentage of rent</option>
                    </select>
                    <ChevronDown size={16} aria-hidden="true" style={selectChevronStyle} />
                  </div>
                </label>
                {cfgLateFeeType !== 'NONE' && (
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>{cfgLateFeeType === 'FLAT' ? 'Late fee amount (UGX)' : 'Late fee percentage'}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input
                        className="scanny-input"
                        type="number"
                        min={0}
                        step={cfgLateFeeType === 'PERCENT' ? 0.01 : 1000}
                        value={cfgLateFeeAmount}
                        onChange={(e) => setCfgLateFeeAmount(e.target.value)}
                        style={{ ...fieldInputStyle, width: '100%', maxWidth: 220 }}
                        disabled={cfgSaving}
                      />
                      <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
                        {cfgLateFeeType === 'PERCENT' ? '%' : 'UGX'}
                      </span>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                      {cfgLateFeeType === 'FLAT'
                        ? `Added once when a charge goes overdue. Tenant owes rent + ${Number(cfgLateFeeAmount).toLocaleString()} UGX.`
                        : `${Number(cfgLateFeeAmount).toFixed(2)}% of the rent charge added when overdue.`}
                    </span>
                  </label>
                )}
              </div>

              <div style={{ ...sectionCard, gridColumn: '1 / -1' }}>
                <div>
                  <p style={sectionTitle}>Grace period & overdue timing</p>
                  <p style={sectionHint}>How long after the due date before overdue and late fees kick in.</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }} className="config-fields-2">
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Grace period (days)</span>
                    <input
                      className="scanny-input"
                      type="number"
                      min={0}
                      max={30}
                      value={cfgGracePeriod}
                      onChange={(e) => setCfgGracePeriod(e.target.value)}
                      style={fieldInputStyle}
                      disabled={cfgSaving}
                    />
                    <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                      Days after due date before a charge can be marked overdue.
                    </span>
                  </label>
                  <label style={{ display: 'grid', gap: 6 }}>
                    <span style={fieldLabelStyle}>Mark overdue after (days)</span>
                    <input
                      className="scanny-input"
                      type="number"
                      min={0}
                      max={60}
                      value={cfgOverdueDays}
                      onChange={(e) => setCfgOverdueDays(e.target.value)}
                      style={fieldInputStyle}
                      disabled={cfgSaving}
                    />
                    <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                      Total days past due before late fees apply. 0 = system default (7).
                    </span>
                  </label>
                </div>
                <div
                  style={{
                    padding: '12px 14px',
                    background: 'var(--muted)',
                    borderRadius: 10,
                    fontSize: 12,
                    color: 'var(--muted-foreground)',
                    lineHeight: 1.6,
                  }}
                >
                  Due date {'→'} <strong style={{ color: 'var(--foreground)' }}>{cfgGracePeriod || 0}d grace</strong>
                  {' → '}overdue possible{' → '}late fee after{' '}
                  <strong style={{ color: 'var(--foreground)' }}>{cfgOverdueDays || 7}d</strong> total
                  {cfgLateFeeType !== 'NONE' && (
                    <span>
                      {' '}
                      ({cfgLateFeeType === 'FLAT'
                        ? `${Number(cfgLateFeeAmount).toLocaleString()} UGX`
                        : `${Number(cfgLateFeeAmount).toFixed(2)}%`}{' '}
                      added)
                    </span>
                  )}
                </div>
              </div>

              <div
                style={{
                  gridColumn: '1 / -1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  paddingTop: 4,
                }}
              >
                <div style={{ minHeight: 20 }}>
                  {cfgSaveError && <p className="scanny-error" style={{ margin: 0 }}>{cfgSaveError}</p>}
                  {cfgSaveOk && <p className="scanny-hint scanny-hint-ok" style={{ margin: 0 }}>Configuration saved.</p>}
                </div>
                <button type="submit" disabled={cfgSaving} style={{ ...btnPrimaryStyle, minWidth: 168 }}>
                  {cfgSaving ? 'Saving…' : 'Save configuration'}
                </button>
              </div>
            </form>
          </>
        )}

        <style>{`
          @media (max-width: 900px) {
            .config-prop-toolbar,
            .config-form-grid,
            .config-fields-3,
            .config-fields-2 {
              grid-template-columns: 1fr !important;
            }
          }
        `}</style>
      </div>
    )
  }

  // ── Leases tab ────────────────────────────────────────────────────────────

  function renderLeases() {
    if (loading) return (
      <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
        <DanceLoader label="Loading leases…" size={100} />
      </div>
    )
    const expiring = leaseRows.filter((r) => r.daysLeft != null && r.daysLeft >= 0 && r.daysLeft <= 60).length
    const expired = leaseRows.filter((r) => r.daysLeft != null && r.daysLeft < 0).length
    return (
      <div>
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Leases</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
            {leaseRows.length} total
            {expiring > 0 && <span style={{ color: '#d97706', marginLeft: 8 }}>· {expiring} expiring soon</span>}
            {expired > 0 && <span style={{ color: '#dc2626', marginLeft: 8 }}>· {expired} expired</span>}
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent border-b border-border">
                <TableHead className="pl-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Tenant</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Unit</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Property</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Move-in</TableHead>
                <TableHead className="text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Lease end</TableHead>
                <TableHead className="pr-5 text-[10px] font-medium tracking-widest text-muted-foreground uppercase">Days left</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leasePg.pageItems.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">No tenants yet.</TableCell>
                </TableRow>
              ) : leasePg.pageItems.map(({ unit, tenant, daysLeft, propertyName }) => {
                const isExpired = daysLeft != null && daysLeft < 0
                const isUrgent = daysLeft != null && daysLeft >= 0 && daysLeft <= 14
                const isWarning = daysLeft != null && daysLeft > 14 && daysLeft <= 60
                const col = isExpired || isUrgent ? '#dc2626' : isWarning ? '#d97706' : daysLeft !== null ? '#059669' : '#6b7280'
                return (
                  <TableRow key={unit.id} className="border-b border-border hover:bg-muted/40">
                    <TableCell className="pl-5 py-2.5">
                      <p className="text-sm font-medium text-foreground">{tenant.name}</p>
                      {tenant.phone && <p className="text-xs text-muted-foreground mt-0.5">{tenant.phone}</p>}
                    </TableCell>
                    <TableCell className="text-sm text-foreground">{unit.unitNumber}</TableCell>
                    <TableCell className="text-sm text-foreground">{propertyName}</TableCell>
                    <TableCell className="text-sm text-foreground">
                      {tenant.moveInDate ? new Date(tenant.moveInDate).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-sm text-foreground">
                      {tenant.leaseEnd ? new Date(tenant.leaseEnd).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : <span className="text-muted-foreground">Open-ended</span>}
                    </TableCell>
                    <TableCell className="pr-5">
                      {daysLeft === null
                        ? <span className="text-xs text-muted-foreground">—</span>
                        : <span style={{ fontSize: 11, fontWeight: 700, color: col, background: `${col}18`, border: `1px solid ${col}33`, borderRadius: 5, padding: '2px 7px' }}>
                            {isExpired ? `${Math.abs(daysLeft)}d ago` : daysLeft === 0 ? 'Today' : `${daysLeft}d`}
                          </span>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          <div className="border-t border-border px-5 py-3">
            <PaginationBar pagination={leasePg} hideWhenEmpty={false} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100svh', background: 'var(--background)' }}>
      {!isMobile && (
        <aside style={{ width: sidebarCollapsed ? 64 : 240, flexShrink: 0, background: 'var(--sidebar)', borderRight: '1px solid var(--sidebar-border)', position: 'sticky', top: 0, height: '100svh', transition: 'width 0.22s cubic-bezier(0.4, 0, 0.2, 1)', overflow: 'hidden' }}>
          {sidebarContent}
        </aside>
      )}
      {isMobile && mobileNavOpen && (
        <>
          <div onClick={() => setMobileNavOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.4)' }} />
          <aside style={{ position: 'fixed', top: 0, left: 0, bottom: 0, width: 240, zIndex: 1201, background: 'var(--sidebar)', borderRight: '1px solid var(--sidebar-border)' }}>
            {sidebarContent}
          </aside>
        </>
      )}
      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', background: 'var(--background)' }}>
        {isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--card)', position: 'sticky', top: 0, zIndex: 100 }}>
            <button type="button" onClick={() => setMobileNavOpen(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--foreground)', padding: 4, display: 'flex', alignItems: 'center' }}>
              <Menu size={22} />
            </button>
            <span style={{ fontSize: 15, fontWeight: 700 }}>
              {sidebarTab === 'overview' ? 'Overview' : sidebarTab === 'units' ? 'Properties' : sidebarTab === 'tenants' ? 'Tenants' : sidebarTab === 'rent' ? 'Rent' : sidebarTab === 'maintenance' ? 'Maintenance' : sidebarTab === 'config' ? 'Config' : 'Leases'}
            </span>
          </div>
        )}
        <div style={{ padding: '20px 24px 60px', flex: 1 }}>
          {error && <p className="scanny-error" style={{ marginBottom: 16 }}>{error}</p>}
          {sidebarTab === 'units' && (selectedProperty ? (
            <PropertyView 
              propertyId={selectedProperty.id} 
              role={selectedProperty.role} 
              onBack={() => setSelectedProperty(null)}
              onDataChanged={() => {
                // Refresh portfolio, main dashboard, and all dashboards when data changes
                rentDashboardApi.getPortfolio()
                  .then(setPortfolio)
                  .catch(() => {})
                void loadDashboard()
                void loadAllDashboards()
              }}
            />
          ) : (
            <PortfolioList portfolio={portfolio} onSelect={(id, role) => setSelectedProperty({ id, role })} onAddProperty={() => setShowAdd(true)} />
          ))}
          {sidebarTab === 'overview' && renderOverview()}
          {sidebarTab === 'tenants' && renderTenants()}
          {sidebarTab === 'rent' && renderRent()}
          {sidebarTab === 'maintenance' && renderMaintenance()}
          {sidebarTab === 'leases' && renderLeases()}
          {sidebarTab === 'config' && renderConfig()}
        </div>
      </main>
      {showAdd && <AddPropertyModal onCreated={handleCreatedProperty} onClose={() => setShowAdd(false)} />}
      
      {showLogoutConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }} onClick={() => setShowLogoutConfirm(false)}>
          <div style={{ background: 'var(--card)', borderRadius: 16, padding: '24px', maxWidth: 360, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800 }}>Log out?</h3>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: 'var(--muted-foreground)' }}>You'll need to sign in again to access the dashboard.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={() => setShowLogoutConfirm(false)} style={{ flex: 1, padding: '10px', borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, fontWeight: 600 }}>Cancel</button>
              <button type="button" onClick={handleLogout} style={{ flex: 1, padding: '10px', borderRadius: 10, border: 'none', background: 'var(--destructive, #dc2626)', color: '#fff', cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, fontWeight: 700 }}>Log out</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
