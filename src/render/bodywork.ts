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
}

const along = (points: P2[], z: number) => {
  for (let i = 1; i < points.length; i++) {
    const [[z0, y0], [z1, y1]] = [points[i - 1], points[i]]
    if (z >= z1) return lerp(y0, y1, Math.min(1, Math.max(0, (z0 - z) / (z0 - z1 || 1))))
  }
  return points[points.length - 1][1]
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
  const rings = at.sort((a, b) => a[0] - b[0]).map(([z, bottom]) => {
    const w = h.half - step(z, h.nose - 0.75, h.nose) * h.taper[0] - step(-z, -h.tail - 0.65, -h.tail) * h.taper[1]
    const top = along(h.top, z)
    return ring(z, bottom, Math.max(top - 0.1, 0.07), Math.max(top, 0.1), w - 0.04, w, w - (h.tuck ?? 0.12))
  })
  // The loft goes round every ring in the same order: the first and the last two strips are the low ones.
  const n = rings[0].length
  const all = loft(rings).attributes.position.array
  const [upper, lower]: number[][] = [[], []]
  const strips = (rings.length - 1) * n
  for (let q = 0; q < all.length / 18; q++) {
    const low = q < strips && [0, n - 2, n - 1].includes(q % n)
    for (let k = 0; k < 18; k++) (low ? lower : upper).push(all[q * 18 + k])
  }
  return [upper, lower].map((p) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3))) as [THREE.BufferGeometry, THREE.BufferGeometry]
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
    const side = (s: number) => points.map(([z, y]) => this.at(s, z, y, out))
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
      return [[w, y - 0.005, z], [w - 0.06, y + 0.03, z], [0, y + 0.04, z], [0.06 - w, y + 0.03, z], [-w, y - 0.005, z]]
    }
    return points.slice(1).map((p, i) => solid(across(points[i]), across(p)))
  }
}

/** Lip or plastic round a wheel opening. */
export const arches = (s: number, cz: number, y: number, r: number, x: number, w: number, h = w, n = 6) =>
  Array.from({ length: n }, (_, i) => {
    const p = (k: number): P3 => {
      const a = Math.PI * (0.01 + (k / n) * 0.98)
      return [s * x, y + Math.sin(a) * r, cz + Math.cos(a) * r]
    }
    return beam(p(i), p(i + 1), w, h)
  })
