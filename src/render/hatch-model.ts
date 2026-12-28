import { palette as P } from '../config/palette.ts'
import { arches, bar, Cabin, GAP, hull, pair, patch, sides, solid, wrap } from './bodywork.ts'
import type { CarShape } from './car-model.ts'
import { beam, blob, box, roundedBar, tint } from './geo.ts'

// The sensible one: a tall, plain light-grey five-door that costs what it costs. Bare black bumpers, handles
// and mirrors, wheel covers, blanks where dearer ones have fog lamps. No wing, no stripes.
// The ground is about 0.61 m below the body origin.

const WHEEL_Y = -0.281
const [NOSE, TAIL] = [2.0, -1.92]
const RED = '#aeb3ba'
const DARK = '#8f939c'
const GLASS = '#1a212b'
const LENS = '#a8141c'
const cabin = new Cabin([0.4, 0.765], [0.94, 0.6])

export const hatchShape: CarShape = {
  coat: [RED, DARK],
  wheelY: WHEEL_Y,
  wheel: 'cover',
  nose: { x: 0.55, y: 0.12, z: NOSE },
  tail: { x: 0.685, y: 0.3, z: TAIL - 0.012, w: 0.13, h: 0.13 },
  plate: null,
  lamps: () => pair(NOSE, [[0.42, 0.165], [0.66, 0.195], [0.68, 0.06], [0.45, 0.05]], 0.032).map((g) => tint(g, '#f6f3ea')),
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    const [upper, lower] = hull(cfg, {
      wheelY: WHEEL_Y, arch: 0.365, sill: -0.29, nose: NOSE, tail: TAIL, half: 0.865, taper: [0.13, 0.06], lip: [-0.21, -0.14],
      top: [[NOSE, 0.17], [1.88, 0.24], [1.35, 0.36], [1.15, 0.4], [-1.4, 0.44], [TAIL, 0.43]],
    })
    add(RED, upper, lower)
    add(GLASS, cabin.block([[1.28, 0.38], [0.52, 0.92], [-0.5, 0.95], [-1.52, 0.92], [-1.86, 0.43]]))
    add(RED, ...cabin.lid([[0.54, 0.92], [-0.5, 0.95], [-1.6, 0.915]]))
    for (const s of sides) {
      add(RED,
        cabin.beam(s, [1.3, 0.385], [0.51, 0.93], 0.06),
        // The rear pillar, wide enough to lose a lorry behind.
        cabin.side(s, [[-1.2, 0.43], [-1.12, 0.88], [-1.56, 0.875], [-1.9, 0.43]], 0.02))
      add(GAP,
        cabin.beam(s, [-0.24, 0.41], [-0.24, 0.89], 0.03, 0.09), cabin.beam(s, [-1.0, 0.43], [-0.98, 0.88], 0.03, 0.04),
        // Black where others are painted: mirrors, handles, a strip along the doors.
        blob(0.19, 0.14, 0.11, s * 0.88, 0.52, 0.92), box(0.03, 0.035, 0.16, s * 0.87, 0.31, -0.08), box(0.03, 0.035, 0.16, s * 0.87, 0.32, -0.86),
        box(0.03, 0.075, 0.78, s * 0.868, 0.03, 0.27), box(0.03, 0.075, 0.6, s * 0.868, 0.03, -0.5), box(0.07, 0.07, 1.6, s * 0.835, -0.28, 0.03))
      for (const z of [0.7, -0.24]) add(DARK, box(0.012, 0.56, 0.014, s * 0.861, 0.1, z))
      for (const cz of [frontZ, rearZ]) add(RED, ...arches(s, cz, WHEEL_Y, 0.385, 0.85, 0.055, 0.055))
      // Big simple lamps, amber in the corner; at the back they stand upright beside the hatch.
      add('#d8dde2', wrap(s, [0.742, NOSE + 0.012, 0.06, 0.205], [0.845, 1.66, 0.16, 0.265]))
      add('#e8902a', wrap(s, [0.748, NOSE + 0.02, 0.07, 0.12], [0.822, 1.8, 0.12, 0.17]))
      add(LENS, wrap(s, [0.79, TAIL - 0.012, 0.13, 0.42], [0.85, -1.72, 0.2, 0.42]))
    }
    add(LENS, ...pair(TAIL, [[0.6, 0.42], [0.79, 0.42], [0.79, 0.13], [0.64, 0.13]], 0.012))
    add('#e9e4da', ...pair(TAIL, [[0.63, 0.215], [0.77, 0.215], [0.77, 0.16], [0.645, 0.16]], 0.018))
    add(GAP,
      ...pair(NOSE, [[0.39, 0.185], [0.72, 0.215], [0.73, 0.04], [0.42, 0.03]], 0.016),
      // A wide grille with two thin bars, the bumper that is never painted, two blanks.
      patch(1, NOSE, [[-0.38, 0.165], [0.38, 0.165], [0.33, 0.03], [-0.33, 0.03]]),
      roundedBar(1.56, 0.19, 0.19, 0, -0.205, NOSE - 0.03), roundedBar(1.62, 0.22, 0.18, 0, -0.17, TAIL + 0.04),
      ...pair(NOSE, [[0.5, -0.03], [0.68, -0.02], [0.67, -0.1], [0.48, -0.1]], 0.012))
    add('#c3c7cd', bar(NOSE, 0.36, 0.118, 0.134, 0.034), bar(NOSE, 0.345, 0.07, 0.084, 0.034))
    add('#eceff6', bar(NOSE + 0.05, 0.25, -0.2, -0.1, 0.014), bar(TAIL, 0.25, 0.1, 0.2, 0.02))
    // The hatch: its glass, a wiper, the recess for the plate, an aerial at the front of the roof.
    add(GLASS, solid([[0.6, 0.45, -1.87], [0.52, 0.83, -1.62], [-0.52, 0.83, -1.62], [-0.6, 0.45, -1.87]], [[0.6, 0.45, -1.8], [0.52, 0.83, -1.55], [-0.52, 0.83, -1.55], [-0.6, 0.45, -1.8]]))
    add(RED, box(1.12, 0.03, 0.16, 0, 0.895, -1.62, 0.12))
    add(GAP, beam([0.02, 0.47, -1.89], [0.32, 0.56, -1.83], 0.018), bar(TAIL, 0.32, 0.08, 0.22, 0.01), beam([0, 0.92, 0.2], [0, 1.1, -0.02], 0.012),
      box(1.2, 0.06, 0.86, 0, 0, frontZ), box(1.2, 0.06, 0.86, 0, 0, rearZ))
    add(P.metal, box(0.06, 0.05, 0.1, -0.5, -0.27, TAIL - 0.03))
    for (const s of sides) add(DARK, beam([s * 0.5, 0.41, 1.02], [s * 0.42, 0.305, 1.8], 0.012))
  },
}
