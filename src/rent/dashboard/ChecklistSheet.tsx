import { useCallback, useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { rentDashboardApi } from '../api'
import { CenteredDanceLoader } from './opsShared'
import type { Checklist } from '../types'
import { errMsg } from './opsShared'

type ChecklistType = 'MOVE_IN' | 'MOVE_OUT'

/** Side sheet with the move-in / move-out checklist for one lease. */
export function ChecklistSheet({
  propertyId,
  leaseId,
  title,
  initialType = 'MOVE_IN',
  onClose,
}: {
  propertyId: string
  leaseId: string
  title: string
  initialType?: ChecklistType
  onClose: () => void
}) {
  const [type, setType] = useState<ChecklistType>(initialType)
  const [checklist, setChecklist] = useState<Checklist | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyItem, setBusyItem] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setChecklist(await rentDashboardApi.getChecklist(propertyId, leaseId, type))
    } catch (e) {
      setChecklist(null)
      setError(errMsg(e, 'Could not load checklist'))
    } finally {
      setLoading(false)
    }
  }, [propertyId, leaseId, type])

  useEffect(() => { void load() }, [load])

  async function toggle(itemId: string, done: boolean) {
    if (!checklist) return
    setBusyItem(itemId)
    setError(null)
    try {
      setChecklist(await rentDashboardApi.patchChecklistItem(propertyId, leaseId, checklist.id, itemId, done))
    } catch (e) {
      setError(errMsg(e, 'Could not update item'))
    } finally {
      setBusyItem(null)
    }
  }

  const pct = checklist && checklist.totalCount > 0 ? Math.round((checklist.doneCount / checklist.totalCount) * 100) : 0
  const items = [...(checklist?.items ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1300, background: 'rgba(0,0,0,0.35)' }} />
      <div
        role="dialog"
        aria-label="Lease checklist"
        style={{
          position: 'fixed', top: 0, right: 0, bottom: 0, width: '100%', maxWidth: 400, zIndex: 1301,
          background: 'var(--card)', boxShadow: '-12px 0 40px rgba(0,0,0,0.15)', overflowY: 'auto',
          padding: '20px 22px 40px', fontFamily: 'inherit',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Checklist</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>{title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 0, borderRadius: 9, border: '1.5px solid var(--border)', overflow: 'hidden', marginBottom: 16 }}>
          {(['MOVE_IN', 'MOVE_OUT'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              style={{
                flex: 1, padding: '8px 0', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 700,
                background: type === t ? 'var(--primary)' : 'transparent',
                color: type === t ? 'var(--primary-foreground)' : 'var(--foreground)',
              }}
            >
              {t === 'MOVE_IN' ? 'Move-in' : 'Move-out'}
            </button>
          ))}
        </div>

        {error && <p className="scanny-error" style={{ marginBottom: 12, fontSize: 13 }}>{error}</p>}

        {loading && !checklist ? (
          <CenteredDanceLoader label="Loading checklist…" size={80} compact />
        ) : checklist ? (
          <div style={{ opacity: loading ? 0.6 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
              <span style={{ fontWeight: 700 }}>{checklist.doneCount} of {checklist.totalCount} done</span>
              <span style={{ color: 'var(--muted-foreground)' }}>{pct}%</span>
            </div>
            <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', marginBottom: 14 }}>
              <div style={{ height: '100%', width: `${pct}%`, background: pct === 100 ? '#059669' : 'var(--primary)', borderRadius: 99, transition: 'width 0.2s' }} />
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {items.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  disabled={busyItem === it.id}
                  onClick={() => void toggle(it.id, !it.done)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', padding: '10px 12px', borderRadius: 9,
                    border: '1px solid var(--border)', background: it.done ? 'var(--muted)' : 'var(--card)',
                    cursor: 'pointer', fontFamily: 'inherit', color: 'var(--foreground)', opacity: busyItem === it.id ? 0.6 : 1,
                  }}
                >
                  <span
                    style={{
                      width: 20, height: 20, borderRadius: 6, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: it.done ? 'none' : '1.5px solid var(--border)', background: it.done ? '#059669' : 'transparent', color: '#fff',
                    }}
                  >
                    {it.done && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 500, textDecoration: it.done ? 'line-through' : 'none', color: it.done ? 'var(--muted-foreground)' : 'var(--foreground)' }}>
                    {it.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </>
  )
}
