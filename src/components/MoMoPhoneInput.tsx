/**
 * MoMoPhoneInput
 *
 * A phone number input that:
 * - Always starts with 0 (enforced — user cannot delete it)
 * - Auto-detects the Ugandan MoMo provider from the prefix:
 *     MTN:    077, 078, 079, 076
 *     Airtel: 075, 070, 074
 * - Shows the detected provider logo badge inside the input
 * - Exposes the detected provider to the parent via onProvider callback
 *
 * Reused by:
 *   - TicketPurchasePage  (/ticket/:token)   — payment phone field
 *   - QuickPayCustomer    (/pay/:token)       — customer phone field
 *   - PayStep             (CustomerApp)       — main + split-share phone fields
 */

import type { CSSProperties, ChangeEvent } from 'react'
import { detectMoMoProvider, type MoMoProvider } from '../lib/phone'

export type { MoMoProvider }
/** @deprecated Prefer detectMoMoProvider from lib/phone */
export const detectProvider = detectMoMoProvider

// ── Logo components (inline SVG wrappers around the public PNGs) ──────────────

function MtnBadge() {
  return (
    <span className="momo-badge momo-badge-mtn" aria-label="MTN MoMo">
      <img src="/mtn.png" alt="MTN" />
    </span>
  )
}

function AirtelBadge() {
  return (
    <span className="momo-badge momo-badge-airtel" aria-label="Airtel Money">
      <img src="/airtel.png" alt="Airtel" />
    </span>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

interface MoMoPhoneInputProps {
  value: string
  onChange: (value: string) => void
  onProvider?: (provider: MoMoProvider) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
  id?: string
  className?: string
  inputClassName?: string
  style?: CSSProperties
  inputStyle?: CSSProperties
  'aria-label'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  autoComplete?: string
}

export function MoMoPhoneInput({
  value,
  onChange,
  onProvider,
  placeholder = '07XX XXX XXX',
  required = false,
  disabled = false,
  id,
  className = '',
  inputClassName = '',
  style,
  inputStyle,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedby,
  'aria-invalid': ariaInvalid,
  autoComplete = 'tel',
}: MoMoPhoneInputProps) {
  const provider = detectProvider(value)

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const next = e.target.value
    const nextProvider = detectProvider(next)
    onChange(next)
    onProvider?.(nextProvider)
  }

  return (
    <div className={`momo-wrap${className ? ' ' + className : ''}`} style={style}>
      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete={autoComplete}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className={`momo-input${inputClassName ? ' ' + inputClassName : ''}`}
        style={inputStyle}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedby}
        aria-invalid={ariaInvalid}
      />
      {provider === 'MTN'    && <MtnBadge />}
      {provider === 'Airtel' && <AirtelBadge />}
    </div>
  )
}
