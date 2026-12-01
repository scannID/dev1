/* ─── Theme tokens (follow app light / dark via CSS vars) ───────────── */
export const G = {
  bg: 'var(--background)',
  panel: 'var(--card)',
  card: 'var(--card)',
  cardAlt: 'var(--muted)',
  border: 'var(--border)',
  borderSoft: 'var(--border)',
  gold: 'var(--primary)',
  goldBright: 'var(--primary)',
  goldDim: 'var(--muted-foreground)',
  goldText: 'var(--muted-foreground)',
  white: 'var(--foreground)',
  muted: 'var(--muted-foreground)',
  danger: 'var(--destructive)',
  primaryFg: 'var(--primary-foreground)',
  accentSoft: 'color-mix(in srgb, var(--primary) 14%, transparent)',
  borderIdle: 'color-mix(in srgb, var(--foreground) 12%, transparent)',
  surfaceIdle: 'color-mix(in srgb, var(--foreground) 4%, transparent)',
  inputBg: 'var(--background)',
}

/* Fixed palette for the Gold ticket visual only */
export const GOLD_VISUAL = {
  gold: '#c9a86c',
  goldBright: '#e0c48a',
  goldDim: '#9a7f4f',
}

export const TICKET_FONT = "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif"
export const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

/* ─── Shared styles ─────────────────────────────────────────────────── */
export const CREATE = {
  ink: 'var(--foreground)',
  paper: 'var(--background)',
  card: 'var(--card)',
  magenta: 'var(--destructive)',
  magentaDeep: 'var(--destructive)',
  gold: 'var(--accent)',
  teal: 'var(--primary)',
  tealDeep: 'var(--primary)',
  muted: 'var(--muted-foreground)',
  line: 'var(--border)',
  lineStrong: 'var(--border)',
  fieldBg: 'var(--muted)',
  red: 'var(--destructive)',
  redBg: 'color-mix(in srgb, var(--destructive) 12%, transparent)',
}

export const CONFIRM = CREATE
