import { useCallback, useEffect, useState } from 'react'
import { Building2, AlertTriangle, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, DollarSign, FileText, Home, LayoutGrid, LogOut, Maximize2, Megaphone, Menu, Minimize2, Moon, Plus, Search, SlidersHorizontal, Sun, Users, Wallet, Wrench, X } from 'lucide-react'
import { rentDashboardApi } from './api'
import { logoutRentManager } from '../keycloak'
import { applyDarkMode, persistDarkMode, readDarkMode } from '../lib/theme'
import { usePagination } from '../hooks/usePagination'
import { PaginationBar } from '../components/PaginationBar'
import { DanceLoader } from '../components/DanceLoader'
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
import {
  btnPrimaryStyle,
  btnSecondaryStyle,
  currentPeriod,
  daysUntil,
  fieldInputStyle,
  fieldLabelStyle,
  fieldSelectStyle,
  fieldSelectWrapStyle,
  isOpenMaintenance,
  money,
  MaintenanceTab,
  PortfolioList,
  PropertyView,
  selectChevronStyle,
  UnitSheet,
  useIsMobile,
  ConfigTab,
} from './dashboard'
import './dashboard/RentDashboard.css'

type SidebarTab = 'overview' | 'units' | 'tenants' | 'rent' | 'maintenance' | 'leases' | 'config'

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
    const refreshBadge = () => {
      if (cancelled || document.hidden) return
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
    }
    refreshBadge()
    const intervalId = window.setInterval(refreshBadge, 10_000)
    const onVisible = () => {
      if (!document.hidden) refreshBadge()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisible)
    }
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
          {collapsed ? <ChevronRight size={15} strokeWidth={1.15} /> : <ChevronLeft size={15} strokeWidth={1.15} />}
        </button>
      </div>
      {/* Nav */}
      <nav className="rent-side-nav" style={{ flex: 1, padding: collapsed ? '4px 4px' : '4px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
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
              {Icon ? <Icon size={17} strokeWidth={1.15} /> : <span style={{ width: 17, display: 'inline-block' }} />}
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
              {!collapsed && active && <ChevronRight size={15} strokeWidth={1.15} />}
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
            {darkMode ? <Sun size={17} strokeWidth={1.15} /> : <Moon size={17} strokeWidth={1.15} />}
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
            <LogOut size={15} strokeWidth={1.15} />{!collapsed && ' Log out'}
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
          <div key={propDash.property.id} className="matrix-property-group">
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
                    className={`matrix-unit-tile${isVacant ? ' vacant-unit-pulse' : ''}`}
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
                              className={`matrix-unit-tile${isVacant ? ' vacant-unit-pulse' : ''}`}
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
                            className={`matrix-unit-tile${isVacant ? ' vacant-unit-pulse' : ''}`}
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
          {sidebarTab === 'config' && (
            <ConfigTab
              dashboards={tabDashboards}
              loading={loading}
              onSaved={loadAllDashboards}
            />
          )}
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
