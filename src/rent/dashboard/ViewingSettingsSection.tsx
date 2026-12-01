import { fieldInputStyle, fieldLabelStyle } from './styles'

/** Controls for the public viewing-fee flow (used by ConfigTab and PropertyView config). */
export function ViewingSettingsSection({
  paused,
  fee,
  onPausedChange,
  onFeeChange,
  disabled,
}: {
  paused: boolean
  fee: string
  onPausedChange: (v: boolean) => void
  onFeeChange: (v: string) => void
  disabled?: boolean
}) {
  return (
    <>
      <label
        style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', padding: '12px 14px', borderRadius: 10,
          border: '1px solid var(--border)', background: 'var(--muted)',
        }}
      >
        <input type="checkbox" checked={paused} onChange={(e) => onPausedChange(e.target.checked)} disabled={disabled} style={{ width: 16, height: 16, marginTop: 2 }} />
        <div>
          <span style={{ fontSize: 14, fontWeight: 600 }}>Pause viewings</span>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.4 }}>
            Stops prospects from paying the viewing fee and seeing vacant units on the public page.
          </p>
        </div>
      </label>
      <label style={{ display: 'grid', gap: 6, maxWidth: 280 }}>
        <span style={fieldLabelStyle}>Viewing fee (UGX)</span>
        <input
          className="scanny-input"
          type="number"
          min={0}
          step={500}
          value={fee}
          onChange={(e) => onFeeChange(e.target.value)}
          style={fieldInputStyle}
          disabled={disabled}
        />
        <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>0 = platform default (5,000 UGX)</span>
      </label>
    </>
  )
}
