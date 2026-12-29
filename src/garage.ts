import type { CarConfig } from './config/car.ts'
import { cars, tuned } from './config/cars.ts'
import { powerId, tuning } from './config/economy.ts'
import { Wallet } from './wallet.ts'

const KEY = 'looseapex:power'

function load(): Record<string, unknown> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

/** How many steps of power this car has been given. */
export function stepsOwned(car: string, wallet = new Wallet()) {
  let n = 0
  while (n < tuning.power.length && wallet.owns(powerId(car, n + 1))) n++
  return n
}
/** The step it drives with: what was chosen, as far as it has been bought. */
export const stepOf = (car: string, wallet = new Wallet()) => Math.min(Math.max(0, Math.floor(Number(load()[car])) || 0), stepsOwned(car, wallet))
export function chooseStep(car: string, step: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), [car]: step }))
  } catch {
    // Private mode: the standard car, then.
  }
}

/** The car as this player drives it there. On the highway everyone has the standard one, and the challenge brings its own. */
export function mineAt(car: string, stage: { endless?: boolean; only?: string } = {}): CarConfig {
  if (stage.only) return cars[stage.only]
  const cfg = Object.hasOwn(cars, car) ? cars[car] : cars.crossover
  return stage.endless ? cfg : tuned(cfg, stepOf(cfg.id))
}
