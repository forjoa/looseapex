import { arches, Cabin, disc, GAP, hull, pair, sides, wrap } from './bodywork.ts'
import type { CarShape } from './car-model.ts'
import { beam, blob, box, tint } from './geo.ts'

// A little red roadster with its lamps asleep in the nose and a cloth roof: rounded everywhere
// the coupe is square, short overhangs, a smiling intake and round lamps at the back.
// The ground is about 0.59 m below the body origin.

const WHEEL_Y = -0.3
const [NOSE, TAIL] = [1.85, -1.85]
const RED = '#c01824'
const DEEP = '#7c0f18'
const BLACK = '#17171c'
const GLASS = '#141a24'
const cabin = new Cabin([0.27, 0.66], [0.62, 0.52])

export const roadsterShape: CarShape = {
  coat: [RED, DEEP],
  wheelY: WHEEL_Y,
  wheel: 'silver',
  nose: { x: 0.46, y: 0.16, z: 1.68 },
  tail: { x: 0.52, y: 0.1, z: TAIL - 0.012, w: 0.24, h: 0.09 },
  plate: null,
  // Little position lamps low in the nose, either side of the intake.
  lamps: () => pair(NOSE, [[0.5, -0.02], [0.64, -0.02], [0.64, -0.07], [0.5, -0.07]], 0.024).map((g) => tint(g, '#f2e6c8')),
  pops: {
    drop: 0.13,
    lids: (add) => {
      for (const s of sides) {
        add(RED, blob(0.3, 0.13, 0.26, s * 0.46, 0.155, 1.58))
        add(BLACK, box(0.24, 0.11, 0.02, s * 0.46, 0.15, 1.7))
      }
    },
    lamps: () => sides.map((s) => tint(disc(0.075, 0.02, s * 0.46, 0.15, 1.712, 16), '#fff3cf')),
  },
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    const [upper, lower] = hull(cfg, {
      wheelY: WHEEL_Y, arch: 0.34, sill: -0.3, nose: NOSE, tail: TAIL, half: 0.79, taper: [0.11, 0.08], lip: [-0.18, -0.15], tuck: 0.14,
      top: [[NOSE, 0.02], [1.72, 0.09], [1.1, 0.2], [0.72, 0.26], [-0.9, 0.29], [-1.7, 0.27], [TAIL, 0.22]],
    })
    add(RED, upper)
    add(DEEP, lower)
    // Glass first, then the cloth roof over the back half of it.
    add(GLASS, cabin.block([[0.74, 0.255], [0.2, 0.6], [-0.52, 0.62], [-0.98, 0.29]]))
    add(BLACK, ...cabin.lid([[0.22, 0.6], [-0.2, 0.625], [-0.56, 0.615]]))
    for (const s of sides) {
      add(BLACK, cabin.side(s, [[-0.08, 0.28], [-0.14, 0.6], [-0.56, 0.615], [-1.0, 0.29]], 0.02))
      add(RED, cabin.beam(s, [0.76, 0.26], [0.2, 0.605], 0.045))
      add(GAP, cabin.beam(s, [0.68, 0.27], [-0.92, 0.29], 0.02))
      add(RED, blob(0.16, 0.1, 0.09, s * 0.8, 0.34, 0.48))
      add(BLACK, box(0.08, 0.04, 0.06, s * 0.72, 0.29, 0.48), box(0.02, 0.025, 0.13, s * 0.785, 0.17, -0.32))
      for (const z of [0.52, -0.5]) add(DEEP, box(0.01, 0.34, 0.012, s * 0.788, 0.02, z))
      add(RED, ...arches(s, frontZ, WHEEL_Y, 0.355, 0.775, 0.04, 0.04), ...arches(s, rearZ, WHEEL_Y, 0.355, 0.775, 0.04, 0.04))
      add('#8d9096', box(0.3, 0.012, 0.25, s * 0.46, 0.1, 1.58, 0.1))
      add('#e88a1c', wrap(s, [0.68, NOSE + 0.01, -0.1, -0.05], [0.76, 1.66, -0.1, -0.05]))
      // Round tail lamps, the pair of them the whole signature from behind.
      add('#a8141c', disc(0.085, 0.03, s * 0.52, 0.1, TAIL - 0.005, 16))
      add('#e8ecf2', disc(0.038, 0.034, s * 0.52, 0.1, TAIL - 0.008, 12))
    }
    // The smiling intake, a chin under it, plate and exhaust at the back.
    add(BLACK, blob(0.86, 0.2, 0.1, 0, -0.13, NOSE - 0.02), box(1.34, 0.06, 0.14, 0, -0.27, NOSE - 0.06))
    add('#eceff6', box(0.44, 0.1, 0.02, 0, -0.02, TAIL - 0.015))
    add(DEEP, box(1.44, 0.13, 0.16, 0, -0.14, TAIL + 0.03))
    add('#b9b4ab', disc(0.032, 0.13, -0.42, -0.23, TAIL - 0.02))
    add(GAP, box(1.1, 0.06, 0.74, 0, -0.04, frontZ), box(1.1, 0.06, 0.74, 0, -0.04, rearZ))
    for (const s of sides) add(DEEP, beam([s * 0.44, 0.27, 0.86], [s * 0.38, 0.2, 1.55], 0.012))
  },
}
