import { DanceLoader } from '../components/DanceLoader'

/** @deprecated Fork/spoon animation removed — use DanceLoader. */
export function UtensilLoader({ size = 100 }: { size?: number }) {
  return <DanceLoader size={size} label="Preparing menu" />
}

export default UtensilLoader
