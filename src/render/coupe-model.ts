import { palette as P } from '../config/palette.ts'
import { arches, bar, Cabin, disc, GAP, hull, pair, patch, sides, wrap } from './bodywork.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, tint } from './geo.ts'

// An eighties coupe drawn with a ruler: white over black, a flat nose with the lamps asleep in it,
// small wheels, and glass all the way down to the tail. The ground is 0.59 m below the body origin.

const WHEEL_Y = -0.289
const [NOSE, TAIL] = [2.0, -2.08]
const WHITE = '#eef0f2'
const BLACK = '#1d1d22'
const GLASS = '#161c26'
const RED = '#b0161c'
const cabin = new Cabin([0.27, 0.7], [0.72, 0.555])

export const coupeShape: CarShape = {
  coat: [WHITE, BLACK],
  wheelY: WHEEL_Y,
  wheel: 'eight',
  nose: { x: 0.51, y: 0.21, z: 1.79 },
  tail: { x: 0.56, y: 0.13, z: TAIL - 0.012, w: 0.3, h: 0.1 },
  plate: null,
  // Position lamps in the black band of the nose.
  lamps: () => pair(NOSE, [[0.5, 0.02], [0.7, 0.02], [0.7, -0.035], [0.5, -0.035]], 0.026).map((g) => tint(g, '#f2e6c8')),
  pops: {
    drop: 0.15,
    lids: (add) => {
      for (const s of sides) {
        add(WHITE, box(0.31, 0.15, 0.24, s * 0.51, 0.215, 1.67, 0.07))
        add(BLACK, box(0.29, 0.125, 0.02, s * 0.51, 0.21, 1.785))
      }
    },
    lamps: () => sides.map((s) => tint(box(0.23, 0.09, 0.02, s * 0.51, 0.21, 1.793), '#fff3cf')),
  },
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    const [upper, lower] = hull(cfg, {
      wheelY: WHEEL_Y, arch: 0.35, sill: -0.31, nose: NOSE, tail: TAIL, half: 0.81, taper: [0.07, 0.05], lip: [-0.2, -0.16], tuck: 0.08, square: true,
      top: [[NOSE, 0.1], [1.9, 0.125], [0.84, 0.25], [0.6, 0.265], [-1.8, 0.3], [TAIL, 0.29]],
    })
    add(WHITE, upper)
    add(BLACK, lower)
    add(GLASS, cabin.block([[0.86, 0.255], [0.2, 0.705], [-0.62, 0.72], [-1.84, 0.31]]))
    add(WHITE, ...cabin.lid([[0.22, 0.705], [-0.2, 0.722], [-0.68, 0.715]]))
    for (const s of sides) {
      add(WHITE,
        cabin.beam(s, [0.88, 0.26], [0.2, 0.715], 0.05),
        // One long door, a small window behind it, and the pillar that runs out into the tail.
        cabin.side(s, [[-1.12, 0.29], [-0.8, 0.66], [-0.6, 0.725], [-0.72, 0.725], [-1.92, 0.3]], 0.018))
      add(BLACK,
        cabin.beam(s, [-0.42, 0.275], [-0.44, 0.71], 0.035, 0.09), cabin.beam(s, [0.8, 0.268], [-1.1, 0.29], 0.02),
        box(0.15, 0.09, 0.09, s * 0.81, 0.34, 0.54), beam([s * 0.812, 0.066, 0.86], [s * 0.812, 0.066, -0.78], 0.03, 0.035),
        box(0.02, 0.028, 0.14, s * 0.808, 0.19, -0.3))
      for (const z of [0.6, -0.42]) add('#b9bcc2', box(0.01, 0.19, 0.012, s * 0.805, 0.17, z))
      add(BLACK, ...arches(s, frontZ, WHEEL_Y, 0.365, 0.795, 0.04, 0.04), ...arches(s, rearZ, WHEEL_Y, 0.365, 0.795, 0.04, 0.04))
      // Seams of the sleeping lamps.
      add('#8d9096', box(0.335, 0.012, 0.27, s * 0.51, 0.148, 1.67, 0.118))
      add('#e88a1c', wrap(s, [0.752, NOSE + 0.02, -0.18, -0.12], [0.8, 1.8, -0.18, -0.12]), ...[patch(s, NOSE + 0.08, [[0.5, -0.115], [0.68, -0.115], [0.68, -0.165], [0.5, -0.165]], 0.008)])
      add(RED, wrap(s, [0.765, TAIL - 0.01, 0.07, 0.21], [0.803, -1.88, 0.08, 0.2]))
    }
    // Nose: a black band with a slot in it, the square bumper, a chin.
    add(BLACK, bar(NOSE, 0.74, -0.055, 0.055, 0.012), box(1.58, 0.14, 0.2, 0, -0.14, NOSE - 0.02), box(1.5, 0.07, 0.12, 0, -0.27, NOSE - 0.03))
    add('#3d3f46', bar(NOSE, 0.4, -0.03, 0.035, 0.02))
    add('#eceff6', bar(NOSE + 0.08, 0.25, -0.19, -0.095, 0.008), bar(TAIL, 0.24, 0.07, 0.165, 0.022))
    // Tail: wide lamps joined by a black panel, bumper, a small lip over it all.
    add(BLACK, bar(TAIL, 0.75, 0.045, 0.225, 0.008), box(1.56, 0.15, 0.18, 0, -0.1, TAIL + 0.02))
    add(RED, ...pair(TAIL, [[0.38, 0.205], [0.74, 0.205], [0.74, 0.065], [0.38, 0.065]], 0.014))
    add('#e88a1c', ...pair(TAIL, [[0.6, 0.095], [0.74, 0.095], [0.74, 0.067], [0.6, 0.067]], 0.02))
    add(BLACK, box(1.36, 0.035, 0.18, 0, 0.335, TAIL + 0.08, 0.16))
    add(P.metal, disc(0.035, 0.14, -0.46, -0.24, TAIL - 0.02))
    add(GAP, box(1.16, 0.06, 0.8, 0, -0.03, frontZ), box(1.16, 0.06, 0.8, 0, -0.03, rearZ))
  },
}
