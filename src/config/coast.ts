// The coast. Wide, fast asphalt with the sea on the left all the way. Its question is nerve:
// nearly every corner can be taken faster than it looks, and two of them cannot.
import { straight, turn, type StageConfig } from './stage.ts'

export const theCoast: StageConfig = {
  id: 'the coast',
  name: 'the coast',
  mood: 'coast',
  version: 1,
  seed: 41,
  startAt: 40,
  finishBeforeEnd: 100,
  // The road must keep heading roughly along +Z: left of it is water, right of it is land.
  sea: { level: -9, lighthouse: 0.385, houses: [0.05, 0.075, 0.1, 0.24, 0.27, 0.56, 0.68, 0.71, 0.9, 0.93] },
  sections: [
    {
      surface: 'asphalt',
      width: 14,
      pieces: [
        straight(170, 0),
        turn(-35, 190, 1),
        turn(58, 150, 5, { gate: true }),
        straight(120, 9),
        turn(32, 230, 6),
        // The road swings round the first headland, high above the water.
        turn(-82, 112, 3, { gate: true }),
        straight(190, -6),
        turn(46, 100, -6, { gate: true }),
        turn(-52, 135, -4),
        straight(90, -2),
        // Down to the cove and out again: the two real corners.
        turn(78, 62, 1, { width: 15, gate: true }),
        straight(50, 4),
        turn(-80, 56, 5, { width: 15, gate: true }),
        straight(140, 5),
        turn(52, 165, 3),
        // Over the crest, flat out, down to the beach.
        straight(90, 5, { gate: true }),
        straight(200, -6),
        turn(-46, 130, -4),
        turn(62, 110, -1, { gate: true }),
        turn(-36, 210, 0),
        straight(300, 0),
      ],
    },
  ],
}
