import { crossover, type CarConfig } from './car.ts'
import { hatch } from './hatch.ts'

export const cars: Record<string, CarConfig> = { crossover, hatch }
export { crossover, hatch }

/** Names come from links and storage: anything unknown is null. */
export const carById = (id: string | null) => (id !== null && Object.hasOwn(cars, id) ? cars[id] : null)
