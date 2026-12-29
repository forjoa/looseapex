import { crossover, type CarConfig } from './car.ts'
import { bike } from './bike.ts'
import { boxer } from './boxer.ts'
import { coupe } from './coupe.ts'
import { fastback } from './fastback.ts'
import { hatch } from './hatch.ts'
import { roadster } from './roadster.ts'
import { rotary } from './rotary.ts'
import { saloon } from './saloon.ts'
import { six } from './six.ts'
import { tourer } from './tourer.ts'
import { truck } from './truck.ts'
import { tuning } from './economy.ts'

export const cars: Record<string, CarConfig> = { crossover, boxer, hatch, coupe, roadster, truck, bike, six, rotary, fastback, tourer, saloon }
export { bike, boxer, coupe, crossover, fastback, hatch, roadster, rotary, saloon, six, tourer, truck }

/** What a car is called in a run, on a board and in storage. A step of power is part of the name: coupe+2. */
export const keyOf = (car: Pick<CarConfig, 'id' | 'tune'>) => (car.tune ? `${car.id}+${car.tune}` : car.id)

const steps = new Map<string, CarConfig>()
/** The same car with more power. Everything else about it stays: a step changes how hard it pulls, not how it handles. */
export function tuned(car: CarConfig, step: number): CarConfig {
  const more = tuning.power[step - 1]
  if (!more || !tuning.cars.includes(car.id)) return car
  const key = `${car.id}+${step}`
  const d = car.drivetrain
  if (!steps.has(key)) steps.set(key, { ...car, tune: step, name: `${car.name} +${step}`, drivetrain: { ...d, power: Math.round(d.power * more), maxForce: Math.round(d.maxForce * (1 + (more - 1) / 2)) } })
  return steps.get(key)!
}

/** Names come from links and storage: anything unknown is null. */
export function carById(name: string | null): CarConfig | null {
  if (name === null) return null
  if (Object.hasOwn(cars, name)) return cars[name]
  const [, id, step] = name.match(/^([a-z]+)\+([1-9])$/) ?? []
  if (!id || !Object.hasOwn(cars, id)) return null
  const car = tuned(cars[id], Number(step))
  return car.tune ? car : null
}
