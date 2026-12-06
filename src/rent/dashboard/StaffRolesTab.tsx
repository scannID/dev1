import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { Building2, ChevronDown, Shield, Users } from 'lucide-react'
import { rentDashboardApi } from '../api'
import type { PropertyAccessEntry } from '../types'
import {
  btnPrimaryStyle,
  btnSecondaryStyle,
  fieldInputStyle,
  fieldLabelStyle,
  fieldSelectStyle,
  fieldSelectWrapStyle,
  selectChevronStyle,
} from './styles'
import { CenteredDanceLoader, EmptyState, errMsg, PageHeader, PropertySelect, type PropertyOption } from './opsShared'
import { formatRentRoleLabel, RENT_ACCESS_LEVELS } from './rentRoleCatalog'

export function StaffRolesTab({
  properties,
  portfolioRoles,
}: {
  properties: PropertyOption[]
  portfolioRoles?: Record<string, string>
}) {
  const [propertyId, setPropertyId] = useState(() => properties[0]?.id ?? '')
  const [accessList, setAccessList] = useState<PropertyAccessEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hubView, setHubView] = useState<'roles' | 'staff'>('staff')

  const [grantName, setGrantName] = useState('')
  const [grantEmail, setGrantEmail] = useState('')
  const [grantRole, setGrantRole] = useState('MANAGER')
  const [granting, setGranting] = useState(false)
  const [grantError, setGrantError] = useState<string | null>(null)
  const [grantOk, setGrantOk] = useState(false)
  const [busyEmail, setBusyEmail] = useState<string | null>(null)

  useEffect(() => {
    if (properties.length === 0) return
    const stillValid = properties.some((p) => p.id === propertyId)
    if (!propertyId || !stillValid) setPropertyId(properties[0].id)
  }, [properties, propertyId])

  const myRole = portfolioRoles?.[propertyId] ?? 'OWNER_MANAGER'
  const canManage = myRole === 'MANAGER' || myRole === 'OWNER_MANAGER'

  const load = useCallback(async () => {
    if (!propertyId) {
      setAccessList([])
      return
    }
    setLoading(true)
    setError(null)
    try {
      setAccessList(await rentDashboardApi.listAccess(propertyId))
    } catch (e) {
      setError(errMsg(e, 'Could not load staff'))
      setAccessList([])
    } finally {
      setLoading(false)
    }
  }, [propertyId])

  useEffect(() => {
    void load()
  }, [load])

  async function handleInvite(e: FormEvent) {
    e.preventDefault()
    if (!propertyId) return
    setGrantError(null)
    setGrantOk(false)
    if (!grantName.trim()) {
      setGrantError('Display name is required')
      return
    }
    if (!grantEmail.trim()) {
      setGrantError('Email is required')
      return
    }
    setGranting(true)
    try {
      await rentDashboardApi.grantAccess(propertyId, grantEmail.trim(), grantRole, grantName.trim())
      setGrantName('')
      setGrantEmail('')
      setGrantOk(true)
      await load()
    } catch (err) {
      setGrantError(err instanceof Error ? err.message : 'Could not invite staff')
    } finally {
      setGranting(false)
    }
  }

  async function handleChangeRole(email: string, newRole: string) {
    if (!propertyId) return
    setBusyEmail(email)
    setError(null)
    try {
      await rentDashboardApi.patchAccess(propertyId, { email, role: newRole })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update role')
    } finally {
      setBusyEmail(null)
    }
  }

  async function handleRevoke(email: string, name: string) {
    if (!propertyId) return
    if (!window.confirm(`Revoke ${name || email}'s access to this property?`)) return
    setBusyEmail(email)
    setError(null)
    try {
      await rentDashboardApi.revokeAccess(propertyId, email)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke access')
    } finally {
      setBusyEmail(null)
    }
  }

  if (properties.length === 0) {
    return (
      <EmptyState
        icon={<Building2 size={36} />}
        title="No properties yet"
        hint="Add a property first, then invite staff the same way as restaurant Branch Managers."
      />
    )
  }

  return (
    <div>
      <PageHeader
        title="Staff & roles"
        subtitle="Invite property staff by email — they set a password and sign in"
        right={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ width: 240 }}>
              <PropertySelect properties={properties} value={propertyId} onChange={setPropertyId} />
            </div>
            <button type="button" onClick={() => setHubView('roles')} style={hubView === 'roles' ? btnPrimaryStyle : btnSecondaryStyle}>
              <Shield size={14} style={{ marginRight: 6 }} /> Roles
            </button>
            <button type="button" onClick={() => setHubView('staff')} style={hubView === 'staff' ? btnPrimaryStyle : btnSecondaryStyle}>
              <Users size={14} style={{ marginRight: 6 }} /> Staff
            </button>
          </div>
        }
      />

      {!canManage && (
        <p className="scanny-error" style={{ marginBottom: 12 }}>
          You need manager access on this property to invite or change staff.
        </p>
      )}

      {loading && <CenteredDanceLoader label="Loading staff…" size={90} />}
      {error && <p className="scanny-error" style={{ marginBottom: 12 }}>{error}</p>}

      {!loading && hubView === 'roles' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
          {RENT_ACCESS_LEVELS.map((level) => (
            <div key={level.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px', background: 'var(--card)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14 }}>{level.label}</strong>
                <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                  {level.inviteable ? 'Inviteable' : 'Your account'}
                  {level.inviteable
                    ? ` · ${accessList.filter((a) => a.role === level.id).length} assigned`
                    : ''}
                </span>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--muted-foreground)', lineHeight: 1.45 }}>
                {level.description}
              </p>
            </div>
          ))}
        </div>
      )}

      {!loading && hubView === 'staff' && (
        <div style={{ width: '100%' }}>
          <div style={{ display: 'grid', gap: 8, marginBottom: 24 }}>
            {accessList.length === 0 && (
              <p style={{ color: 'var(--muted-foreground)', fontSize: 13 }}>No staff invited yet.</p>
            )}
            {accessList.map((a) => (
              <div
                key={a.accountId}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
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
                  <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                    {a.accountEmail} · {formatRentRoleLabel(a.role)}
                  </div>
                </div>
                {canManage && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <div style={{ width: 160 }}>
                      <div style={fieldSelectWrapStyle}>
                        <select
                          aria-label={`Role for ${a.accountEmail}`}
                          value={a.role}
                          onChange={(e) => void handleChangeRole(a.accountEmail, e.target.value)}
                          style={{ ...fieldSelectStyle, fontSize: 12, padding: '6px 28px 6px 8px' }}
                          disabled={busyEmail === a.accountEmail}
                        >
                          {RENT_ACCESS_LEVELS.filter((r) => r.inviteable || r.id === a.role).map((r) => (
                            <option key={r.id} value={r.id}>{r.label}</option>
                          ))}
                          <option value="OWNER">Owner</option>
                        </select>
                        <ChevronDown size={14} aria-hidden="true" style={{ ...selectChevronStyle, right: 8 }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyEmail === a.accountEmail}
                      onClick={() => void handleRevoke(a.accountEmail, a.accountName)}
                      style={{ ...btnSecondaryStyle, padding: '5px 10px', fontSize: 12, color: 'var(--destructive, #dc2626)', borderColor: 'var(--destructive, #dc2626)' }}
                    >
                      {busyEmail === a.accountEmail ? '…' : 'Revoke'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {canManage && (
            <form
              onSubmit={handleInvite}
              style={{
                display: 'grid',
                gap: 12,
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 16,
                background: 'var(--card)',
              }}
            >
              <h3 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Invite staff</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={fieldLabelStyle}>Display name</span>
                  <input className="scanny-input" value={grantName} onChange={(e) => setGrantName(e.target.value)} style={fieldInputStyle} placeholder="e.g. Sarah Nambi" disabled={granting} />
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={fieldLabelStyle}>Email</span>
                  <input className="scanny-input" type="email" value={grantEmail} onChange={(e) => setGrantEmail(e.target.value)} style={fieldInputStyle} placeholder="staff@email.com" disabled={granting} />
                </label>
                <label style={{ display: 'grid', gap: 4 }}>
                  <span style={fieldLabelStyle}>Role</span>
                  <div style={fieldSelectWrapStyle}>
                    <select value={grantRole} onChange={(e) => setGrantRole(e.target.value)} style={fieldSelectStyle} disabled={granting}>
                      {RENT_ACCESS_LEVELS.filter((r) => r.inviteable).map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} aria-hidden="true" style={selectChevronStyle} />
                  </div>
                </label>
              </div>
              {grantError && <p className="scanny-error" style={{ margin: 0 }}>{grantError}</p>}
              {grantOk && <p className="scanny-hint scanny-hint-ok" style={{ margin: 0 }}>Invite sent — they will set a password by email.</p>}
              <button type="submit" disabled={granting} style={{ ...btnPrimaryStyle, justifySelf: 'start' }}>
                {granting ? 'Inviting…' : 'Invite staff'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
