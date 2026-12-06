import { DanceLoader } from '../components/DanceLoader'

/** @deprecated Instrument animation removed — use DanceLoader. */
export function MusicInstrumentLoader({ size = 100 }: { size?: number }) {
  return <DanceLoader size={size} label="Loading" />
}

export default MusicInstrumentLoader
