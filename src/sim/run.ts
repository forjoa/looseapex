import type { CarConfig } from '../config/car.ts'
import type { StageConfig } from '../config/stage.ts'
import type { Rapier } from './ground.ts'
import { Highway } from './highway.ts'
import { Race } from './race.ts'

/** Whatever a stage is driven by: a road with an end, or one without. `terrain` tells them apart. */
export type Run = Race | Highway

export const newRun = (rapier: Rapier, stage: StageConfig, car: CarConfig, like?: Run): Run =>
  stage.endless ? new Highway(rapier, stage, car) : new Race(rapier, stage, car, like?.terrain ? like : undefined)
