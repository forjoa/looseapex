// The forest. A narrow dirt track between trees, in the mist. Its question is trust: the next
// corner is hidden, the note at the top says what it is, and the trees do not move.
import { straight, turn, type Section, type StageConfig } from './stage.ts'

const track = (surface: Section['surface'], ...pieces: Section['pieces']): Section => ({ surface, width: 10, pieces })

export const theForest: StageConfig = {
  id: 'the forest',
  name: 'the forest',
  mood: 'mist',
  version: 1,
  seed: 23,
  startAt: 40,
  finishBeforeEnd: 70,
  woods: { mist: 0.36, room: 4.5 },
  sections: [
    track('dirt',
      straight(125, 1),
      turn(-38, 85, 2),
      turn(62, 58, 3),
      straight(45, 4, { gate: true }),
      // Tightens: the first of two that do.
      turn(-40, 80, 3),
      turn(-58, 36, 2, { width: 11.5 }),
      straight(55, 1),
      turn(48, 70, 3),
      // Over the first crest, straight on.
      straight(50, 9, { gate: true }),
      straight(45, -7)),
    track('mud', straight(45, -3), turn(34, 95, 0), straight(20, 1)),
    track('dirt',
      turn(86, 31, 3, { width: 11.5, gate: true }),
      straight(60, 5),
      turn(-55, 52, 4),
      turn(50, 46, 3),
      turn(-64, 42, 2),
      straight(75, -2, { gate: true }),
      // The hairpin at the bottom of the hill.
      turn(-150, 20, -2, { width: 13 }),
      straight(70, 3),
      turn(52, 64, 5),
      straight(40, 6)),
    track('mud', straight(25, 1, { gate: true }), turn(46, 74, 0), straight(25, 1)),
    track('dirt',
      turn(38, 90, 3),
      turn(52, 34, 4, { width: 11.5 }),
      straight(45, 8),
      // The big jump: a kicker, and a long way down to land on.
      straight(14, 14, { width: 11.5, gate: true }),
      straight(50, -9, { width: 11.5 }),
      straight(45, -2),
      turn(-70, 44, -3),
      turn(58, 60, -2),
      straight(60, 0, { gate: true }),
      turn(-46, 100, 1),
      turn(40, 120, 1),
      straight(170, 0)),
  ],
}
