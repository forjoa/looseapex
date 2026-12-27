import { palette as P } from '../config/palette.ts'
import { arches, bar, Cabin, disc, GAP, hull, pair, patch, sides, solid, wrap } from './bodywork.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, tint } from './geo.ts'

// A nineties rally saloon: three boxes, a hole in the bonnet, plates of light in the bumper and a
// wing on stilts. Blue, on gold wheels. The ground is about 0.66 m below the body origin.

const WHEEL_Y = -0.327
const [NOSE, TAIL] = [2.1, -2.16]
const BLUE = '#1f45b4'
const DEEP = '#152c78'
const GLASS = '#141a26'
const RED = '#b3141c'
const cabin = new Cabin([0.28, 0.72], [0.7, 0.54])

export const boxerShape: CarShape = {
  coat: [BLUE, DEEP],
  wheelY: WHEEL_Y,
  wheel: 'gold',
  flaps: true,
  nose: { x: 0.52, y: 0.03, z: NOSE },
  tail: { x: 0.6, y: 0.155, z: TAIL - 0.015, w: 0.34, h: 0.1 },
  plate: null,
  lamps: () => [
    // Wide lamps under a heavy brow, and rally lamps as big as plates in the bumper.
    ...pair(NOSE, [[0.36, 0.075], [0.67, 0.085], [0.69, -0.025], [0.38, -0.03]], 0.03).map((g) => tint(g, '#f3f1e6')),
    ...sides.map((s) => tint(disc(0.098, 0.03, s * 0.5, -0.185, NOSE + 0.055, 12), '#fff0c0')),
  ],
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    const [upper, lower] = hull(cfg, {
      wheelY: WHEEL_Y, arch: 0.4, sill: -0.33, nose: NOSE, tail: TAIL, half: 0.85, taper: [0.12, 0.08], lip: [-0.27, -0.2],
      top: [[NOSE, 0.085], [1.95, 0.135], [0.98, 0.27], [0.8, 0.285], [-1.4, 0.3], [-2.05, 0.3], [TAIL, 0.27]],
    })
    add(BLUE, upper, lower)
    // Glass all round, then the metal over it: roof, thin front pillars, broad rear ones, no window frames.
    add(GLASS, cabin.block([[0.98, 0.27], [0.24, 0.69], [-0.66, 0.7], [-1.44, 0.29]]))
    add(BLUE, ...cabin.lid([[0.27, 0.69], [-0.2, 0.71], [-0.7, 0.7]]))
    for (const s of sides) {
      add(BLUE,
        cabin.beam(s, [1.0, 0.275], [0.24, 0.7], 0.055),
        cabin.side(s, [[-0.98, 0.28], [-0.7, 0.7], [-0.62, 0.705], [-0.72, 0.71], [-1.52, 0.29]], 0.018),
        box(0.16, 0.1, 0.1, s * 0.86, 0.345, 0.66))
      add(GAP, cabin.beam(s, [-0.2, 0.28], [-0.2, 0.69], 0.03, 0.06), cabin.beam(s, [0.9, 0.283], [-0.98, 0.292], 0.02))
      // Doors, handles, a crease, skirts.
      for (const z of [0.66, -0.2, -0.86]) add(DEEP, box(0.012, 0.44, 0.014, s * 0.846, 0.03, z))
      for (const z of [-0.05, -0.7]) add(DEEP, box(0.025, 0.03, 0.15, s * 0.845, 0.19, z))
      add(DEEP, beam([s * 0.852, 0.07, 0.84], [s * 0.852, 0.075, -0.78], 0.012, 0.03), box(0.09, 0.12, 1.62, s * 0.835, -0.305, 0.02))
      for (const cz of [frontZ, rearZ]) add(BLUE, ...arches(s, cz, WHEEL_Y, 0.425, 0.84, 0.07, 0.07))
      add(DEEP, box(0.2, 0.18, 0.02, s * 0.76, -0.45, frontZ - 0.42), box(0.2, 0.18, 0.02, s * 0.76, -0.45, rearZ - 0.42))
      // Lamp corners: amber at the front, red at the back.
      add('#e88a1c', wrap(s, [0.752, NOSE + 0.01, -0.025, 0.08], [0.842, 1.8, 0.02, 0.1]))
      add(RED, wrap(s, [0.785, TAIL - 0.012, 0.06, 0.235], [0.848, -1.86, 0.09, 0.225]))
      // The wing: two stilts, a plank wider than the boot, plates at its ends.
      add(BLUE, box(0.05, 0.27, 0.2, s * 0.56, 0.42, -1.94, 0.12), box(0.03, 0.12, 0.3, s * 0.75, 0.575, -1.99))
      // Bonnet vents.
      add(GAP, box(0.17, 0.02, 0.24, s * 0.47, 0.263, 1.13, 0.14))
    }
    add(BLUE, box(1.5, 0.045, 0.27, 0, 0.575, -1.98, -0.1), box(0.05, 0.25, 0.12, 0, 0.44, -1.96))
    // The scoop, wide open to the front.
    add(BLUE, solid([[0.25, 0.345, 1.4], [0.27, 0.23, 1.4], [-0.27, 0.23, 1.4], [-0.25, 0.345, 1.4]], [[0.23, 0.315, 0.98], [0.27, 0.26, 0.98], [-0.27, 0.26, 0.98], [-0.23, 0.315, 0.98]]))
    add(GAP, patch(1, 1.4, [[-0.215, 0.325], [0.215, 0.325], [0.23, 0.258], [-0.23, 0.258]], 0.006))
    // Face: lamp surrounds, a slot of a grille with one bar, the mouth and the pods in the bumper.
    add(GAP, ...pair(NOSE, [[0.335, 0.095], [0.705, 0.1], [0.72, -0.04], [0.345, -0.045]], 0.02), patch(1, NOSE, [[-0.31, 0.075], [0.31, 0.075], [0.27, -0.035], [-0.27, -0.035]]))
    add('#c8ccd4', bar(NOSE, 0.28, 0.012, 0.032, 0.035))
    add(BLUE, box(1.5, 0.27, 0.15, 0, -0.2, NOSE - 0.02))
    add(DEEP, box(1.48, 0.035, 0.24, 0, -0.35, NOSE))
    add(GAP, bar(NOSE + 0.055, 0.34, -0.3, -0.13, 0.006), ...sides.map((s) => disc(0.115, 0.03, s * 0.5, -0.185, NOSE + 0.045, 12)))
    // Tail: lamps, the space for a plate, bumper, one fat pipe.
    add(RED, ...pair(TAIL, [[0.4, 0.235], [0.76, 0.235], [0.77, 0.06], [0.42, 0.06]], 0.014))
    add('#e88a1c', ...pair(TAIL, [[0.41, 0.09], [0.76, 0.09], [0.76, 0.062], [0.42, 0.062]], 0.02))
    add(GAP, bar(TAIL, 0.37, 0.05, 0.2, 0.008))
    add('#eceff6', bar(TAIL, 0.25, 0.075, 0.175, 0.016))
    add(BLUE, box(1.56, 0.22, 0.14, 0, -0.13, TAIL + 0.01))
    add(P.metal, disc(0.062, 0.14, -0.52, -0.285, TAIL - 0.02))
    add(GAP, box(1.2, 0.06, 0.86, 0, -0.03, frontZ), box(1.2, 0.06, 0.86, 0, -0.03, rearZ), box(1.4, 0.1, 0.1, 0, -0.27, TAIL + 0.03))
  },
}
