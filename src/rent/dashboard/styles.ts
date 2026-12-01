import type { CSSProperties } from 'react'

export const fieldInputStyle: CSSProperties = {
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
export const fieldSelectWrapStyle: CSSProperties = {
  position: 'relative',
  width: '100%',
  boxSizing: 'border-box',
  border: '1.5px solid var(--border)',
  borderRadius: 8,
  background: 'var(--card)',
  overflow: 'hidden',
  colorScheme: 'inherit',
}

/** Borderless select inside the shell (native arrow hidden). */
export const fieldSelectStyle: CSSProperties = {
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
  colorScheme: 'inherit',
}

export const selectChevronStyle: CSSProperties = {
  position: 'absolute',
  right: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  color: 'var(--muted-foreground)',
  pointerEvents: 'none',
  display: 'block',
}

export const fieldLabelStyle: CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--foreground)',
  marginBottom: 4,
}

export const btnPrimaryStyle: CSSProperties = {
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

export const btnSecondaryStyle: CSSProperties = {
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
