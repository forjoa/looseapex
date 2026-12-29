// Xalapa, Veracruz: asked for by the people who live there. Down from the cathedral with its one
// tower between painted houses, past the lakes, up into the cloud forest and out through the coffee
// towards Coatepec. Its question is patience: narrow, steep, and wet where the mist hangs.
import { straight, turn, type StageConfig } from './stage.ts'

export const xalapa: StageConfig = {
  id: 'xalapa',
  name: 'xalapa',
  mood: 'chipichipi',
  version: 1,
  seed: 1313,
  startAt: 40,
  finishBeforeEnd: 90,
  land: {
    kind: 'xalapa',
    town: [0, 0.3],
    mist: 0.72,
    drizzle: 0.35,
    lake: { at: 0.355, side: 1, out: 36, radius: 25 },
    signs: [[0.045, -1, 'XALAPA', 'la Atenas veracruzana'], [0.3, 1, 'LOS LAGOS', 'paseo'], [0.455, -1, 'MACUILTÉPETL', 'cerro'], [0.7, -1, 'COATEPEC  8', 'zona de café'], [0.955, 1, 'COATEPEC', 'pueblo mágico']],
  },
  sections: [
    {
      surface: 'asphalt',
      width: 11.5,
      pieces: [
        // The old streets: straight, steep, and round a corner of somebody's house.
        straight(125, -2),
        turn(-82, 30, -3, { width: 13, gate: true }),
        straight(105, -8),
        turn(76, 32, -5, { width: 13, gate: true }),
        straight(110, -9),
        turn(38, 80, -4),
        // Along the lakes.
        straight(90, 0, { gate: true }),
        turn(-46, 85, 0),
        straight(60, 2),
      ],
    },
    {
      // Up the old volcano, under the trees, where it never quite dries.
      surface: 'wet',
      width: 11,
      pieces: [
        turn(70, 48, 6, { gate: true }),
        straight(70, 8),
        turn(-160, 22, 6, { width: 14, gate: true }),
        straight(100, 8),
        turn(158, 22, 6, { width: 14, gate: true }),
        straight(80, 7),
        turn(-64, 50, 4),
        straight(60, 1),
      ],
    },
    {
      // And down again between the rows of coffee.
      surface: 'asphalt',
      width: 11,
      pieces: [
        turn(58, 60, -4, { gate: true }),
        straight(70, -6),
        turn(-88, 40, -6),
        straight(60, -6),
        turn(80, 44, -6, { gate: true }),
        straight(50, -5),
        turn(-54, 62, -4),
        straight(200, -2),
      ],
    },
  ],
}
