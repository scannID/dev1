import type { CSSProperties, ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { DanceLoader } from '../../components/DanceLoader'
import { fieldSelectStyle, fieldSelectWrapStyle, selectChevronStyle } from './styles'

/** Shared building blocks for the rent-ops tabs (reports, collections, pipeline, deposits). */

export type PropertyOption = { id: string; name: string }

/** Table header cell class — same as the other dashboard tables. */
export const TH_CLASS = 'text-[10px] font-medium tracking-widest text-muted-foreground uppercase'

export const sectionLabelStyle: CSSProperties = {
  margin: 0,
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--muted-foreground)',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
}

export const smallBtnStyle: CSSProperties = {
  fontSize: 11,
  padding: '3px 8px',
  borderRadius: 5,
  border: '1px solid var(--border)',
  background: 'var(--muted)',
  cursor: 'pointer',
  fontFamily: 'inherit',
  color: 'var(--foreground)',
  whiteSpace: 'nowrap',
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div style={{ marginBottom: 16, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{title}</h1>
        {subtitle != null && (
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>{subtitle}</p>
        )}
      </div>
      {right}
    </div>
  )
}

export function Pill({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 700,
        color,
        background: `color-mix(in srgb, ${color} 12%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 25%, transparent)`,
        borderRadius: 5,
        padding: '2px 7px',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  )
}

export function SelectField({
  value,
  onChange,
  children,
  disabled,
  ariaLabel,
}: {
  value: string
  onChange: (v: string) => void
  children: ReactNode
  disabled?: boolean
  ariaLabel?: string
}) {
  return (
    <div style={fieldSelectWrapStyle}>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={fieldSelectStyle}
        disabled={disabled}
      >
        {children}
      </select>
      <ChevronDown size={16} aria-hidden="true" style={selectChevronStyle} />
    </div>
  )
}

/** Property filter; `allLabel` adds an empty-value "all" option. */
export function PropertySelect({
  properties,
  value,
  onChange,
  allLabel,
  disabled,
}: {
  properties: PropertyOption[]
  value: string
  onChange: (id: string) => void
  allLabel?: string
  disabled?: boolean
}) {
  return (
    <SelectField value={value} onChange={onChange} disabled={disabled} ariaLabel="Property">
      {allLabel != null && <option value="">{allLabel}</option>}
      {properties.map((p) => (
        <option key={p.id} value={p.id}>{p.name}</option>
      ))}
    </SelectField>
  )
}

export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card" style={{ padding: '56px 20px', textAlign: 'center' }}>
      <div style={{ opacity: 0.25, display: 'flex', justifyContent: 'center', marginBottom: 12 }}>{icon}</div>
      <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700 }}>{title}</p>
      {hint && <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>{hint}</p>}
    </div>
  )
}

export function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  width = 420,
  zIndex = 2100,
  padding = 22,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  width?: number
  /** Above fullscreen matrix (2000) so unit details open from the floorplan overlay. */
  zIndex?: number
  padding?: number
}) {
  return (
    // Closes only via the X button — tapping the dimmed backdrop does nothing.
    <div
      style={{ position: 'fixed', inset: 0, zIndex, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ background: 'var(--card)', borderRadius: 14, padding, width: '100%', maxWidth: width, maxHeight: '90dvh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.25)' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 18 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{title}</h3>
            {subtitle && <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)', padding: 4, margin: -4, flexShrink: 0 }}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function fmtDate(iso: string | null | undefined, withYear = true): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString([], withYear
      ? { day: 'numeric', month: 'short', year: 'numeric' }
      : { day: 'numeric', month: 'short' })
  } catch {
    return iso
  }
}

export function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback
}

/** Full-pane centered system loader (logo shake) — middle of the viewport. */
export function CenteredDanceLoader({
  label,
  size = 100,
  compact = false,
}: {
  label: string
  size?: number
  /** Shorter area for sheets/modals. */
  compact?: boolean
}) {
  if (compact) {
    return (
      <div
        style={{
          width: '100%',
          minHeight: 220,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <DanceLoader label={label} size={size} />
      </div>
    )
  }

  // Pin to the viewport center so loaders never sit under the header/sidebar top.
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <DanceLoader label={label} size={size} />
    </div>
  )
}
