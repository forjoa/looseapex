import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, loft, ring, tint } from './geo.ts'

// Original low-poly rally hatch: short nose, upright tail, big wing, box arches.
// The ground is about 0.61 m below the body origin.

const WHEEL_Y = -0.28
const ARCH_R = 0.42
const TEAL = '#1f8f8a'
const DARK = '#14585c'
const SUN = '#ffc23d'

function hull(frontZ: number, rearZ: number) {
  const stations: THREE.Vector3Tuple[][] = []
  const sill = -0.3
  const lerp = THREE.MathUtils.lerp
  const topAt = (z: number) => (z > 0.8 ? lerp(0.36, 0.2, (z - 0.8) / 1.05) : 0.38)
  const add = (z: number, bottom: number) => {
    const nose = THREE.MathUtils.smoothstep(z, 1.25, 1.86)
    const tail = THREE.MathUtils.smoothstep(-z, 1.4, 1.72)
    const w = 0.85 - nose * 0.12 - tail * 0.04
    const top = topAt(z)
    stations.push(ring(z, Math.max(bottom, sill + nose * 0.08), top - 0.09, top, w - 0.04, w, w - 0.11))
  }
  const arch = (cz: number) => {
    for (const k of [1, 0.72, 0.3, -0.3, -0.72, -1]) {
      const dz = k * ARCH_R
      add(cz + dz, Math.max(sill, WHEEL_Y + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dz * dz))))
    }
  }
  add(1.86, -0.18)
  add(1.76, -0.24)
  arch(frontZ)
  add(0.55, sill)
  add(-0.45, sill)
  arch(rearZ)
  add(-1.68, -0.22)
  add(-1.73, -0.12)
  return loft(stations.reverse())
}

const cabin = () => {
  const side = (w: number, u: number): THREE.Vector3Tuple[] => [[w, 0.36, 0.86], [u, 0.84, 0.16], [u, 0.83, -1.2], [w, 0.36, -1.66]]
  return loft([side(0.7, 0.57), side(-0.7, -0.57)])
}

export const hatchShape: CarShape = {
  coat: [TEAL, DARK],
  wheelY: WHEEL_Y,
  tail: { x: 0.64, y: 0.22, z: -1.72, w: 0.2, h: 0.24 },
  plate: { x: 0.856, y: 0.1, z: 0.12, size: 0.44, number: '23' },
  lamps: () => [
    ...[1, -1].map((s) => tint(box(0.26, 0.13, 0.08, s * 0.56, 0.08, 1.85, 0, s * 0.18), '#fff3cf')),
    ...[1, -1].map((s) => tint(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10).rotateX(Math.PI / 2).translate(s * 0.2, -0.1, 1.95), '#fff3cf')),
  ],
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    add(TEAL, hull(frontZ, rearZ))
    add(P.glass, cabin())
    add(P.roof, box(1.17, 0.05, 1.44, 0, 0.86, -0.52))
    // Roof scoop and the wing that says what this car is for.
    add(P.cladding, box(0.36, 0.09, 0.34, 0, 0.92, -0.05, 0.16))
    add(TEAL, box(1.42, 0.05, 0.34, 0, 1.02, -1.62, -0.12))
    add(SUN, box(1.44, 0.055, 0.07, 0, 1.0, -1.8, -0.12))
    for (const s of [1, -1]) {
      add(DARK, box(0.05, 0.24, 0.36, s * 0.71, 0.96, -1.6), beam([s * 0.4, 0.84, -1.24], [s * 0.4, 1.0, -1.56], 0.05, 0.08))
      add(TEAL,
        beam([s * 0.71, 0.36, 0.87], [s * 0.58, 0.85, 0.16], 0.07),
        beam([s * 0.7, 0.36, -1.62], [s * 0.58, 0.84, -1.18], 0.2, 0.1))
      add(P.cladding, beam([s * 0.71, 0.36, -0.42], [s * 0.585, 0.84, -0.42], 0.05, 0.09))
      add(P.cladding, box(0.16, 0.11, 0.08, s * 0.82, 0.43, 0.6), box(0.08, 0.12, 1.5, s * 0.83, -0.25, 0.04))
      // A sun-yellow stripe that kicks up towards the tail.
      add(SUN, beam([s * 0.845, -0.08, 0.72], [s * 0.852, 0.0, -0.66], 0.02, 0.09), beam([s * 0.852, 0.0, -0.66], [s * 0.82, 0.28, -1.5], 0.03, 0.11))
      for (const cz of [frontZ, rearZ]) {
        // Box arches: three flat facets, wider than the body.
        const at = (a: number): THREE.Vector3Tuple => [s * 0.85, WHEEL_Y + Math.sin(a) * 0.45, cz + Math.cos(a) * 0.46]
        for (let i = 0; i < 3; i++) add(DARK, beam(at(Math.PI * (0.04 + i * 0.307)), at(Math.PI * (0.04 + (i + 1) * 0.307)), 0.17, 0.1))
        add(SUN, box(0.2, 0.2, 0.02, s * 0.79, -0.42, cz - 0.47))
      }
    }
    add(P.cladding,
      box(1.46, 0.2, 0.18, 0, -0.17, 1.8), box(0.8, 0.12, 0.05, 0, 0.05, 1.86),
      box(1.48, 0.24, 0.18, 0, -0.17, -1.68), box(1.2, 0.06, 0.9, 0, 0, frontZ), box(1.2, 0.06, 0.9, 0, 0, rearZ))
    add(P.metal, box(0.74, 0.05, 0.3, 0, -0.29, 1.76, -0.45), box(0.13, 0.09, 0.12, -0.42, -0.25, -1.78))
    // Bonnet: two vents and an off-centre stripe.
    add(SUN, box(0.22, 0.012, 0.92, -0.3, 0.3, 1.3, 0.151))
    for (const x of [0.12, 0.42]) add(P.cladding, box(0.2, 0.02, 0.2, x, 0.325, 1.2, 0.15))
    for (const s of [1, -1]) add(P.cladding, new THREE.CylinderGeometry(0.12, 0.1, 0.12, 10).rotateX(Math.PI / 2).translate(s * 0.2, -0.1, 1.89))
  },
}
