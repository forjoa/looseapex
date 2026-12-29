import type { StageConfig } from '../config/stage.ts'

/** Name of the leaderboard of a stage. A new version of a stage is a new board, and tuned cars have one of their own. */
export const boardOf = (stage: Pick<StageConfig, 'id' | 'version'>, tuned = false) => `${stage.id.replace('the ', '')}:${stage.version}${tuned ? '+' : ''}`
export const isTuned = (board: string) => board.endsWith('+')
