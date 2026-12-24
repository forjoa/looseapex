import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, loft, ring, tint } from './geo.ts'

// Original low-poly drift coupe: long flat bonnet, lamps up, small cabin far back, fat rear
// arches and a duck tail. The ground is about 0.61 m below the body origin.

const WHEEL_Y = -0.29
const ARCH_R = 0.39
const PLUM = '#6a3fb0'
const DEEP = '#3f2574'
const LIME = '#c8f04a'

function hull(frontZ: number, rearZ: number) {
  const stations: THREE.Vector3Tuple[][] = []
  const sill = -0.33
  const { lerp, smoothstep } = THREE.MathUtils
  const topAt = (z: number) => (z > 0.55 ? lerp(0.27, 0.08, (z - 0.55) / 1.55) : z > -1.35 ? 0.28 : 0.3)
  const add = (z: number, bottom: number) => {
    const nose = smoothstep(z, 1.55, 2.1)
    const tail = smoothstep(-z, 1.6, 2.0)
    const w = 0.84 - nose * 0.12 - tail * 0.05
    const top = topAt(z)
    stations.push(ring(z, Math.max(bottom, sill + nose * 0.05), Math.max(top - 0.07, 0.07), Math.max(top, 0.1), w - 0.03, w, w - 0.1))
  }
  const arch = (cz: number) => {
    for (const k of [1, 0.72, 0.3, -0.3, -0.72, -1]) {
      const dz = k * ARCH_R
      add(cz + dz, Math.max(sill, WHEEL_Y + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dz * dz))))
    }
  }
  add(2.1, -0.2)
  add(1.98, -0.27)
  arch(frontZ)
  add(0.6, sill)
  add(-0.5, sill)
  arch(rearZ)
  add(-1.88, -0.24)
  add(-2.0, -0.12)
  return loft(stations.reverse())
}

const cabin = () => {
  const side = (w: number, u: number): THREE.Vector3Tuple[] => [[w, 0.25, 0.52], [u, 0.66, -0.16], [u, 0.65, -0.86], [w, 0.27, -1.6]]
  return loft([side(0.7, 0.54), side(-0.7, -0.54)])
}

export const coupeShape: CarShape = {
  coat: [PLUM, DEEP],
  wheelY: WHEEL_Y,
  tail: { x: 0.52, y: 0.14, z: -2.0, w: 0.4, h: 0.1 },
  plate: { x: 0.846, y: 0.05, z: -0.08, size: 0.4, number: '31' },
  wheel: 'twotone',
  lamps: () => [1, -1].map((s) => tint(box(0.27, 0.13, 0.02, s * 0.52, 0.245, 1.79), '#fff3cf')),
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    add(PLUM, hull(frontZ, rearZ))
    add(P.glass, cabin())
    add(PLUM, box(1.1, 0.045, 0.76, 0, 0.67, -0.51))
    // Duck tail, with a bright lip.
    add(PLUM, box(1.4, 0.05, 0.32, 0, 0.36, -1.9, 0.3))
    add(LIME, box(1.4, 0.05, 0.035, 0, 0.41, -2.05, 0.3))
    for (const s of [1, -1]) {
      // Lamp housings, up.
      add(PLUM, box(0.33, 0.19, 0.24, s * 0.52, 0.235, 1.665))
      add(P.cladding, box(0.31, 0.17, 0.02, s * 0.52, 0.24, 1.782))
      add(PLUM,
        beam([s * 0.71, 0.25, 0.53], [s * 0.55, 0.67, -0.16], 0.06),
        beam([s * 0.7, 0.27, -1.58], [s * 0.55, 0.66, -0.86], 0.17, 0.08))
      add(P.cladding, beam([s * 0.71, 0.26, -0.7], [s * 0.555, 0.65, -0.66], 0.04, 0.08))
      add(PLUM, box(0.17, 0.1, 0.09, s * 0.8, 0.34, 0.32))
      add(DEEP, box(0.1, 0.09, 1.62, s * 0.82, -0.31, 0.04))
      // One line from the front wheel to the tail.
      add(LIME, beam([s * 0.836, -0.17, 0.86], [s * 0.838, -0.17, -0.76], 0.02, 0.06))
      // Bolted-on arches, wider at the back.
      for (const [cz, out] of [[frontZ, 0.84], [rearZ, 0.87]] as const) {
        const at = (a: number): THREE.Vector3Tuple => [s * out, WHEEL_Y + Math.sin(a) * 0.41, cz + Math.cos(a) * 0.42]
        for (let i = 0; i < 5; i++) add(DEEP, beam(at(Math.PI * (0.03 + i * 0.188)), at(Math.PI * (0.03 + (i + 1) * 0.188)), out > 0.85 ? 0.17 : 0.13, 0.08))
      }
      add(P.metal, new THREE.CylinderGeometry(0.055, 0.055, 0.14, 8).rotateX(Math.PI / 2).translate(s * 0.13 - 0.44, -0.27, -2.03))
    }
    add(DEEP,
      box(1.5, 0.05, 0.3, 0, -0.33, 2.02), box(1.42, 0.14, 0.12, 0, -0.27, -1.99))
    add(P.cladding,
      box(0.96, 0.13, 0.05, 0, -0.17, 2.09), box(1.5, 0.12, 0.05, 0, 0.14, -1.985),
      box(1.2, 0.06, 0.86, 0, -0.03, frontZ), box(1.2, 0.06, 0.86, 0, -0.03, rearZ))
    // Bonnet vents.
    for (const s of [1, -1]) add(P.cladding, box(0.2, 0.02, 0.26, s * 0.22, 0.245, 0.98, 0.122))
  },
}
