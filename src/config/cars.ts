import { crossover, type CarConfig } from './car.ts'
import { boxer } from './boxer.ts'
import { hatch } from './hatch.ts'
import { truck } from './truck.ts'

export const cars: Record<string, CarConfig> = { crossover, boxer, hatch, truck }
export { boxer, crossover, hatch, truck }

/** Names come from links and storage: anything unknown is null. */
export const carById = (id: string | null) => (id !== null && Object.hasOwn(cars, id) ? cars[id] : null)
