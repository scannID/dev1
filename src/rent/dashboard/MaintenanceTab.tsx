import { useCallback, useEffect, useRef, useState } from 'react'
import { Wrench } from 'lucide-react'
import { rentDashboardApi } from '../api'
import { DanceLoader } from '../../components/DanceLoader'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import type { MaintenanceRequest } from '../types'

export function isOpenMaintenance(status: string) {
  return status === 'OPEN' || status === 'IN_PROGRESS'
}

export function countOpenMaintenance(byProp: Record<string, MaintenanceRequest[]>) {
  return Object.values(byProp).reduce(
    (sum, items) => sum + items.filter((r) => isOpenMaintenance(r.status)).length,
    0,
  )
}

export function MaintenanceTab({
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
  const propertiesRef = useRef(properties)
  propertiesRef.current = properties

  useEffect(() => {
    onOpenCountChange?.(countOpenMaintenance(byProp))
  }, [byProp, onOpenCountChange])

  const fetchMaintenance = useCallback(async (opts?: { silent?: boolean }) => {
    const props = propertiesRef.current
    if (props.length === 0) {
      setByProp({})
      setLoading(false)
      setLoadError(null)
      return
    }
    if (!opts?.silent) {
      setLoading(true)
      setLoadError(null)
    }
    const results = await Promise.all(
      props.map((p) =>
        rentDashboardApi.listMaintenance(p.id)
          .then((items) => ({ id: p.id, items, ok: true as const }))
          .catch((err) => ({
            id: p.id,
            items: [] as MaintenanceRequest[],
            ok: false as const,
            message: err instanceof Error ? err.message : 'Failed to load',
          })),
      ),
    )
    const map: Record<string, MaintenanceRequest[]> = {}
    const failures = results.filter((r): r is { id: string; items: MaintenanceRequest[]; ok: false; message: string } => !r.ok)
    results.forEach(({ id, items }) => { map[id] = items })
    setByProp(map)
    if (failures.length > 0) {
      setLoadError(failures[0]?.message ?? 'Could not load maintenance requests')
    } else if (!opts?.silent) {
      setLoadError(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void fetchMaintenance().then(() => {
      if (cancelled) return
    })

    const POLL_MS = 10_000
    const tick = () => {
      if (cancelled || document.hidden) return
      void fetchMaintenance({ silent: true })
    }
    const intervalId = window.setInterval(tick, POLL_MS)
    const onVisible = () => {
      if (!document.hidden) tick()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [propertyKey, fetchMaintenance])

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
        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
          {loadError ?? 'New tenant requests appear here automatically.'}
        </p>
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
