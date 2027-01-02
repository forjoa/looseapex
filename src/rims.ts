import { rimCoatId, rimCoats, rimPrices, rimsId } from './config/economy.ts'

/** The wheels a car stands on, where they are not its own. Only looks: the physics never hears of it. */
export interface Rims {
  /** The car they come from. */
  from?: string
  /** What they are painted in, one of rimCoats. */
  coat?: string
}
interface Owner { owns(id: string): boolean }

const KEY = 'looseapex:rims'
function load(): Record<string, unknown> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

export const hasRims = (from: string, wallet: Owner) => wallet.owns(rimsId(from))
export const hasCoat = (coat: string, wallet: Owner) => wallet.owns(rimCoatId(coat))

/** What was chosen for this car, as far as it has been bought. Nothing odd in the storage gets through. */
export function rimsFor(car: string, wallet: Owner): Rims {
  const all = load()
  const kept = (Object.hasOwn(all, car) ? all[car] : null) as { from?: unknown; coat?: unknown } | null
  const from = typeof kept?.from === 'string' && Object.hasOwn(rimPrices, kept.from) && kept.from !== car && hasRims(kept.from, wallet) ? kept.from : undefined
  const coat = typeof kept?.coat === 'string' && Object.hasOwn(rimCoats, kept.coat) && hasCoat(kept.coat, wallet) ? kept.coat : undefined
  return { ...(from && { from }), ...(coat && { coat }) }
}
export function chooseRims(car: string, rims: Rims) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), [car]: rims }))
  } catch {
    // Private mode: its own wheels, then.
  }
}
export const sameRims = (a: Rims, b: Rims) => a.from === b.from && a.coat === b.coat
