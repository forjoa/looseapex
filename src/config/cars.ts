import { crossover, type CarConfig } from './car.ts'
import { bike } from './bike.ts'
import { boxer } from './boxer.ts'
import { coupe } from './coupe.ts'
import { fastback } from './fastback.ts'
import { hatch } from './hatch.ts'
import { hyper } from './hyper.ts'
import { pocket } from './pocket.ts'
import { roadster } from './roadster.ts'
import { rotary } from './rotary.ts'
import { saloon } from './saloon.ts'
import { sedan } from './sedan.ts'
import { six } from './six.ts'
import { tourer } from './tourer.ts'
import { truck } from './truck.ts'
import { STATS, workshop, type Stat } from './economy.ts'

export const cars: Record<string, CarConfig> = { crossover, boxer, hatch, coupe, roadster, truck, bike, six, rotary, fastback, tourer, saloon, pocket, sedan, hyper }
export { bike, boxer, coupe, crossover, fastback, hatch, hyper, pocket, roadster, rotary, saloon, sedan, six, tourer, truck }

/** What a car is called in a run, on a board and in storage. What was done to it is part of the name: coupe+20120~six.sport. */
export const keyOf = (car: Pick<CarConfig, 'id' | 'tune'>) => (car.tune ? `${car.id}+${car.tune}` : car.id)

export type Points = Readonly<Record<Stat, number>>
export interface Build {
  points: Points
  /** The car its engine comes from. */
  engine?: string
  /** Tyres other than its own. */
  tyres?: string
}
export const noPoints: Points = { power: 0, speed: 0, grip: 0, drift: 0, brakes: 0 }
export const spentOn = (p: Points) => STATS.reduce((n, s) => n + p[s], 0)
/** More than everybody has for nothing: such a car drives on the boards of the open class. */
export const isOpen = (b: Build) => spentOn(b.points) > workshop.free || !!b.engine || !!b.tyres

const digits = (p: Points) => STATS.map((s) => p[s]).join('')
/** The build in a car's key, or null for anything that nobody can have built. */
function readBuild(id: string, tune: string): Build | null {
  const m = tune.match(/^([0-5]{5})(?:~([a-z]+))?(?:\.([a-z]+))?$/)
  if (!m || !workshop.cars.includes(id)) return null
  const points = Object.fromEntries(STATS.map((s, i) => [s, Number(m[1][i])])) as unknown as Points
  const [engine, rubber] = [m[2], m[3]]
  if (spentOn(points) > workshop.most || (engine !== undefined && (!Object.hasOwn(workshop.engines, engine) || engine === id)) || (rubber !== undefined && !Object.hasOwn(workshop.tyres, rubber))) return null
  return spentOn(points) || engine || rubber ? { points, ...(engine && { engine }), ...(rubber && { tyres: rubber }) } : null
}

/** A body with a bigger engine in its nose: more to push, more to turn, and more of it in front. */
function heavier(b: CarConfig['body'], { mass, nose }: { mass: number; nose: number }): CarConfig['body'] {
  const share = (b.mass + mass) / b.mass
  const [x, y, z] = b.centreOfMass
  const [pitch, yaw, roll] = b.inertia
  return { ...b, mass: b.mass + mass, centreOfMass: [x, y, z + nose], inertia: [pitch * share * 1.08, yaw * share * 1.08, roll * share] }
}

const built = new Map<string, CarConfig>()
/** The same car with its points given out. Points nobody has, or an engine that does not fit, leave it as it is. */
export function tuned(car: CarConfig, build: Build): CarConfig {
  const base = cars[car.id]
  const tune = digits(build.points) + (build.engine ? `~${build.engine}` : '') + (build.tyres ? `.${build.tyres}` : '')
  if (!base || !readBuild(car.id, tune)) return base ?? car
  const key = `${car.id}+${tune}`
  const known = built.get(key)
  if (known) return known
  const { power, speed, grip, drift, brakes } = build.points
  const one = workshop.one
  const { drivetrain: d, tyres: t, steering: s, help: h } = base
  const from = build.engine ? cars[build.engine].drivetrain : d
  const weight = build.engine ? workshop.heavy[build.engine] : undefined
  const rubber = build.tyres ? workshop.tyres[build.tyres] : undefined
  const open = isOpen(build)
  const made: CarConfig = {
    ...base,
    tune,
    open,
    name: open ? `${base.name} +${spentOn(build.points)}${build.engine ? `, ${build.engine === 'hyper' ? 'W16' : `${build.engine} engine`}` : ''}${build.tyres ? `, ${build.tyres} tyres` : ''}` : base.name,
    ...(weight && { body: heavier(base.body, weight) }),
    drivetrain: {
      ...d,
      // The engine moves over, the gearbox stays.
      power: Math.round(from.power * (1 + one.power.power * power)),
      maxForce: Math.round(from.maxForce * (1 + one.power.force * power)),
      idleRpm: from.idleRpm,
      maxRpm: from.maxRpm,
      breath: from.breath,
      drag: d.drag * (1 + one.speed.drag * speed),
      gears: d.gears.map((g) => g * (weight?.gears ?? 1) * (1 + one.speed.gears * speed)) as unknown as CarConfig['drivetrain']['gears'],
      brakeForce: d.brakeForce * (1 + one.brakes.force * brakes),
    },
    tyres: {
      ...t,
      gripFront: t.gripFront * (1 + one.grip.tyres * grip),
      gripRear: t.gripRear * (1 + one.grip.tyres * grip + one.drift.rear * drift),
      ...(rubber && {
        gripFront: t.gripFront * (1 + one.grip.tyres * grip + rubber.front),
        gripRear: t.gripRear * (1 + one.grip.tyres * grip + one.drift.rear * drift + rubber.rear),
        offroad: { grip: t.offroad.grip * (1 + rubber.loose), rolling: t.offroad.rolling * (1 + rubber.rolling) },
      }),
    },
    steering: { ...s, lock: s.lock.map(([at, a]) => [at, a * (1 + one.drift.lock * drift)]) as unknown as CarConfig['steering']['lock'] },
    help: {
      ...h,
      corner: h.corner + one.grip.corner * grip,
      carry: Math.min(0.9, h.carry + one.drift.carry * drift + (rubber?.carry ?? 0)),
      pedal: Math.min(0.97, h.pedal + one.brakes.pedal * brakes),
    },
  }
  // A server sees the builds of everybody.
  if (built.size > 400) built.clear()
  built.set(key, made)
  return made
}

/** Names come from links and storage: anything unknown is null. */
export function carById(name: string | null): CarConfig | null {
  if (name === null) return null
  if (Object.hasOwn(cars, name)) return cars[name]
  const at = name.indexOf('+')
  const id = name.slice(0, Math.max(0, at))
  if (!Object.hasOwn(cars, id)) return null
  const build = readBuild(id, name.slice(at + 1))
  return build && tuned(cars[id], build)
}
/** What was done to a car. */
export const buildOf = (car: Pick<CarConfig, 'id' | 'tune'>): Build => (car.tune && readBuild(car.id, car.tune)) || { points: noPoints }
/** Whose engine is heard. */
export const engineOf = (car: Pick<CarConfig, 'id' | 'tune'>) => buildOf(car).engine ?? car.id
