import * as THREE from 'three'
import { WALL_LEFT, WALL_RIGHT } from '../config/highway.ts'
import { PATH_STEP, type HighwayPath } from '../sim/highway-path.ts'
import { makeNoise } from '../sim/noise.ts'
import { rng } from '../sim/util.ts'
import { beam, box, merge, tint } from './geo.ts'

export const CHUNK = 120
const ROWS = CHUNK / PATH_STEP
/** Metres per kind of country. The last stretch of each is a tunnel: the world changes in the dark. */
export const REGION = 3000
const TUNNEL = 330
export type Region = 'hills' | 'city' | 'pines' | 'desert'
const order: Region[] = ['hills', 'city', 'pines', 'city', 'desert', 'city']
export const regionAt = (s: number): Region => order[Math.floor(Math.max(0, s) / REGION) % order.length]
/** 0 outside, 1 inside. */
export const inTunnel = (s: number) => {
  const left = REGION - (Math.max(0, s) % REGION)
  return s > 0 && left < TUNNEL
}

/** Height of the road. Drawn only: the simulation is flat, and everything on it is lifted by this much. */
export const lift = (s: number) => (5 * Math.sin(s / 170 + 0.6) + 13 * Math.sin(s / 520 + 2)) * THREE.MathUtils.smoothstep(s, 200, 700)
export const slope = (s: number) => (lift(s + 1) - lift(s - 1)) / 2

const land: Record<Region, { near: string; far: string; high: string; roll: number }> = {
  hills: { near: '#76843f', far: '#66783d', high: '#8c8a55', roll: 30 },
  city: { near: '#4d5446', far: '#454a4b', high: '#4b4f55', roll: 4 },
  pines: { near: '#4f6b3c', far: '#3d5a38', high: '#6d7560', roll: 46 },
  desert: { near: '#cf9660', far: '#c07c4d', high: '#a45a3c', roll: 38 },
}

/** Geometry written straight into one buffer: a chunk is one draw call however much stands on it. */
class Bake {
  readonly mesh: THREE.Mesh
  private pos: Float32Array
  private col: Float32Array
  private n = 0
  private max: number
  private c = new THREE.Color()

  constructor(max: number, material: THREE.Material) {
    this.max = max
    this.pos = new Float32Array(max * 3)
    this.col = new Float32Array(max * 3)
    const up = new Int8Array(max * 3)
    for (let i = 1; i < up.length; i += 3) up[i] = 127
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3, true))
    this.mesh = new THREE.Mesh(g, material)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400)
  }
  begin() {
    this.n = 0
  }
  end() {
    const { geometry } = this.mesh
    geometry.setDrawRange(0, this.n)
    for (const k of ['position', 'color'] as const) {
      const a = geometry.attributes[k] as THREE.BufferAttribute
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.n * 3)
      a.needsUpdate = true
    }
  }
  private v(x: number, y: number, z: number, r: number, g: number, b: number) {
    const i = this.n++ * 3
    this.pos[i] = x; this.pos[i + 1] = y; this.pos[i + 2] = z
    this.col[i] = r; this.col[i + 1] = g; this.col[i + 2] = b
  }
  /** Corners in order round the edge, seen from the front anticlockwise. */
  quad(a: Point, b: Point, c: Point, d: Point, color: string, shade = 1) {
    if (this.n + 6 > this.max) return
    const { r, g, b: bl } = this.c.set(color).multiplyScalar(shade)
    for (const p of [a, b, c, a, c, d]) this.v(p[0], p[1], p[2], r, g, bl)
  }
  /** The same for a strip along the road given as near left, far left, far right, near right. */
  along(a: Point, b: Point, c: Point, d: Point, color: string, shade = 1) {
    this.quad(d, c, b, a, color, shade)
  }
  /** A ready-made shape, turned about the vertical and scaled. */
  stamp(t: Template, x: number, y: number, z: number, yaw = 0, sx = 1, sy = sx, sz = sx, tone = 1) {
    const count = t.pos.length / 3
    if (this.n + count > this.max) return
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)]
    for (let i = 0; i < count; i++) {
      const [px, py, pz] = [t.pos[i * 3] * sx, t.pos[i * 3 + 1] * sy, t.pos[i * 3 + 2] * sz]
      this.v(x + px * c + pz * s, y + py, z - px * s + pz * c, t.col[i * 3] * tone, t.col[i * 3 + 1] * tone, t.col[i * 3 + 2] * tone)
    }
  }
}
type Point = readonly [number, number, number]
interface Template {
  pos: Float32Array
  col: Float32Array
}
const template = (g: THREE.BufferGeometry): Template => ({ pos: g.attributes.position.array as Float32Array, col: g.attributes.color.array as Float32Array })
const cone = (r: number, h: number, y: number, n = 6) => new THREE.ConeGeometry(r, h, n).translate(0, y + h / 2, 0)

const shapes = () => ({
  pine: template(merge([tint(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 5).translate(0, 0.8, 0), '#5b4636'), tint(cone(2.1, 3.4, 1.2), '#3f5a38'), tint(cone(1.6, 3, 3.2), '#4a6840'), tint(cone(1, 2.6, 5.2), '#587648')])),
  oak: template(merge([tint(new THREE.CylinderGeometry(0.22, 0.34, 2.4, 5).translate(0, 1.2, 0), '#66503c'), tint(new THREE.IcosahedronGeometry(2.1, 0).translate(0, 3.8, 0), '#6d8240'), tint(new THREE.IcosahedronGeometry(1.4, 0).translate(1.1, 4.9, 0.5), '#7d9049')])),
  cactus: template(merge([tint(new THREE.CylinderGeometry(0.34, 0.4, 4.2, 6).translate(0, 2.1, 0), '#5d7a45'), tint(beam([0, 1.7, 0], [1.1, 1.9, 0], 0.4), '#5d7a45'), tint(beam([1.1, 1.8, 0], [1.1, 3.2, 0], 0.4), '#6b8a50')])),
  boulder: template(tint(new THREE.IcosahedronGeometry(1, 0).scale(1, 0.75, 1.2).translate(0, 0.3, 0), '#a0725a')),
  mesa: template(merge([tint(new THREE.CylinderGeometry(20, 30, 26, 7).translate(0, 13, 0), '#b8603c'), tint(new THREE.CylinderGeometry(19, 20.5, 6, 7).translate(0, 29, 0), '#d28a5a')])),
  /** One metre each way: scaled into whatever house is wanted. */
  block: template(tint(box(1, 1, 1, 0, 0.5, 0), '#8b8f9e')),
  lamp: template(merge([tint(box(0.22, 10, 0.22, 0, 5, 0), '#767682'), tint(box(6.4, 0.16, 0.18, 0, 10, 0), '#767682')])),
  lampLight: template(merge([tint(box(1.5, 0.1, 0.42, 2.7, 9.86, 0), '#ffd9a0'), tint(box(1.5, 0.1, 0.42, -2.7, 9.86, 0), '#ffd9a0')])),
  post: template(tint(box(0.1, 0.75, 0.14, 0, 0.36, 0), '#8f9199')),
  eye: template(tint(box(0.1, 0.13, 0.06, 0, 0, 0), '#ffffff')),
  pillar: template(tint(box(1.4, 9, 1.6, 0, 4, 0), '#a39c93')),
})

interface Slot {
  solid: Bake
  light: Bake
  index: number
}
const neon = ['#ff3d81', '#22d3ee', '#ffb020', '#8b5cf6', '#34d399', '#ff5a24']

/** The road and everything beside it, in a handful of chunks that leapfrog each other. */
export class HighwayLand {
  readonly group = new THREE.Group()
  /** Lit things: lamps, windows, neon, reflectors. Brighter by night. */
  readonly glow = new THREE.MeshBasicMaterial({ vertexColors: true })
  /** Metres that are kept behind the car. A camera that looks back needs more of them. */
  behind = 40
  private slots: Slot[] = []
  /** The chunk being built, a slice per frame: a slow phone must not feel it. */
  private work: Generator | null = null
  private busy: Slot | null = null
  private path: HighwayPath
  private noise = makeNoise(17).noise
  private shapes = shapes()

  constructor(path: HighwayPath, count = 9) {
    this.path = path
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    for (let i = 0; i < count; i++) {
      const slot = { solid: new Bake(42_000, solid), light: new Bake(9_000, this.glow), index: -1 }
      slot.solid.mesh.receiveShadow = true
      slot.solid.mesh.renderOrder = -1
      slot.light.mesh.renderOrder = -1
      this.group.add(slot.solid.mesh, slot.light.mesh)
      this.slots.push(slot)
    }
  }

  /** Builds what is missing around here, nearest first. all: in one go, for the first picture. */
  update(s: number, reach: number, all = false) {
    const first = Math.max(0, Math.floor((s - this.behind) / CHUNK))
    const last = Math.min(first + this.slots.length - 1, Math.floor((s + reach) / CHUNK))
    for (const slot of this.slots) {
      const on = slot !== this.busy && slot.index >= first && slot.index <= last
      slot.solid.mesh.visible = slot.light.mesh.visible = on
    }
    if (all) while (this.work) this.proceed()
    if (this.work) return this.proceed()
    for (let i = first; i <= last; i++) {
      if (this.slots.some((x) => x.index === i)) continue
      const free = this.slots.find((x) => x.index < first || x.index > last)
      if (!free) return
      this.busy = free
      this.work = this.build(free, i)
      this.proceed()
      if (!all) return
      while (this.work) this.proceed()
      free.solid.mesh.visible = free.light.mesh.visible = true
    }
  }

  private proceed() {
    if (!this.work?.next().done) return
    this.work = this.busy = null
  }

  /** Height of the country beside the road, above the road. */
  private rise(s: number, lateral: number, region: Region) {
    const out = lateral > 0 ? lateral - 29 : -lateral - 14
    if (out <= 0) return -0.12
    const k = Math.min(1, out / 90)
    const n = this.noise(s / 210 + 9, lateral / 130) * 0.5 + 0.35 + this.noise(s / 60, lateral / 50) * 0.16
    // The mouth of a tunnel needs a mountain to go into.
    const hill = THREE.MathUtils.smoothstep(s % REGION, REGION - TUNNEL - 260, REGION - TUNNEL + 30)
    return -0.12 + k * k * land[region].roll * n + hill * 30 * Math.min(1, out / 26)
  }

  private *build(slot: Slot, index: number): Generator {
    slot.index = index
    const { solid, light } = slot
    const s0 = index * CHUNK
    const { path, shapes: T } = this
    path.grow(s0 + CHUNK + 20)
    const origin = path.at(s0)
    const y0 = lift(s0)
    for (const b of [solid, light]) {
      b.mesh.position.set(origin.x, y0, origin.z)
      b.begin()
    }
    const region = regionAt(s0 + 1)
    const L = land[region]
    const r = rng(index * 7919 + 13)
    const spot = (s: number, lateral: number, y = 0): Point => {
      const p = path.at(s, lateral)
      return [p.x - origin.x, lift(s) - y0 + y, p.z - origin.z]
    }

    // Across the road from left to right. Colours may depend on the row.
    const tar = ['#54525c', '#504e58', '#575560', '#525059']
    const strips: [number, number, (row: number) => string][] = [
      [WALL_LEFT, 7.62, () => '#5e5b63'], [7.62, 7.42, () => '#e8c469'],
      ...[0, 1, 2, 3].flatMap((lane): [number, number, (row: number) => string][] => {
        const left = 7.42 - lane * 3.71
        const right = left - 3.71 + (lane < 3 ? 0.09 : 0)
        const [a, b] = [left - (lane ? 0.09 : 0), right]
        const w = a - b
        return [
          [a, a - w * 0.2, () => tar[lane]], [a - w * 0.2, a - w * 0.38, () => '#47454f'], [a - w * 0.38, a - w * 0.62, () => tar[(lane + 1) % 4]],
          [a - w * 0.62, a - w * 0.8, () => '#47454f'], [a - w * 0.8, b, () => tar[lane]],
          ...(lane < 3 ? [[b, b - 0.18, (row: number) => (row % 3 === 0 ? '#f6f1e4' : '#514f59')] as [number, number, (row: number) => string]] : []),
        ]
      }),
      [-7.42, -7.62, () => '#f1ece0'], [-7.62, WALL_RIGHT, () => '#5e5b63'],
      [WALL_RIGHT, -14, () => L.near],
      // The other side, where they all go home.
      [12.4, WALL_LEFT + 0.5, () => L.near], [16.2, 12.4, () => '#524f59'], [20, 16.2, () => '#565460'], [24, 20, () => '#524f59'], [29, 24, () => L.near],
    ]
    const wide = [29, 38, 54, 80, 120, 175]
    const narrow = [-14, -22, -36, -60, -100, -160]
    for (let row = 0; row < ROWS; row++) {
      const [a, b] = [s0 + row * PATH_STEP, s0 + (row + 1) * PATH_STEP]
      const n = row + index * ROWS
      const covered = inTunnel(a + 2)
      for (const [left, right, color] of strips) {
        const patch = left < WALL_LEFT + 0.1 && right > WALL_RIGHT - 0.1 ? 0.97 + 0.06 * this.noise(a / 37, left / 5) : 1 + 0.12 * this.noise(a / 23, left)
        solid.along(spot(a, left), spot(b, left), spot(b, right), spot(a, right), color(n), patch)
      }
      for (const [edge, sign] of [[wide, 1], [narrow, -1]] as const) for (let i = 0; i + 1 < edge.length; i++) {
        const at = (s: number, lateral: number) => spot(s, lateral, this.rise(s, lateral, region))
        const [p, q, u, v] = [at(a, edge[i]), at(b, edge[i]), at(b, edge[i + 1]), at(a, edge[i + 1])]
        const k = this.noise(a / 40 + i, edge[i] / 30) * 0.5 + 0.5
        const color = i > 2 && k > 0.55 ? L.high : k > 0.45 ? L.far : L.near
        if (sign > 0) solid.along(v, u, q, p, color, 0.92 + k * 0.16)
        else solid.along(p, q, u, v, color, 0.92 + k * 0.16)
      }
      // Concrete on the left, steel on the right.
      const W = WALL_LEFT + 0.1
      solid.along(spot(a, W), spot(a, W + 0.16, 0.95), spot(b, W + 0.16, 0.95), spot(b, W), n % 4 < 2 ? '#aaa59c' : '#a29d95')
      solid.along(spot(a, W + 0.16, 0.95), spot(a, W + 0.4, 0.95), spot(b, W + 0.4, 0.95), spot(b, W + 0.16, 0.95), '#c2bdb2')
      solid.along(spot(b, W + 0.55), spot(b, W + 0.4, 0.95), spot(a, W + 0.4, 0.95), spot(a, W + 0.55), '#98938b')
      const R = WALL_RIGHT - 0.1
      solid.along(spot(b, R, 0.42), spot(b, R, 0.78), spot(a, R, 0.78), spot(a, R, 0.42), '#b7bac2')
      const post = path.at(a, R - 0.12)
      solid.stamp(T.post, post.x - origin.x, lift(a) - y0, post.z - origin.z, post.yaw)
      if (n % 2 === 0) for (const [at, h, k] of [[W + 0.02, 0.62, '#ffffff'], [R + 0.05, 0.62, '#ff9a3c']] as const) {
        const [x, y, z] = spot(a, at, h)
        const c = new THREE.Color(k)
        light.stamp({ pos: T.eye.pos, col: tinted(T.eye.pos.length, c) }, x, y, z, post.yaw)
      }
      if (covered) this.tunnel(solid, light, spot, a, b, n)
      if (row % 5 === 4) yield
    }
    yield
    this.furnish(solid, light, s0, region, r, spot)
    solid.end()
    light.end()
    // Placed once: bounds only have to be roughly right.
    for (const b of [solid, light]) b.mesh.updateMatrixWorld(true)
  }

  private tunnel(solid: Bake, light: Bake, spot: (s: number, l: number, y?: number) => Point, a: number, b: number, n: number) {
    // Points round the inside, from the left wall over the top to the right one.
    const arch: [number, number][] = [[9.9, 0], [9.9, 4.4], [6.6, 7.2], [0, 8.1], [-7.4, 7.2], [-11.6, 4.4], [-11.6, 0]]
    for (let i = 0; i + 1 < arch.length; i++) {
      const [[l0, y0], [l1, y1]] = [arch[i], arch[i + 1]]
      const tile = i === 0 || i === arch.length - 2
      solid.along(spot(a, l0, y0), spot(a, l1, y1), spot(b, l1, y1), spot(b, l0, y0), tile ? (n % 2 ? '#d9cfbd' : '#cfc4b1') : '#6d6872')
    }
    for (const l of [5.9, -6.7]) if (n % 2 === 0) light.along(spot(a, l + 0.4, 7.05), spot(a, l - 0.4, 7.1), spot(b, l - 0.4, 7.1), spot(b, l + 0.4, 7.05), '#ffe3b0', 1.25)
    for (const [l, k] of [[9.82, '#22d3ee'], [-11.52, '#ff3d81']] as const) {
      const [lo, hi] = [spot(a, l, 1.5), spot(a, l, 1.62)]
      const [lo2, hi2] = [spot(b, l, 1.5), spot(b, l, 1.62)]
      if (l > 0) light.along(lo, hi, hi2, lo2, k)
      else light.along(lo2, hi2, hi, lo, k)
    }
    // The mouth: a face of rock with a ring of light in it.
    const mouth = !inTunnel(a - PATH_STEP + 2)
    if (mouth) {
      const face = (l0: number, y0: number, l1: number, y1: number, k: string) => solid.quad(spot(a, l0, y0), spot(a, l1, y0), spot(a, l1, y1), spot(a, l0, y1), k)
      face(9.9, 7.9, -11.6, 30, '#8c8179'); face(60, -1, 9.9, 30, '#857a73'); face(-11.6, -1, -60, 30, '#857a73')
      const tri = (l0: number, y0: number, l1: number, y1: number, l2: number, y2: number) => solid.quad(spot(a, l0, y0), spot(a, l1, y1), spot(a, l2, y2), spot(a, l2, y2), '#8c8179')
      tri(9.9, 4.4, 6.6, 7.2, 9.9, 7.95); tri(6.6, 7.2, 0, 8.1, 9.9, 8.1); tri(0, 8.1, -7.4, 7.2, -11.6, 8.1); tri(-7.4, 7.2, -11.6, 4.4, -11.6, 8.1)
      for (let i = 0; i + 1 < arch.length; i++) {
        const [[l0, y0], [l1, y1]] = [arch[i], arch[i + 1]]
        const s = a - 0.06
        const k = 1.045
        light.quad(spot(s, l0, y0), spot(s, l1, y1), spot(s, l1 * k, y1 * k + (y1 ? 0.12 : 0)), spot(s, l0 * k, y0 * k + (y0 ? 0.12 : 0)), '#ffd27a')
      }
    }
  }

  private furnish(solid: Bake, light: Bake, s0: number, region: Region, r: () => number, spot: (s: number, l: number, y?: number) => Point) {
    const { path, shapes: T } = this
    const yawAt = (s: number) => path.at(s).yaw
    const open = (s: number) => !inTunnel(s - 12) && !inTunnel(s + 14)
    const clear = (s: number) => (s % REGION) < REGION - TUNNEL - 60 && (s % REGION) > 20
    for (let s = s0 + 10; s < s0 + CHUNK; s += 40) if (open(s)) {
      const p = spot(s, 10.7)
      solid.stamp(T.lamp, p[0], p[1], p[2], yawAt(s))
      light.stamp(T.lampLight, p[0], p[1], p[2], yawAt(s))
    }
    const place = (count: number, near: number, far: number, put: (x: number, y: number, z: number, s: number, l: number) => void) => {
      for (let i = 0; i < count; i++) {
        const s = s0 + r() * CHUNK
        const out = near + r() * r() * (far - near)
        const l = r() < 0.5 ? 31 + out : -(13.5 + out)
        if (!clear(s)) continue
        const p = spot(s, l, this.rise(s, l, region) - 0.2)
        put(p[0], p[1], p[2], s, l)
      }
    }
    const tree = (t: Template, count: number, size: number) => place(count, 2, 95, (x, y, z) => solid.stamp(t, x, y, z, r() * 6, size * (0.7 + r() * 0.8), size * (0.7 + r() * 0.9), size, 0.85 + r() * 0.3))
    if (region === 'hills') { tree(T.oak, 26, 1.15); tree(T.pine, 10, 1.3) }
    if (region === 'pines') tree(T.pine, 62, 1.5)
    if (region === 'desert') {
      tree(T.cactus, 14, 1)
      place(16, 1, 70, (x, y, z) => solid.stamp(T.boulder, x, y, z, r() * 6, 0.6 + r() * 2.6, 0.6 + r() * 2.2, 0.8 + r() * 2.4, 0.8 + r() * 0.4))
      if (r() < 0.55) place(1, 95, 130, (x, y, z) => solid.stamp(T.mesa, x, y - 2, z, r() * 6, 0.8 + r() * 0.7, 0.7 + r() * 0.8, 1, 0.9 + r() * 0.2))
    }
    if (region === 'city') this.city(solid, light, s0, r, spot, clear)
    // A bridge over everything now and then: a beat of shade.
    if (region !== 'desert' && r() < 0.2 && clear(s0 + 60) && clear(s0 + 90)) {
      const s = s0 + 60
      const yaw = yawAt(s)
      const p = spot(s, 9)
      for (const l of [10.75, -13, 30]) { const q = spot(s, l); solid.stamp(T.pillar, q[0], q[1], q[2], yaw) }
      solid.stamp(T.block, p[0], p[1] + 7.4, p[2], yaw, 90, 1.5, 9, 1.15)
      for (const d of [-4.4, 4.4]) { const q = spot(s + d, 9); solid.stamp(T.block, q[0], q[1] + 8.9, q[2], yaw, 90, 1, 0.3, 1.3) }
    }
  }

  private city(solid: Bake, light: Bake, s0: number, r: () => number, spot: (s: number, l: number, y?: number) => Point, clear: (s: number) => boolean) {
    const T = this.shapes
    const lit = ['#ffd98a', '#ffc46b', '#cfe6ff', '#ffe9c4']
    for (const side of [1, -1]) for (const row of [0, 1]) {
      for (let s = s0 + 6; s < s0 + CHUNK - 6; ) {
        const [w, d] = [11 + r() * 13, 12 + r() * 12]
        const h = (row ? 26 : 9) + r() * r() * (row ? 74 : 34)
        const at = s + w / 2
        s += w + 2 + r() * 8
        if (!clear(at)) continue
        const out = (side > 0 ? 34 : 19) + row * 32 + r() * 6
        const l = side * (out + d / 2)
        const { yaw } = this.path.at(at)
        const p = spot(at, l, -3)
        const tone = 0.45 + r() * 0.5
        solid.stamp(T.block, p[0], p[1], p[2], yaw, d, h + 3, w, tone)
        // Windows on the two faces a driver sees: the one along the road and the one ahead.
        const color = lit[Math.floor(r() * lit.length)]
        const floors = Math.min(12, Math.floor(h / 3.4))
        const face = l - side * (d / 2 + 0.06)
        for (let f = 0; f < floors; f++) {
          const y = 2 + f * (h / floors) - 0.6
          for (let k = 0; k < 3; k++) if (r() < 0.6) {
            const [from, to] = [at - w / 2 + 1 + (k * (w - 2)) / 3, at - w / 2 + 0.4 + ((k + 1) * (w - 2)) / 3]
            const q = [spot(from, face, y), spot(from, face, y + 1.5), spot(to, face, y + 1.5), spot(to, face, y)] as const
            if (side > 0) light.along(q[0], q[1], q[2], q[3], color, 0.5 + r() * 0.5)
            else light.along(q[3], q[2], q[1], q[0], color, 0.5 + r() * 0.5)
          }
          if (r() < 0.65) {
            const near = at - w / 2 - 0.06
            const [i, o] = [l - d / 2 + 1.2, l + d / 2 - 1.2]
            const cut = o - r() * (o - i) * 0.5
            light.quad(spot(near, cut, y), spot(near, i, y), spot(near, i, y + 1.5), spot(near, cut, y + 1.5), color, 0.4 + r() * 0.5)
          }
        }
        // Neon: a sign down the corner, or a line round the roof.
        if (r() < 0.42) {
          const k = neon[Math.floor(r() * neon.length)]
          const near = at - w / 2 - 0.4
          const [i, top] = [face + side * 0.4, h * (0.5 + r() * 0.45)]
          const [a, b] = side > 0 ? [i + 1.7, i] : [i, i - 1.7]
          light.quad(spot(near, a, top * 0.35), spot(near, b, top * 0.35), spot(near, b, top), spot(near, a, top), k, 1.2)
        } else if (r() < 0.4) {
          const k = neon[Math.floor(r() * neon.length)]
          const near = at - w / 2 - 0.1
          light.quad(spot(near, l + d / 2, h - 0.5), spot(near, l - d / 2, h - 0.5), spot(near, l - d / 2, h), spot(near, l + d / 2, h), k, 1.2)
        }
      }
    }
  }
}

const cache = new Map<string, Float32Array>()
function tinted(length: number, c: THREE.Color) {
  const key = `${c.getHexString()}${length}`
  let a = cache.get(key)
  if (!a) cache.set(key, (a = Float32Array.from({ length }, (_, i) => [c.r, c.g, c.b][i % 3])))
  return a
}
