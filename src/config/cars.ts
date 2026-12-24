import { crossover, type CarConfig } from './car.ts'
import { bike } from './bike.ts'
import { boxer } from './boxer.ts'
import { coupe } from './coupe.ts'
import { hatch } from './hatch.ts'
import { truck } from './truck.ts'

export const cars: Record<string, CarConfig> = { crossover, boxer, hatch, coupe, truck, bike }
export { bike, boxer, coupe, crossover, hatch, truck }

/** Names come from links and storage: anything unknown is null. */
export const carById = (id: string | null) => (id !== null && Object.hasOwn(cars, id) ? cars[id] : null)
