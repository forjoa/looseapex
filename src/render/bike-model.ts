import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, loft, merge, tint } from './geo.ts'

// Original low-poly rally motorcycle and its rider, up on the pegs. The ground is about
// 0.72 m below the body origin; the axles sit at WHEEL_Y.

const WHEEL_Y = -0.38
const SUN = '#f5b916'
const DARK = '#1d1c22'
const SUIT = '#33384a'
const PALE = '#f4efe2'

/** Closed prism from half widths at a list of (z, y) corners, front to back. */
const slab = (corners: [number, number, number][]) => loft([1, -1].map((s) => corners.map(([z, y, w]): THREE.Vector3Tuple => [s * w, y, z])))

export const bikeShape: CarShape = {
  coat: [SUN],
  wheelY: WHEEL_Y,
  tail: { x: 0.03, y: 0.4, z: -0.97, w: 0.1, h: 0.05 },
  plate: { x: 0.142, y: 0.27, z: -0.56, size: 0.24, number: '12' },
  lamps: () => [1, -1].map((s) => tint(box(0.08, 0.1, 0.03, s * 0.055, 0.45, 0.705, -0.2), '#fff3cf')),
  body(add) {
    // Tower: screen, lamp mask, and the tank flowing into the seat.
    add(SUN,
      slab([[0.66, 0.56, 0.1], [0.72, 0.38, 0.12], [0.5, 0.12, 0.17], [0.28, 0.02, 0.17], [0.02, 0.2, 0.13], [0.02, 0.38, 0.12], [0.3, 0.52, 0.16]]),
      slab([[-0.3, 0.34, 0.1], [-0.3, 0.2, 0.12], [-0.74, 0.18, 0.12], [-1.0, 0.36, 0.05], [-0.98, 0.43, 0.05], [-0.7, 0.38, 0.1]]))
    add(DARK,
      slab([[0.08, 0.43, 0.1], [0.08, 0.33, 0.13], [-0.7, 0.32, 0.12], [-0.72, 0.42, 0.09]]),
      box(0.2, 0.19, 0.025, 0, 0.45, 0.685, -0.2))
    add(P.glass, slab([[0.5, 0.82, 0.075], [0.7, 0.55, 0.1], [0.67, 0.54, 0.1], [0.47, 0.81, 0.075]]))
    // Engine, bash plate, frame, swingarm.
    add(P.metal,
      box(0.25, 0.3, 0.36, 0, -0.2, 0.04), box(0.16, 0.26, 0.17, 0, 0.0, 0.16, 0.3),
      box(0.29, 0.03, 0.56, 0, -0.39, 0.08), box(0.27, 0.03, 0.2, 0, -0.31, 0.43, -0.85))
    for (const s of [1, -1]) {
      add(DARK,
        beam([s * 0.09, 0.36, 0.42], [s * 0.13, -0.1, 0.32], 0.045), beam([s * 0.12, 0.26, -0.02], [s * 0.12, -0.24, -0.16], 0.05),
        beam([s * 0.1, -0.24, -0.12], [s * 0.1, WHEEL_Y, -0.74], 0.045, 0.08), beam([s * 0.09, 0.22, -0.22], [s * 0.09, -0.26, -0.5], 0.035),
        box(0.12, 0.03, 0.06, s * 0.2, -0.27, -0.17))
      // Hand guards.
      add(SUN, box(0.13, 0.09, 0.03, s * 0.36, 0.62, 0.47, 0, s * 0.35))
    }
    // Forearms and gloves: what the rider sees of themself.
    for (const s of [1, -1]) {
      add(SUIT, beam([s * 0.4, 0.8, 0.12], [s * 0.34, 0.65, 0.34], 0.09))
      add(DARK, box(0.09, 0.08, 0.1, s * 0.34, 0.64, 0.35))
    }
    add(DARK, beam([-0.41, 0.62, 0.35], [0.41, 0.62, 0.35], 0.035), beam([0, 0.62, 0.36], [0, 0.4, 0.45], 0.09))
    add(P.metal, beam([-0.15, -0.16, 0.1], [-0.17, 0.02, -0.4], 0.055), beam([-0.17, 0.02, -0.4], [-0.18, 0.14, -0.86], 0.1))

  },
  rider(add) {
    // Knees on the tank, chest low, elbows out.
    for (const s of [1, -1]) {
      add(SUIT,
        beam([s * 0.13, 0.52, -0.36], [s * 0.22, 0.24, 0.06], 0.16, 0.17), beam([s * 0.22, 0.24, 0.06], [s * 0.21, -0.14, -0.17], 0.12, 0.13),
        beam([s * 0.2, 1.02, 0.02], [s * 0.4, 0.8, 0.12], 0.11))
      add(DARK, box(0.1, 0.09, 0.28, s * 0.21, -0.21, -0.12))
      add(SUN, box(0.13, 0.12, 0.05, s * 0.23, 0.26, 0.14, 0.5), box(0.1, 0.05, 0.12, s * 0.22, 1.08, 0.01, 0, 0, s * -0.5))
    }
    add(SUIT, slab([[-0.2, 0.48, 0.15], [-0.5, 0.5, 0.15], [-0.28, 1.0, 0.2], [-0.04, 1.14, 0.17], [0.14, 1.02, 0.19], [0.0, 0.74, 0.16]]))
    add(SUN, slab([[-0.42, 0.72, 0.13], [-0.45, 0.74, 0.13], [-0.27, 1.04, 0.15], [-0.22, 1.02, 0.15]]))
    add(SUIT, box(0.15, 0.14, 0.15, 0, 1.12, 0.08, 0.3))
    // Helmet with a peak.
    add(PALE, new THREE.IcosahedronGeometry(0.158, 1).scale(0.92, 1, 1.12).translate(0, 1.27, 0.16), box(0.13, 0.1, 0.12, 0, 1.185, 0.29, 0.2))
    add(DARK, box(0.225, 0.09, 0.1, 0, 1.285, 0.275))
    add(SUN, box(0.2, 0.022, 0.2, 0, 1.385, 0.33, -0.12), box(0.05, 0.02, 0.3, 0, 1.425, 0.12))
  },
}

/** What turns with the front wheel, around its axle: fork legs and the high beak. */
export const bikeFork = () => merge([
  ...[1, -1].flatMap((s) => [
    tint(beam([s * 0.1, 0, 0], [s * 0.1, 0.42, -0.14], 0.06), DARK),
    tint(beam([s * 0.1, 0.42, -0.14], [s * 0.1, 0.92, -0.31], 0.05), '#c99a3a'),
  ]),
  tint(box(0.26, 0.05, 0.1, 0, 0.72, -0.24), DARK),
  tint(box(0.15, 0.03, 0.52, 0, 0.45, 0.06, 0.12), SUN),
])

/** Axle along X: knobbly tyre, thin rim, wire spokes and a disc. */
export function bikeWheel(r: number, w: number) {
  const profile = [[r * 0.8, -w * 0.7], [r * 0.95, -w], [r, -w * 0.5], [r, w * 0.5], [r * 0.95, w], [r * 0.8, w * 0.7], [r * 0.8, -w * 0.7]]
  const parts = [
    tint(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 18).rotateZ(-Math.PI / 2), P.tyre),
    tint(new THREE.TorusGeometry(r * 0.79, 0.018, 4, 18).rotateY(Math.PI / 2), SUN),
    tint(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8).rotateZ(Math.PI / 2), P.metal),
    tint(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.012, 14).rotateZ(Math.PI / 2).translate(0.06, 0, 0), P.metal),
  ]
  for (let i = 0; i < 10; i++) parts.push(tint(box(0.012, r * 0.76, 0.014, i % 2 ? 0.025 : -0.025, r * 0.4, 0).rotateX((i / 10) * Math.PI * 2), P.rim))
  for (let i = 0; i < 18; i++) parts.push(tint(box(w * 1.7, 0.022, 0.045, 0, r + 0.004, 0).rotateX((i / 18) * Math.PI * 2), DARK))
  return merge(parts)
}
