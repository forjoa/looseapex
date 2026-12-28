import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import { bar, Cabin, GAP, pair, patch, sides } from './bodywork.ts'
import type { CarShape } from './car-model.ts'
import { beam, blob, box, loft, ring, roundedBar, tint } from './geo.ts'

// A small pickup that went to live in the desert: blunt nose, arches out to the tyres, a bar of
// light on the roof, and a bed with nothing in it but tubes and the spare. Everything hangs far
// above its wheels. The ground is about 0.95 m below the body origin.

const WHEEL_Y = -0.486
const [NOSE, TAIL] = [2.08, -2.14]
const ORANGE = '#eef0f2'
const DEEP = '#9aa0a8'
const GLASS = '#1b222c'
const cabin = new Cabin([0.42, 0.79], [0.98, 0.64])

/** Belly to bonnet, waisted at the wheels: the fenders are separate and stand well clear. */
function front() {
  const s = (z: number, bottom: number, top: number, w: number) => ring(z, bottom, top - 0.11, top, w - 0.07, w, w - 0.1)
  return loft([
    s(-1.02, -0.3, 0.4, 0.88), s(-0.6, -0.36, 0.42, 0.89), s(0.1, -0.36, 0.43, 0.89), s(0.78, -0.36, 0.43, 0.89),
    s(1.0, -0.26, 0.44, 0.77), s(1.4, -0.22, 0.42, 0.765), s(1.75, -0.2, 0.4, 0.76), s(1.95, -0.15, 0.365, 0.75),
    s(2.03, -0.11, 0.33, 0.74), s(NOSE, -0.08, 0.3, 0.73),
  ])
}

export const truckShape: CarShape = {
  coat: [ORANGE, DEEP],
  wheelY: WHEEL_Y,
  wheel: 'bead',
  flaps: true,
  nose: { x: 0.57, y: 0.18, z: NOSE },
  tail: { x: 0.76, y: 0.2, z: TAIL - 0.02, w: 0.12, h: 0.26 },
  plate: { x: 0.897, y: 0.08, z: -0.04, size: 0.46, number: '58' },
  lamps: () => [
    // One long bar of light over the windscreen, and eyes set deep in the corners.
    tint(box(1.12, 0.055, 0.02, 0, 1.115, 0.375), '#fff6dc'),
    ...[-0.42, -0.14, 0.14, 0.42].map((lx) => tint(new THREE.CylinderGeometry(0.068, 0.068, 0.02, 12).rotateX(Math.PI / 2).translate(lx, 1.16, 0.39), '#fff6dc')),
    ...pair(NOSE, [[0.47, 0.235], [0.68, 0.235], [0.68, 0.13], [0.5, 0.115]], 0.026).map((g) => tint(g, '#fff3cf')),
    ...sides.map((s) => tint(box(0.16, 0.06, 0.02, s * 0.4, -0.13, NOSE + 0.17), '#ffdf9a')),
  ],
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    add(ORANGE, front())
    add(GLASS, cabin.block([[0.94, 0.42], [0.36, 0.96], [-0.62, 0.97], [-0.82, 0.42]]))
    add(ORANGE, ...cabin.lid([[0.38, 0.965], [-0.1, 0.985], [-0.66, 0.965]]))
    add(GAP, box(1.2, 0.085, 0.07, 0, 1.115, 0.335), ...sides.map((s) => box(0.04, 0.1, 0.06, s * 0.56, 1.04, 0.33)))
    for (const s of sides) {
      add(ORANGE,
        cabin.beam(s, [0.96, 0.42], [0.36, 0.975], 0.075),
        cabin.side(s, [[-0.34, 0.42], [-0.42, 0.97], [-0.66, 0.965], [-0.86, 0.42]], 0.018))
      add(GAP, blob(0.18, 0.17, 0.1, s * 0.95, 0.53, 0.72), box(0.03, 0.04, 0.17, s * 0.895, 0.24, -0.2), beam([s * 0.94, -0.36, 0.78], [s * 0.94, -0.36, -0.86], 0.09))
      for (const z of [0.76, -0.36]) add(DEEP, box(0.012, 0.6, 0.014, s * 0.891, 0.1, z))
      // Arches out to the tyres, dark plastic along their edge.
      for (const [cz, lift] of [[frontZ, 0.31], [rearZ, 0.33]] as const) {
        const at = (k: number, x = 0.98, up = 0): THREE.Vector3Tuple => [s * x, lift + up - Math.abs(k) ** 2.2 * 0.36, cz + k * 0.66]
        for (const [a, b] of [[-1, -0.72], [-0.72, -0.36], [-0.36, 0.36], [0.36, 0.72], [0.72, 1]]) {
          add(ORANGE, beam(at(a), at(b), 0.42, 0.06))
          add(GAP, beam(at(a, 1.185, -0.02), at(b, 1.185, -0.02), 0.035, 0.12))
        }
        // Arms and the coil-over: long travel, on show.
        add(P.metal, beam([s * 0.4, -0.22, cz + 0.12], [s * 0.84, -0.48, cz], 0.07), beam([s * 0.4, -0.22, cz - 0.12], [s * 0.84, -0.48, cz], 0.07))
        add('#f2c230', beam([s * 0.62, 0.24, cz - 0.1], [s * 0.74, -0.42, cz - 0.02], 0.12))
      }
      // The bed: low sides, a cage running back from the roof, a chassis rail.
      add(ORANGE, box(0.06, 0.3, 1.14, s * 0.76, 0.2, -1.59))
      add(GAP,
        beam([s * 0.6, 0.97, -0.68], [s * 0.64, 0.4, -2.04], 0.065), beam([s * 0.68, 0.1, -0.98], [s * 0.6, 0.74, -1.2], 0.055),
        beam([s * 0.3, -0.12, -2.0], [s * 0.3, -0.12, 2.0], 0.09, 0.12), box(0.24, 0.32, 0.02, s * 0.96, -0.42, rearZ - 0.74, 0.2),
        // Lamp pockets.
        patch(s, NOSE, [[0.44, 0.27], [0.72, 0.27], [0.72, 0.1], [0.48, 0.09]], 0.014))
      add('#a8141c', box(0.13, 0.28, 0.05, s * 0.76, 0.2, TAIL))
    }
    // The grille: a tall trapezoid, wider at the foot, framed.
    add('#4a4a52', patch(1, NOSE, [[-0.35, 0.295], [0.35, 0.295], [0.45, 0.0], [-0.45, 0.0]], 0.022))
    add('#141419', patch(1, NOSE, [[-0.31, 0.265], [0.31, 0.265], [0.4, 0.03], [-0.4, 0.03]], 0.03))
    for (const y of [0.2, 0.145, 0.09]) add('#4a4a52', bar(NOSE, 0.32, y - 0.008, y + 0.008, 0.038))
    // Tubes and a skid plate for a bumper.
    add(GAP,
      beam([-0.62, -0.13, NOSE + 0.12], [0.62, -0.13, NOSE + 0.12], 0.08), beam([-0.4, 0.05, NOSE + 0.13], [0.4, 0.05, NOSE + 0.13], 0.05),
      ...sides.flatMap((s) => [beam([s * 0.4, 0.05, NOSE + 0.13], [s * 0.5, -0.13, NOSE + 0.12], 0.05), beam([s * 0.62, -0.13, NOSE + 0.12], [s * 0.5, -0.1, NOSE - 0.2], 0.07)]),
      box(1.2, 0.065, 0.065, 0, 0.75, -1.2), box(1.32, 0.065, 0.065, 0, 0.4, -2.04), box(1.48, 0.05, 1.14, 0, 0.05, -1.59),
      box(1.1, 0.1, 0.1, 0, -0.1, -2.12), box(1.3, 0.16, 0.16, 0, -0.47, rearZ))
    add(ORANGE, roundedBar(1.44, 0.28, 0.08, 0, 0.2, -2.12))
    add(DEEP, box(0.9, 0.09, 0.02, 0, 0.23, -2.155))
    add('#6a7078', box(0.92, 0.05, 0.62, 0, -0.27, 1.95, -0.42))
    // Two spares, tied down in the bed, Dakar style.
    for (const sx of [-0.34, 0.34]) {
      add(P.tyre, new THREE.CylinderGeometry(0.42, 0.42, 0.24, 14).rotateX(0.5).translate(sx, 0.4, -1.62))
      add('#4a4a52', new THREE.CylinderGeometry(0.24, 0.24, 0.26, 10).rotateX(0.5).translate(sx, 0.4, -1.62))
    }
    // Four round lamps on the roof bar, over the windscreen.
    for (const lx of [-0.42, -0.14, 0.14, 0.42]) {
      add(GAP, new THREE.CylinderGeometry(0.085, 0.095, 0.09, 12).rotateX(Math.PI / 2).translate(lx, 1.16, 0.34))
    }
    // Bonnet with a bulge.
    add(ORANGE, blob(0.66, 0.09, 0.96, 0, 0.44, 1.42))
    add(GAP, box(0.36, 0.03, 0.05, 0, 0.462, 1.9, 0.05))
  },
}
