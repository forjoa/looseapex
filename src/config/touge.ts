// The touge. A mountain road in Japan, driven the way it became famous: downhill. Asked for in the
// comments. Its question is weight: every hairpin arrives with the hill still pushing from behind.
import { straight, turn, type StageConfig } from './stage.ts'

const HAIRPIN = { width: 12.5, gate: true }

export const theTouge: StageConfig = {
  id: 'the touge',
  name: 'the touge',
  title: 'touge 峠',
  mood: 'sakura',
  version: 2,
  seed: 86,
  startAt: 40,
  finishBeforeEnd: 80,
  land: { kind: 'japan', torii: [0.03, 0.965], lamps: 34, hills: 1.7, trees: 1.7 },
  sections: [
    {
      surface: 'asphalt',
      width: 9.6,
      pieces: [
        // From the tea house at the top: two bends to warm the tyres.
        straight(120, -1),
        turn(48, 70, -4),
        straight(60, -5),
        turn(-74, 46, -5, { gate: true }),
        straight(70, -6),
        turn(56, 52, -6),
        straight(95, -7, { gate: true }),
        // Five hairpins, one under the other.
        turn(-168, 20, -4.5, HAIRPIN),
        straight(105, -7),
        turn(166, 21, -4.5, HAIRPIN),
        straight(92, -7),
        turn(-166, 19, -4.5, HAIRPIN),
        straight(112, -7),
        turn(168, 20, -4.5, HAIRPIN),
        straight(96, -7),
        turn(-162, 22, -4.5, HAIRPIN),
        // Out of the woods in long ones, for whoever still has tyres.
        straight(80, -6),
        turn(62, 62, -5, { gate: true }),
        straight(36, -5),
        turn(-70, 48, -5),
        straight(44, -4),
        turn(86, 38, -4, { gate: true }),
        straight(60, -3),
        turn(-44, 74, -2),
        straight(190, -1),
      ],
    },
  ],
}
