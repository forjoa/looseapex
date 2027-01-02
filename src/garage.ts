import type { CarConfig } from './config/car.ts'
import { cars, noPoints, spentOn, tuned, type Build, type Points } from './config/cars.ts'
import { STATS, engineId, pointId, tyresId, workshop, type Stat } from './config/economy.ts'
import { Wallet } from './wallet.ts'

const KEY = 'looseapex:build'

type Kept = Record<string, unknown>
function load(): Kept {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

/** How many points this car has to give out. */
export function pointsOf(car: string, wallet = new Wallet()) {
  if (!workshop.cars.includes(car)) return 0
  let n = workshop.free
  while (n < workshop.most && wallet.owns(pointId(car, n + 1))) n++
  return n
}
export const hasEngine = (car: string, from: string, wallet = new Wallet()) => wallet.owns(engineId(car, from))
export const hasTyres = (car: string, kind: string, wallet = new Wallet()) => wallet.owns(tyresId(car, kind))

/** The build it drives with: what was chosen, as far as it is this player's to choose. */
export function buildFor(car: string, wallet = new Wallet()): Build {
  const all = load()
  const kept = (Object.hasOwn(all, car) ? all[car] : null) as { points?: Partial<Record<Stat, unknown>>; engine?: unknown; tyres?: unknown } | null
  let left = pointsOf(car, wallet)
  const points: Record<Stat, number> = { ...noPoints }
  for (const s of STATS) {
    const want = Math.floor(Number(kept?.points?.[s])) || 0
    points[s] = Math.min(Math.max(0, want), workshop.each, left)
    left -= points[s]
  }
  const engine = typeof kept?.engine === 'string' && Object.hasOwn(workshop.engines, kept.engine) && kept.engine !== car && hasEngine(car, kept.engine, wallet) ? kept.engine : undefined
  const tyres = typeof kept?.tyres === 'string' && Object.hasOwn(workshop.tyres, kept.tyres) && hasTyres(car, kept.tyres, wallet) ? kept.tyres : undefined
  return { points, ...(engine && { engine }), ...(tyres && { tyres }) }
}
export function chooseBuild(car: string, build: Build) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), [car]: build }))
  } catch {
    // Private mode: the standard car, then.
  }
}
/** One point more or less in something. Says whether there was one to move. */
export function movePoint(car: string, stat: Stat, by: 1 | -1, wallet = new Wallet()) {
  const build = buildFor(car, wallet)
  const now = build.points[stat] + by
  if (now < 0 || now > workshop.each || spentOn(build.points) + by > pointsOf(car, wallet)) return false
  chooseBuild(car, { ...build, points: { ...build.points, [stat]: now } as Points })
  return true
}

/** The car as this player drives it there. On the highway everyone has the standard one, and the challenge brings its own. */
export function mineAt(car: string, stage: { endless?: boolean; only?: string } = {}): CarConfig {
  if (stage.only) return cars[stage.only]
  const cfg = Object.hasOwn(cars, car) ? cars[car] : cars.crossover
  return stage.endless ? cfg : tuned(cfg, buildFor(cfg.id))
}
