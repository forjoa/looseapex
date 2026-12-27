import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { beam, loft, ring } from './geo.ts'

// What the car shapes have in common: a hull with wheel arches cut out of it, a cabin that leans
// in towards the roof, and flat pieces to put on noses, tails and flanks.

const { lerp, smoothstep: step } = THREE.MathUtils
type P2 = [number, number]
type P3 = THREE.Vector3Tuple
export const sides = [1, -1]
export const GAP = '#26262c'

export interface HullSpec {
  wheelY: number
  arch: number
  sill: number
  nose: number
  tail: number
  /** Top edge from nose to tail: distance forward, height. */
  top: P2[]
  /** Half the width, and how much of it goes at the nose and at the tail. */
  half: number
  taper: [number, number]
  /** Bottom edge right at the nose and right at the tail. */
  lip: [number, number]
  /** How far the bonnet is narrower than the flanks. */
  tuck?: number
  /** Keep the ruled four-point section: the eighties coupe, and only it. */
  square?: boolean
}

const along = (points: P2[], z: number, square = false) => {
  for (let i = 1; i < points.length; i++) {
    const [[z0, y0], [z1, y1]] = [points[i - 1], points[i]]
    if (z >= z1) {
      const t = Math.min(1, Math.max(0, (z0 - z) / (z0 - z1 || 1)))
      // Eased, so the bonnet and the deck curve into the waist instead of creasing.
      return lerp(y0, y1, square ? t : t * t * (3 - 2 * t))
    }
  }
  return points[points.length - 1][1]
}

/** A side profile with its corners taken off: Catmull-Rom through the points. */
export const curved = (points: P2[], per = 3): P2[] => {
  const out: P2[] = []
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))]
  for (let i = 0; i + 1 < points.length; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let k = 0; k < per; k++) {
      const t = k / per
      out.push([0, 1].map((axis) => {
        const [a, b, c, d] = [p0[axis], p1[axis], p2[axis], p3[axis]]
        return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t)
      }) as P2)
    }
  }
  out.push(points[points.length - 1])
  return out
}

/** Upper and lower half of the body, so it can wear two colours: they part at the height of the bumpers. */
export function hull(cfg: CarConfig, h: HullSpec): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const at: P2[] = [[h.nose, h.lip[0]], [h.nose - 0.12, h.lip[0] - 0.05], [h.tail + 0.1, h.lip[1] - 0.05], [h.tail, h.lip[1]]]
  const centres = [cfg.wheels.frontZ, cfg.wheels.rearZ]
  for (const cz of centres) for (const k of [1, 0.72, 0.3, -0.3, -0.72, -1]) {
    const dz = k * h.arch
    at.push([cz + dz, Math.max(h.sill, h.wheelY + Math.sqrt(Math.max(0, h.arch * h.arch - dz * dz)))])
  }
  // Corners of the outline between the wheels and beyond them get a station of their own.
  for (const [z] of h.top) if (z < h.nose - 0.14 && z > h.tail + 0.12 && centres.every((cz) => Math.abs(z - cz) > h.arch + 0.03)) at.push([z, h.sill])
  at.push([0.3, h.sill], [-0.4, h.sill])
  // Stations all along, so taper and top line are curves, not a handful of facets.
  if (!h.square) for (let z = h.nose - 0.24; z > h.tail + 0.12; z -= 0.24) {
    let bottom = h.sill
    for (const cz of centres) {
      const dz = z - cz
      if (Math.abs(dz) < h.arch) bottom = Math.max(bottom, h.wheelY + Math.sqrt(h.arch * h.arch - dz * dz))
    }
    at.push([z, bottom])
  }
  const rings = at.sort((a, b) => a[0] - b[0]).map(([z, bottom]) => {
    const w = h.half - step(z, h.nose - 0.75, h.nose) * h.taper[0] - step(-z, -h.tail - 0.65, -h.tail) * h.taper[1]
    const top = along(h.top, z, h.square)
    return ring(z, bottom, Math.max(top - 0.1, 0.07), Math.max(top, 0.1), w - 0.04, w, w - (h.tuck ?? 0.12), h.square)
  })
  // The loft goes round every ring in the same order: the first and the last two strips are the low ones.
  const n = rings[0].length
  const skinned = loft(rings)
  const all = skinned.attributes.position.array
  const normals = skinned.attributes.normal.array
  const [upper, lower]: number[][] = [[], []]
  const [upperN, lowerN]: number[][] = [[], []]
  const strips = (rings.length - 1) * n
  for (let q = 0; q < all.length / 18; q++) {
    const low = q < strips && [0, n - 2, n - 1].includes(q % n)
    for (let k = 0; k < 18; k++) {
      ;(low ? lower : upper).push(all[q * 18 + k])
      ;(low ? lowerN : upperN).push(normals[q * 18 + k])
    }
  }
  return [[upper, upperN], [lower, lowerN]].map(([p, nn]) =>
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)),
  ) as [THREE.BufferGeometry, THREE.BufferGeometry]
}

/** A solid between two outlines with the same number of points, whichever way round they were given. */
export function solid(a: P3[], b: P3[]) {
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
export const patch = (s: number, z: number, points: P2[], depth = 0.02) => {
  const at = (d: number) => points.map(([x, y]): P3 => [s * x, y, z + Math.sign(z) * d])
  return solid(at(-0.05), at(depth))
}
/** The same shape on both sides. */
export const pair = (z: number, points: P2[], depth?: number) => sides.map((s) => patch(s, z, points, depth))
/** A bar across the middle. */
export const bar = (z: number, w: number, y0: number, y1: number, depth?: number) => patch(1, z, [[-w, y1], [w, y1], [w, y0], [-w, y0]], depth)

/** A lamp that goes on round the corner: its edge at the front, and where it ends on the flank. */
export const wrap = (s: number, front: [number, number, number, number], back: [number, number, number, number]) => {
  const at = ([x, z, y0, y1]: typeof front): P3[] => [[s * x, y1, z], [s * x, y0, z], [s * (x - 0.09), y0, z], [s * (x - 0.09), y1, z]]
  return solid(at(front), at(back))
}

/** A round thing looking forward or back. */
export const disc = (r: number, depth: number, x: number, y: number, z: number, n = 10) => new THREE.CylinderGeometry(r, r, depth, n).rotateX(Math.PI / 2).translate(x, y, z)

/** The part above the waist, seen from the side: width at the waist and at the roof decide how it leans. */
export class Cabin {
  private waist: P2
  private roof: P2
  constructor(waist: P2, roof: P2) {
    this.waist = waist
    this.roof = roof
  }
  half(y: number) {
    return lerp(this.waist[1], this.roof[1], (y - this.waist[0]) / (this.roof[0] - this.waist[0]))
  }
  at(s: number, z: number, y: number, out = 0): P3 {
    return [s * (this.half(y) + out), y, z]
  }
  /** From flank to flank. */
  block(points: P2[], out = 0) {
    const profile = curved(points)
    const side = (s: number) => profile.map(([z, y]) => this.at(s, z, y, out))
    return solid(side(1), side(-1))
  }
  /** A piece of one flank. */
  side(s: number, points: P2[], out = 0.014, deep = 0.06) {
    return solid(points.map(([z, y]) => this.at(s, z, y, out)), points.map(([z, y]) => this.at(s, z, y, -deep)))
  }
  beam(s: number, a: P2, b: P2, w: number, h = w, out = 0.01) {
    return beam(this.at(s, a[0], a[1], out), this.at(s, b[0], b[1], out), w, h)
  }
  /** Sheet metal over the glass, along these points from front to back. */
  lid(points: P2[], out = 0.02) {
    const across = ([z, y]: P2): P3[] => {
      const w = this.half(y) + out
      // An arc over the top, not a plank: edges drop, crown rises.
      return [1, 0.78, 0.45, 0, -0.45, -0.78, -1].map((k): P3 => [k * w, y - 0.01 + (1 - k * k) * 0.055, z])
    }
    return points.slice(1).map((p, i) => solid(across(points[i]), across(p)))
  }
}

/** Lip or plastic round a wheel opening. */
export const arches = (s: number, cz: number, y: number, r: number, x: number, w: number, h = w, n = 10) =>
  Array.from({ length: n }, (_, i) => {
    const p = (k: number): P3 => {
      const a = Math.PI * (0.01 + (k / n) * 0.98)
      return [s * x, y + Math.sin(a) * r, cz + Math.cos(a) * r]
    }
    return beam(p(i), p(i + 1), w, h)
  })
