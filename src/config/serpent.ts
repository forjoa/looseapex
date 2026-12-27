// The serpent. Asphalt that never makes up its mind: one bend hands you to the next, and only one
// straight long enough to breathe. Its question is rhythm: the way out of a corner is the way into
// the other one.
import { straight, turn, type StageConfig } from './stage.ts'

export const theSerpent: StageConfig = {
  id: 'the serpent',
  name: 'the serpent',
  mood: 'dusk',
  version: 1,
  seed: 58,
  startAt: 40,
  finishBeforeEnd: 80,
  sections: [
    {
      surface: 'asphalt',
      width: 14,
      pieces: [
        // Up: four bends, each a little tighter. A gate always stands where the car has come to rest
        // from the last corner, never where that corner throws it out.
        straight(95, 0.5),
        turn(-52, 43, 2),
        straight(30, 2),
        turn(66, 47, 2.5),
        straight(48, 2.5, { gate: true }),
        turn(-66, 37, 3),
        straight(32, 3),
        turn(92, 30, 3),
        straight(50, 3, { gate: true }),
        // Two hairpins with a wriggle in between.
        turn(-158, 24, 2.5, { width: 16 }),
        straight(40, 3),
        turn(46, 40, 3),
        turn(-34, 50, 3),
        straight(48, 3, { gate: true }),
        turn(160, 24, 2.5, { width: 16 }),
        straight(36, 2.5),
        turn(-46, 38, 2.5),
        turn(58, 36, 2),
        straight(44, 1, { gate: true }),
        turn(-150, 26, 0.5, { width: 16 }),
        // The only real straight, over the top.
        straight(100, -0.5),
        // Down: long ones for whoever dares to throw it from one side to the other.
        turn(72, 34, -2.5, { gate: true }),
        straight(30, -3),
        turn(-78, 35, -3),
        straight(32, -3),
        turn(84, 31, -3),
        straight(38, -3, { gate: true }),
        turn(-62, 37, -3),
        straight(30, -2.5),
        turn(100, 28, -2.5),
        straight(38, -2.5, { gate: true }),
        turn(-70, 36, -2.5),
        turn(44, 53, -1),
        straight(140, 0),
      ],
    },
  ],
}
