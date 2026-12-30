// The hills. A short lap over dry hills: a blind crest, and right behind it the ground falls away
// to the left and then to the right. Its question is trust: brake for a corner nobody can see yet.
import { hills } from './lines.ts'
import type { StageConfig } from './stage.ts'

export const theHills: StageConfig = {
  id: 'the hills',
  name: 'the hills',
  mood: 'dry',
  version: 3,
  seed: 71,
  startAt: 0,
  finishBeforeEnd: 0,
  sections: [],
  circuit: {
    line: hills,
    runUp: 200,
    width: 12,
    surfaces: [[0, 'asphalt']],
    sectors: [1000, 2150],
    hills: 0.4,
    trees: 0.45,
  },
}
