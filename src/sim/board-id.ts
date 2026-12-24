import type { StageConfig } from '../config/stage.ts'

/** Name of the leaderboard of a stage. A new version of a stage is a new board. */
export const boardOf = (stage: Pick<StageConfig, 'id' | 'version'>) => `${stage.id.replace('the ', '')}:${stage.version}`
