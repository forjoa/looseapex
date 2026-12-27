// Circuits after the first (hills.ts), in the order they came. One question each.
import { ardennes, proving, quarry, wood } from './lines.ts'
import type { StageConfig } from './stage.ts'

const lap = { startAt: 0, finishBeforeEnd: 0, sections: [], version: 1 } as const

/** Small, flat, and nothing to hide a mistake behind. Its question is patience with the gas. */
export const theProvingGround: StageConfig = {
  ...lap, id: 'the proving ground', name: 'the proving ground', mood: 'noon', seed: 83,
  circuit: { line: proving, runUp: 130, width: 11, surfaces: [[0, 'asphalt']], sectors: [620, 1300], hills: 0.12, trees: 0.7 },
}

/** Seven kilometres of fast bends through deep valleys. Its question is how long the foot stays down. */
export const theArdennes: StageConfig = {
  ...lap, id: 'the ardennes', name: 'the ardennes', mood: 'golden', seed: 97,
  circuit: { line: ardennes, runUp: 180, width: 13, surfaces: [[0, 'asphalt']], sectors: [2280, 4900], hills: 0.55, trees: 1.5 },
}

/**
 * One part of a much longer loop through the woods, driven from end to end: up to the banked stone
 * bowl, over the hill and down. Its question is memory. The next part can start where this one stops.
 */
export const theOldWood: StageConfig = {
  ...lap, id: 'the old wood', name: 'the old wood', mood: 'dawn', seed: 109, startAt: 40, finishBeforeEnd: 70,
  circuit: { line: wood, width: 9.5, surfaces: [[0, 'asphalt']], banks: [[565, 680, 0.26]], sectors: [1000, 2250], hills: 0.5, trees: 2 },
}

/** Rallycross: asphalt and dirt in one lap, and a jump. Its question is which of the two you are on. */
export const theQuarry: StageConfig = {
  ...lap, id: 'the quarry', name: 'the quarry', mood: 'dusk', seed: 127,
  circuit: { line: quarry, runUp: 120, width: 13, surfaces: [[0, 'asphalt'], [190, 'dirt'], [560, 'asphalt'], [735, 'dirt'], [1010, 'asphalt']], sectors: [480, 960], hills: 1, trees: 0.35 },
}
