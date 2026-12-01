import { type CSSProperties } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { CREATE } from './tokens'
import { type TicketClass, type TableOption } from './types'
import { shortId } from './format'
import { PRESET_NAMES } from './constants'

export function fieldStyle(hasError?: boolean): CSSProperties {
  return {
    width: '100%',
    minHeight: 46,
    height: 46,
    padding: '0 14px',
    borderRadius: 10,
    fontSize: 14,
    fontFamily: 'inherit',
    fontWeight: 500,
    background: 'var(--card)',
    color: 'var(--foreground)',
    outline: 'none',
    border: `1px solid ${hasError ? CREATE.red : 'var(--border)'}`,
    boxSizing: 'border-box',
    transition: 'border-color 160ms ease, box-shadow 160ms ease',
  }
}

export function tintTealBtn(extra?: CSSProperties): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 42,
    padding: '0 18px',
    borderRadius: 10,
    border: 'none',
    background: 'color-mix(in srgb, var(--primary) 12%, transparent)',
    color: 'var(--primary)',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
    transition: 'background-color 160ms ease, transform 120ms ease',
    ...extra,
  }
}

export function Stepper({ steps, active }: { steps: { id: string; label: string }[]; active: number }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 0, marginBottom: 16 }}>
      {steps.map((s, i) => {
        const on = i === active
        const done = i < active
        return (
          <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 700,
                  background: done
                    ? 'var(--primary)'
                    : on
                      ? 'color-mix(in srgb, var(--primary) 14%, transparent)'
                      : 'var(--muted)',
                  color: done ? '#fff' : on ? 'var(--primary)' : 'var(--muted-foreground)',
                  border: on ? '1.5px solid var(--primary)' : 'none',
                  transition: 'all 200ms ease',
                }}
              >
                {done ? <Check size={14} strokeWidth={3} /> : i + 1}
              </div>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: on ? 700 : 500,
                  color: on || done ? 'var(--foreground)' : 'var(--muted-foreground)',
                  letterSpacing: '0.01em',
                }}
              >
                {s.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                style={{
                  width: 48,
                  height: 2,
                  margin: '0 14px',
                  borderRadius: 2,
                  background: done ? 'var(--primary)' : 'var(--border)',
                  transition: 'background 200ms ease',
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      style={{
        width: 46,
        height: 46,
        flexShrink: 0,
        borderRadius: 10,
        border: '1px solid color-mix(in srgb, var(--destructive) 22%, transparent)',
        background: CREATE.redBg,
        color: CREATE.red,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        transition: 'background-color 160ms ease',
      }}
    >
      <X size={15} strokeWidth={2.4} />
    </button>
  )
}

export function ClassesEditor({ classes, onChange }: { classes: TicketClass[]; onChange: (c: TicketClass[]) => void }) {
  function updateClass(id: string, field: keyof TicketClass, val: string) {
    onChange(classes.map((c) => (c.id === id ? { ...c, [field]: val } : c)))
  }
  function removeClass(id: string) {
    onChange(classes.filter((c) => c.id !== id))
  }
  function addClass() {
    onChange([...classes, { id: shortId(), name: '', fee: '', capacity: '' }])
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" onClick={addClass} className="et-press" style={tintTealBtn()}>
          <Plus size={15} strokeWidth={2.4} /> Add class
        </button>
      </div>
      {classes.map((cls) => (
        <div key={cls.id} className="et-fade-in" style={{ display: 'grid', gap: 9 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="et-focus"
              list={`class-names-${cls.id}`}
              value={cls.name}
              onChange={(e) => updateClass(cls.id, 'name', e.target.value)}
              placeholder="Class name (e.g. VIP)"
              aria-label="Class name"
              style={{ ...fieldStyle(), flex: '1 1 120px', minWidth: 100 }}
            />
            <datalist id={`class-names-${cls.id}`}>
              {PRESET_NAMES.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <input
              className="et-focus"
              type="number"
              min="0"
              value={cls.fee}
              onChange={(e) => updateClass(cls.id, 'fee', e.target.value)}
              placeholder="Fee UGX"
              aria-label="Class fee"
              style={{ ...fieldStyle(), flex: '1 1 100px', minWidth: 80 }}
            />
            <RemoveButton onClick={() => removeClass(cls.id)} label="Remove class" />
          </div>
          <input
            className="et-focus"
            type="number"
            min="1"
            value={cls.capacity}
            onChange={(e) => updateClass(cls.id, 'capacity', e.target.value)}
            placeholder="Capacity (blank = unlimited)"
            aria-label="Class capacity"
            style={{ ...fieldStyle(), width: '100%' }}
          />
        </div>
      ))}
    </div>
  )
}

export function TablesEditor({ tables, onChange }: { tables: TableOption[]; onChange: (t: TableOption[]) => void }) {
  function updateTable(id: string, field: keyof TableOption, val: string) {
    onChange(tables.map((t) => (t.id === id ? { ...t, [field]: val } : t)))
  }
  function removeTable(id: string) {
    onChange(tables.filter((t) => t.id !== id))
  }
  function addTable() {
    onChange([...tables, { id: shortId(), name: `Table ${tables.length + 1}`, seats: '', price: '', capacity: '1' }])
  }

  return (
    <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" onClick={addTable} className="et-press" style={tintTealBtn()}>
          <Plus size={15} strokeWidth={2.4} /> Add table
        </button>
      </div>
      {tables.length === 0 ? (
        <p style={{ margin: 0, color: CREATE.muted, fontSize: 13 }}>No table bookings yet.</p>
      ) : (
        tables.map((t) => (
          <div key={t.id} className="et-fade-in" style={{ display: 'grid', gap: 9 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="et-focus"
                value={t.name}
                onChange={(e) => updateTable(t.id, 'name', e.target.value)}
                placeholder="Table name"
                aria-label="Table name"
                style={{ ...fieldStyle(), flex: '1 1 120px', minWidth: 100 }}
              />
              <input
                className="et-focus"
                type="number"
                min="1"
                value={t.seats}
                onChange={(e) => updateTable(t.id, 'seats', e.target.value)}
                placeholder="Seats"
                aria-label="Seats"
                style={{ ...fieldStyle(), flex: '0 1 80px', minWidth: 60 }}
              />
              <input
                className="et-focus"
                type="number"
                min="0"
                value={t.price}
                onChange={(e) => updateTable(t.id, 'price', e.target.value)}
                placeholder="Price"
                aria-label="Table price"
                style={{ ...fieldStyle(), flex: '1 1 100px', minWidth: 80 }}
              />
              <RemoveButton onClick={() => removeTable(t.id)} label="Remove table" />
            </div>
            <input
              className="et-focus"
              type="number"
              min="1"
              value={t.capacity}
              onChange={(e) => updateTable(t.id, 'capacity', e.target.value)}
              placeholder="How many available (blank = unlimited)"
              aria-label="Table capacity"
              style={{ ...fieldStyle(), width: '100%' }}
            />
          </div>
        ))
      )}
    </div>
  )
}

export function SectionCard({ title, subtitle, children, right }: { title: string; subtitle?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div
      style={{
        background: CREATE.card,
        borderRadius: 16,
        border: `1px solid ${CREATE.line}`,
        boxShadow: '0 1px 2px rgba(25,20,16,0.03), 0 8px 24px rgba(25,20,16,0.04)',
        padding: '24px 26px 26px',
        display: 'grid',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <p style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}>{title}</p>
          {subtitle ? <p style={{ margin: '4px 0 0', color: CREATE.muted, fontSize: 13 }}>{subtitle}</p> : null}
        </div>
        {right}
      </div>
      {children}
    </div>
  )
}

export function FieldError({ children }: { children: React.ReactNode }) {
  return <span style={{ color: CREATE.red, fontSize: 12, marginTop: 4, display: 'block' }}>{children}</span>
}
