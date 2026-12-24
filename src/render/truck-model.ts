import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, loft, ring, tint } from './geo.ts'

// Original low-poly baja truck: short nose, cab in the middle, open bed with the cage and
// the spare in view, everything far above its wheels. The ground is about 0.95 m below the
// body origin.

const WHEEL_Y = -0.49
const BLUE = '#2c5aa8'
const NAVY = '#1c3566'
const SAND = '#f2d9a4'
const ORANGE = '#ff8a2b'

/** Belly to bonnet, waisted at the wheels: the fenders are separate and stand well clear. */
function hull() {
  const s = (z: number, bottom: number, top: number, w: number) => ring(z, bottom, top - 0.12, top, w - 0.08, w, w - 0.12)
  return loft([
    s(-1.02, -0.3, 0.34, 0.86), s(-0.6, -0.36, 0.42, 0.88), s(0.75, -0.36, 0.42, 0.88),
    s(1.0, -0.26, 0.42, 0.72), s(1.7, -0.2, 0.34, 0.66), s(2.12, -0.08, 0.22, 0.6),
  ])
}

const cabin = () => {
  const side = (w: number, u: number): THREE.Vector3Tuple[] => [[w, 0.4, 0.92], [u, 0.98, 0.32], [u, 0.98, -0.62], [w, 0.4, -0.86]]
  return loft([side(0.76, 0.62), side(-0.76, -0.62)])
}

export const truckShape: CarShape = {
  coat: [BLUE, NAVY],
  wheelY: WHEEL_Y,
  tail: { x: 0.74, y: 0.2, z: -2.16, w: 0.12, h: 0.24 },
  plate: { x: 0.887, y: 0.08, z: -0.04, size: 0.5, number: '58' },
  lamps: () => [
    ...[-0.48, -0.16, 0.16, 0.48].map((x) => tint(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 10).rotateX(Math.PI / 2).translate(x, 1.13, 0.31), '#fff3cf')),
    ...[1, -1].map((s) => tint(box(0.24, 0.1, 0.05, s * 0.4, 0.1, 2.13), '#fff3cf')),
  ],
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    add(BLUE, hull())
    add(P.glass, cabin())
    add(SAND, box(1.28, 0.06, 1.02, 0, 1.0, -0.15))
    // Light bar on the roof.
    add(P.cladding, box(1.3, 0.07, 0.08, 0, 1.02, 0.26))
    for (const x of [-0.48, -0.16, 0.16, 0.48]) add(P.cladding, new THREE.CylinderGeometry(0.135, 0.11, 0.12, 10).rotateX(Math.PI / 2).translate(x, 1.13, 0.24))
    for (const s of [1, -1]) {
      add(BLUE,
        beam([s * 0.77, 0.4, 0.93], [s * 0.63, 0.99, 0.32], 0.08),
        beam([s * 0.77, 0.4, -0.84], [s * 0.63, 0.99, -0.6], 0.12, 0.1))
      // Stripes along the doors.
      add(SAND, beam([s * 0.885, 0.2, 0.74], [s * 0.885, 0.2, -0.98], 0.02, 0.09))
      add(ORANGE, beam([s * 0.885, -0.2, 0.74], [s * 0.885, -0.2, -0.98], 0.02, 0.07))
      add(P.cladding, box(0.16, 0.13, 0.08, s * 0.92, 0.5, 0.72), box(0.1, 0.1, 1.5, s * 0.9, -0.36, -0.1))
      // Fenders: flat facets floating over half a metre of wheel travel.
      for (const [cz, lift] of [[frontZ, 0.3], [rearZ, 0.32]] as const) {
        const at = (k: number): THREE.Vector3Tuple => [s * 0.98, lift - Math.abs(k) ** 2.2 * 0.34, cz + k * 0.66]
        for (const [a, b] of [[-1, -0.5], [-0.5, 0.5], [0.5, 1]]) add(BLUE, beam(at(a), at(b), 0.42, 0.07))
        add(ORANGE, beam([s * 1.19, lift, cz - 0.33], [s * 1.19, lift, cz + 0.33], 0.02, 0.09))
        // Arms and the coil-over: long travel, on show.
        add(P.metal, beam([s * 0.4, -0.22, cz + 0.12], [s * 0.84, -0.48, cz], 0.07), beam([s * 0.4, -0.22, cz - 0.12], [s * 0.84, -0.48, cz], 0.07))
        add(ORANGE, beam([s * 0.62, 0.24, cz - 0.1], [s * 0.74, -0.42, cz - 0.02], 0.12))
      }
      // The bed: rails, cage, stays.
      add(NAVY, box(0.07, 0.3, 1.2, s * 0.74, 0.16, -1.58))
      add(P.cladding,
        beam([s * 0.6, 0.98, -0.66], [s * 0.62, 0.36, -2.06], 0.07),
        beam([s * 0.66, 0.1, -0.98], [s * 0.6, 0.74, -1.18], 0.06),
        beam([s * 0.3, -0.12, -2.0], [s * 0.3, -0.12, 2.1], 0.09, 0.12))
      add(NAVY, box(0.04, 0.34, 0.3, s * 0.96, -0.42, rearZ - 0.72, 0.2))
    }
    add(P.cladding,
      box(1.24, 0.07, 0.07, 0, 0.74, -1.18), box(1.3, 0.07, 0.07, 0, 0.36, -2.06), box(1.44, 0.05, 1.2, 0, 0.02, -1.58),
      box(0.96, 0.09, 0.09, 0, -0.1, 2.2), box(0.8, 0.1, 0.05, 0, 0.02, 2.13),
      box(1.0, 0.1, 0.1, 0, -0.12, -2.1), box(1.3, 0.16, 0.16, 0, -0.47, rearZ))
    add(BLUE, box(1.46, 0.24, 0.07, 0, 0.19, -2.12))
    add(P.metal, box(0.9, 0.05, 0.6, 0, -0.26, 1.96, -0.42))
    // Spare wheel lying in the bed.
    add(P.tyre, new THREE.CylinderGeometry(0.44, 0.44, 0.27, 14).rotateX(0.35).translate(0, 0.32, -1.6))
    add(P.rim, new THREE.CylinderGeometry(0.24, 0.24, 0.29, 10).rotateX(0.35).translate(0, 0.32, -1.6))
    // Bonnet: scoop and stripe.
    add(SAND, box(0.4, 0.014, 0.95, 0, 0.415, 1.4, 0.1))
    add(P.cladding, box(0.46, 0.1, 0.3, 0, 0.47, 1.12, 0.1))
  },
}
