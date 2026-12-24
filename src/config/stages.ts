import { theBowl } from './arena.ts'
import { theCoast } from './coast.ts'
import { theForest } from './forest.ts'
import { theMesa } from './mesa.ts'
import { thePass, type StageConfig } from './stage.ts'

/** The stages that are always there, by the name they have in links. */
export const stages = { pass: thePass, coast: theCoast, forest: theForest, mesa: theMesa, bowl: theBowl } as const satisfies Record<string, StageConfig>
export type StageName = keyof typeof stages
export const isStage = (name: string | null): name is StageName => name !== null && Object.hasOwn(stages, name)
