import { theBowl } from './arena.ts'
import { theMesa } from './mesa.ts'
import { thePass, type StageConfig } from './stage.ts'

/** The stages that are always there, by the name they have in links. */
export const stages = { pass: thePass, mesa: theMesa, bowl: theBowl } as const satisfies Record<string, StageConfig>
export type StageName = keyof typeof stages
export const isStage = (name: string | null): name is StageName => name !== null && Object.hasOwn(stages, name)
