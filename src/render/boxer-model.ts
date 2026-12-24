import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { palette as P } from '../config/palette.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, loft, ring, tint } from './geo.ts'

// A white compact crossover as people drive it to work: no numbers, no light pods, no badge.
// Drawn from memory in flat facets. The ground is about 0.70 m below the body origin.

const WHEEL_Y = -0.33
const ARCH_R = 0.46
const WHITE = '#eceff6'
const TRIM = '#26262c'
/** The front windows are clear, everything behind the driver is privacy glass. */
const CLEAR = '#41586b'
const TINTED = '#0c0d11'
const RED = '#a3141c'
const LAMP = '#fdf6e4'

const lerp = THREE.MathUtils.lerp
const step = THREE.MathUtils.smoothstep

function hull(cfg: CarConfig) {
  const { frontZ, rearZ } = cfg.wheels
  const sill = -0.28
  const topAt = (z: number) => (z > 1.9 ? lerp(0.35, 0.25, (z - 1.9) / 0.26) : z > 1.0 ? lerp(0.42, 0.35, (z - 1.0) / 0.9) : lerp(0.42, 0.5, Math.min(1, (1.0 - z) / 2.7)))
  const stations: THREE.Vector3Tuple[][] = []
  const add = (z: number, bottom: number) => {
    const nose = step(z, 1.35, 2.16)
    const tail = step(-z, 1.45, 2.1)
    const w = 0.9 - nose * 0.17 - tail * 0.09
    const top = topAt(z)
    stations.push(ring(z, Math.max(bottom, sill + nose * 0.1), top - 0.12, top, w - 0.05, w, w - 0.12))
  }
  const arch = (cz: number) => {
    for (const k of [1, 0.72, 0.3, -0.3, -0.72, -1]) {
      const dz = k * ARCH_R
      add(cz + dz, Math.max(sill, WHEEL_Y + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dz * dz))))
    }
  }
  add(2.16, -0.14)
  add(2.03, -0.2)
  arch(frontZ)
  add(0.6, sill)
  add(-0.5, sill)
  arch(rearZ)
  add(-2.02, -0.2)
  add(-2.1, -0.1)
  // Tail to nose: that way round the faces look outwards.
  return loft(stations.reverse())
}

/** Half width of the cabin at a height: it leans in towards the roof. */
const lean = (y: number) => lerp(0.77, 0.6, (y - 0.4) / 0.48)
const profile = (points: [number, number][], grow = 0) => {
  const side = (s: number) => points.map(([z, y]): THREE.Vector3Tuple => [s * (lean(y) + grow), y, z])
  return loft([side(1), side(-1)])
}

/** A solid between two outlines with the same number of points, whichever way round they were given. */
function solid(a: THREE.Vector3Tuple[], b: THREE.Vector3Tuple[]) {
  const g = loft([a, b])
  const p = g.attributes.position
  const [u, v, w, mid] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (const q of [...a, ...b]) mid.add(u.set(...q))
  mid.divideScalar(a.length * 2)
  let volume = 0
  for (let i = 0; i < p.count; i += 3) volume += u.fromBufferAttribute(p, i).sub(mid).dot(v.fromBufferAttribute(p, i + 1).sub(mid).cross(w.fromBufferAttribute(p, i + 2).sub(mid)))
  return volume < 0 ? loft([a.slice().reverse(), b.slice().reverse()]) : g
}
/** A flat shape on the nose (z > 0) or on the tail, standing out by `depth`. */
const patch = (s: number, z: number, points: [number, number][], depth = 0.02) => {
  const at = (d: number) => points.map(([x, y]): THREE.Vector3Tuple => [s * x, y, z + Math.sign(z) * d])
  return solid(at(-0.05), at(depth))
}

const s2 = [1, -1]
const NOSE = 2.16
const TAIL = -2.1

export const boxerShape: CarShape = {
  coat: [WHITE],
  wheelY: WHEEL_Y,
  wheel: 'twotone',
  tail: { x: 0.57, y: 0.275, z: TAIL - 0.01, w: 0.3, h: 0.045 },
  plate: null,
  lamps: () => s2.flatMap((s) => [
    // The C of the running lamps, open towards the grille, and the main lamp inside it.
    tint(patch(s, NOSE, [[0.44, 0.205], [0.71, 0.215], [0.69, 0.185], [0.46, 0.18]], 0.035), LAMP),
    tint(patch(s, NOSE, [[0.69, 0.215], [0.715, 0.215], [0.71, 0.075], [0.68, 0.085]], 0.035), LAMP),
    tint(patch(s, NOSE, [[0.7, 0.1], [0.7, 0.072], [0.54, 0.058], [0.56, 0.085]], 0.035), LAMP),
    tint(patch(s, NOSE, [[0.52, 0.165], [0.64, 0.17], [0.63, 0.11], [0.54, 0.105]], 0.03), '#cfe0f0'),
    tint(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 8).rotateX(Math.PI / 2).translate(s * 0.61, -0.075, NOSE + 0.01), LAMP),
  ]),
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    add(WHITE, hull(cfg))
    add(TINTED, profile([[1.06, 0.4], [0.3, 0.86], [-0.5, 0.91], [-1.52, 0.86], [-1.96, 0.49]]))
    add(CLEAR, profile([[1.07, 0.4], [0.305, 0.865], [-0.3, 0.9], [-0.3, 0.42]], 0.006))
    // Bare roof: no rails, no wing. Two flat panels and the fin of the aerial.
    const across = (z: number, y: number): THREE.Vector3Tuple[] => [[0.625, y, z], [0.57, y + 0.035, z], [-0.57, y + 0.035, z], [-0.625, y, z]]
    add(WHITE, solid(across(0.33, 0.862), across(-0.5, 0.91)), solid(across(-0.5, 0.91), across(-1.57, 0.862)))
    add(TRIM, box(0.035, 0.05, 0.13, 0, 0.92, -1.38))

    for (const s of s2) {
      const at = (z: number, y: number, out = 0.012): THREE.Vector3Tuple => [s * (lean(y) + out), y, z]
      // Pillars: white at both ends, black between the doors, a wide one at the back.
      add(WHITE, beam(at(1.08, 0.41), at(0.3, 0.87), 0.065))
      const back: [number, number][] = [[-1.6, 0.47], [-1.38, 0.875], [-1.56, 0.875], [-2.02, 0.47]]
      add(WHITE, solid(back.map(([z, y]) => at(z, y, 0.018)), back.map(([z, y]) => at(z, y, -0.07))))
      add(TRIM,
        beam(at(-0.3, 0.42), at(-0.3, 0.88), 0.035, 0.09),
        beam(at(-1.17, 0.48), at(-1.1, 0.86), 0.035, 0.05),
        beam(at(0.98, 0.425, 0.02), at(-1.58, 0.5, 0.02), 0.03))
      // Mirrors in body colour on black feet.
      add(WHITE, box(0.17, 0.12, 0.1, s * 0.93, 0.5, 0.72))
      add(TRIM, box(0.1, 0.05, 0.07, s * 0.83, 0.44, 0.73))
      // Door gaps, handles, the crease that climbs to the tail.
      for (const z of [0.72, -0.3]) add('#aeb2bd', box(0.012, 0.52, 0.014, s * 0.896, 0.13, z))
      for (const z of [-0.12, -0.98]) add('#d3d7e0', box(0.03, 0.035, 0.18, s * 0.9, 0.3, z))
      add('#c9cdd8', beam([s * 0.893, 0.2, 0.7], [s * 0.888, 0.27, -1.0], 0.016))
      // Black plastic: sills, deep arches.
      add(TRIM, box(0.09, 0.17, 1.76, s * 0.875, -0.23, 0.02))
      for (const cz of [frontZ, rearZ]) for (let i = 0; i < 6; i++) {
        const p = (k: number): THREE.Vector3Tuple => {
          const a = Math.PI * (0.01 + (k / 6) * 0.98)
          return [s * 0.875, WHEEL_Y + Math.sin(a) * 0.5, cz + Math.cos(a) * 0.5]
        }
        add(TRIM, beam(p(i), p(i + 1), 0.1, 0.1))
      }
      // Lamp housings wrapping round the corner, and the angular pockets of the fog lamps.
      add(TRIM,
        patch(s, NOSE, [[0.41, 0.225], [0.735, 0.235], [0.735, 0.06], [0.52, 0.04]]),
        solid([[s * 0.745, 0.235, 2.17], [s * 0.745, 0.07, 2.17], [s * 0.68, 0.07, 2.1], [s * 0.68, 0.235, 2.1]],
          [[s * 0.825, 0.262, 1.87], [s * 0.825, 0.21, 1.87], [s * 0.7, 0.21, 1.87], [s * 0.7, 0.262, 1.87]]),
        patch(s, NOSE, [[0.47, -0.02], [0.73, 0.0], [0.72, -0.16], [0.42, -0.16]]))
      // Tail lamps: a dark lens with a bright C that opens inwards, wrapping round the corner.
      add('#5c0d13', patch(s, TAIL, [[0.38, 0.35], [0.76, 0.37], [0.8, 0.18], [0.44, 0.2]], 0.015))
      add(RED,
        patch(s, TAIL, [[0.38, 0.352], [0.77, 0.372], [0.77, 0.33], [0.39, 0.315]], 0.03),
        patch(s, TAIL, [[0.745, 0.37], [0.79, 0.37], [0.805, 0.18], [0.75, 0.18]], 0.03),
        patch(s, TAIL, [[0.43, 0.235], [0.78, 0.22], [0.8, 0.178], [0.45, 0.195]], 0.03),
        solid([[s * 0.812, 0.37, -2.12], [s * 0.822, 0.18, -2.12], [s * 0.74, 0.18, -2.05], [s * 0.74, 0.37, -2.05]],
          [[s * 0.878, 0.35, -1.86], [s * 0.885, 0.26, -1.86], [s * 0.75, 0.26, -1.86], [s * 0.75, 0.35, -1.86]]))
    }

    // Hexagonal grille with one bright bar across it, the intake and the number plate under it.
    add(TRIM,
      patch(1, NOSE, [[-0.36, 0.13], [-0.29, 0.225], [0.29, 0.225], [0.36, 0.13], [0.26, 0.0], [-0.26, 0.0]]),
      patch(1, NOSE, [[-0.36, -0.06], [0.36, -0.06], [0.42, -0.16], [-0.42, -0.16]]),
      box(1.4, 0.13, 0.17, 0, -0.225, 2.1))
    add('#c8ccd4', patch(1, NOSE, [[-0.35, 0.145], [0.35, 0.145], [0.34, 0.115], [-0.34, 0.115]], 0.04))
    add(WHITE, patch(1, NOSE, [[-0.25, -0.04], [0.25, -0.04], [0.25, -0.145], [-0.25, -0.145]], 0.045))
    for (const s of s2) add('#d6dae4', beam([s * 0.5, 0.437, 1.0], [s * 0.4, 0.37, 1.88], 0.014))
    // Tail: bumper, the black recess with the plate, exhaust.
    add(TRIM,
      box(1.52, 0.2, 0.14, 0, -0.2, -2.07),
      patch(1, TAIL, [[-0.34, 0.2], [0.34, 0.2], [0.3, 0.02], [-0.3, 0.02]], 0.012))
    add(WHITE, patch(1, TAIL, [[-0.26, 0.155], [0.26, 0.155], [0.26, 0.045], [-0.26, 0.045]], 0.025))
    add('#c8ccd4', patch(1, TAIL, [[-0.34, 0.225], [0.34, 0.225], [0.34, 0.2], [-0.34, 0.2]], 0.03))
    add(P.metal, new THREE.CylinderGeometry(0.036, 0.036, 0.1, 8).rotateX(Math.PI / 2).translate(-0.5, -0.28, -2.13))
    add(P.metal, box(0.76, 0.05, 0.1, 0, -0.32, -2.1), box(0.74, 0.04, 0.14, 0, -0.3, 2.13))
    // Floor and wheel wells.
    add(TRIM, box(1.3, 0.06, 1.0, 0, 0, frontZ), box(1.3, 0.06, 1.0, 0, 0, rearZ))
  },
}
