// The mesa. No road: a wide course from a dry riverbed to a flat summit, marked only by gates.
// Its question is momentum. Sand eats it, ledges throw it away, the last wall wants all of it.
import { straight, turn, type StageConfig } from './stage.ts'

export const theMesa: StageConfig = {
  id: 'the mesa',
  name: 'the mesa',
  mood: 'desert',
  version: 1,
  seed: 23,
  startAt: 40,
  finishBeforeEnd: 90,
  // Higher waves throw the low cars on their roof: check with tools/rollover.ts.
  wild: { whoops: 0.22, lumps: 0.36, ledges: 0.36 },
  sections: [
    {
      surface: 'sand',
      width: 24,
      pieces: [
        straight(90, 0),
        turn(-42, 95, 1),
        straight(110, 2),
        turn(62, 75, 3, { gate: true }),
        straight(80, 4),
      ],
    },
    {
      surface: 'rock',
      width: 20,
      pieces: [
        straight(50, 9, { gate: true }),
        turn(-75, 48, 10),
        straight(60, 14),
        turn(50, 50, 12, { gate: true }),
      ],
    },
    {
      surface: 'dirt',
      width: 22,
      pieces: [
        straight(90, 17),
        turn(165, 36, 9, { gate: true }),
        straight(120, 18),
        turn(-160, 36, 9, { gate: true }),
        straight(70, 20),
        // Over the crest and down the other side.
        straight(14, 22),
        straight(8, -6),
        straight(60, -15),
        straight(30, 0),
      ],
    },
    {
      surface: 'sand',
      width: 24,
      pieces: [turn(-70, 60, 3, { gate: true }), straight(90, 5)],
    },
    {
      surface: 'rock',
      width: 20,
      pieces: [turn(60, 50, 9, { gate: true }), straight(50, 12)],
    },
    {
      surface: 'dirt',
      width: 22,
      pieces: [
        // The wall.
        straight(30, 10, { gate: true }),
        straight(95, 30),
        straight(170, 1),
      ],
    },
  ],
}
