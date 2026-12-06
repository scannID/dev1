type DanceLoaderProps = {
  /** Accessible name only — never shown under the logo. */
  label?: string
  size?: number
}

const LOGO_SRC = '/koddlylogo3.png'

/**
 * System-wide loader — Koddly logo with a smooth shake (no caption text).
 */
export function DanceLoader({
  label = 'Loading',
  size = 120,
}: DanceLoaderProps) {
  const logoSize = Math.round(size * 0.72)

  return (
    <div
      className="kode-loader"
      role="status"
      aria-live="polite"
      aria-label={label}
      style={{ ['--kode-loader-size' as string]: `${size}px` }}
    >
      <style>{`
        .kode-loader {
          display: grid;
          justify-items: center;
        }
        .kode-loader-stage {
          position: relative;
          width: var(--kode-loader-size, 120px);
          height: var(--kode-loader-size, 120px);
          display: grid;
          place-items: center;
        }
        .kode-loader-logo {
          width: ${logoSize}px;
          height: ${logoSize}px;
          object-fit: contain;
          display: block;
          transform-origin: 50% 55%;
          animation: kode-loader-shake 1.15s ease-in-out infinite;
          will-change: transform;
          filter: drop-shadow(0 8px 18px rgba(24, 33, 31, 0.14));
        }
        .kode-loader-shadow {
          position: absolute;
          bottom: 10%;
          left: 50%;
          width: 44%;
          height: 9%;
          border-radius: 50%;
          background: rgba(24, 33, 31, 0.12);
          transform: translateX(-50%);
          animation: kode-loader-shadow 1.15s ease-in-out infinite;
        }
        @keyframes kode-loader-shake {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
          15% { transform: translate3d(-5px, 1px, 0) rotate(-5deg); }
          30% { transform: translate3d(5px, -1px, 0) rotate(5deg); }
          45% { transform: translate3d(-4px, 0, 0) rotate(-3.5deg); }
          60% { transform: translate3d(4px, 1px, 0) rotate(3.5deg); }
          75% { transform: translate3d(-2px, 0, 0) rotate(-2deg); }
          90% { transform: translate3d(2px, 0, 0) rotate(2deg); }
        }
        @keyframes kode-loader-shadow {
          0%, 100% { transform: translateX(-50%) scaleX(1); opacity: 0.45; }
          50% { transform: translateX(-50%) scaleX(0.72); opacity: 0.22; }
        }
        @media (prefers-reduced-motion: reduce) {
          .kode-loader-logo,
          .kode-loader-shadow {
            animation: none;
          }
        }
      `}</style>

      <div className="kode-loader-stage" aria-hidden="true">
        <img className="kode-loader-logo" src={LOGO_SRC} alt="" width={logoSize} height={logoSize} />
        <div className="kode-loader-shadow" />
      </div>
      <span className="sr-only">{label}</span>
    </div>
  )
}

/** @deprecated Use DanceLoader — kept so old imports keep working. */
export function BookLoader(props: DanceLoaderProps) {
  return <DanceLoader {...props} />
}

export default DanceLoader
