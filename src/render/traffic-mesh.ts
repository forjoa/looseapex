import * as THREE from 'three'
import { kinds, type Kind } from '../config/highway.ts'
import { palette as P } from '../config/palette.ts'
import type { Highway } from '../sim/highway.ts'
import { beam, box, loft, merge, tint } from './geo.ts'
import { lift, regionAt, slope } from './highway-land.ts'

const MOST = 90
const GLASS = '#1c2632'
const DARK = '#24232a'
/** White takes the colour of each car. */
const PAINT = '#ffffff'
const paints = ['#e9e7e1', '#d2d4d8', '#8f949c', '#3a3d45', '#20222a', '#b3261e', '#2456a6', '#2f7d6b', '#e6a11f', '#7a2f3e', '#5b7fa6', '#c9b79a']
const loads = ['#e9e7e1', '#d5532b', '#2b6fb3', '#e0a92e', '#3f8f6a', '#c9ccd2']

/** Closed prism: a side profile of (z, y) corners, each with its half width. */
const slab = (corners: [number, number, number][]) => loft([1, -1].map((s) => corners.map(([z, y, w]): THREE.Vector3Tuple => [s * w, y, z])))
const wheel = (x: number, z: number, r: number) => [
  tint(new THREE.CylinderGeometry(r, r, 0.24, 12).rotateZ(Math.PI / 2).translate(x, r, z), P.tyre),
  tint(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.26, 8).rotateZ(Math.PI / 2).translate(x, r, z), '#a9abb0'),
]

/** Ground at y = 0, nose towards +Z, middle at the origin. */
function shape(kind: Kind) {
  const { width, length } = kinds[kind]
  const [w, h] = [width / 2, length / 2]
  const under = tint(box(width * 1.06, 0.01, length * 1.02, 0, 0.03, 0), '#1b1a20')
  const parts: THREE.BufferGeometry[] = [under]
  const add = (color: string, ...g: THREE.BufferGeometry[]) => g.forEach((x) => parts.push(tint(x, color)))
  const wheels = (r: number, ...at: number[]) => at.forEach((z) => [1, -1].forEach((s) => parts.push(...wheel(s * (w - 0.13), z, r))))
  const plate = () => add('#e8e4d6', box(0.52, 0.12, 0.02, 0, 0.62, -h - 0.01))
  if (kind === 'lorry') {
    add('#ffffff', box(2.5, 2.75, 11.2, 0, 2.55, -1.45))
    add('#c7c9ce', box(2.42, 2.6, 0.03, 0, 2.55, -7.06), box(0.05, 2.6, 0.05, 0, 2.55, -7.08))
    add(DARK, box(2.3, 0.35, 11, 0, 1.0, -1.45), box(2.4, 0.18, 0.12, 0, 0.6, -7), box(2.2, 0.6, 2.6, 0, 0.8, 5.6))
    add('#d8dade', slab([[7.05, 0.5, 1.22], [7.1, 1.7, 1.22], [6.8, 3.2, 1.15], [4.9, 3.6, 1.15], [4.85, 0.6, 1.22]]))
    add(GLASS, slab([[7.13, 1.85, 1.1], [6.86, 3.0, 1.06], [6.8, 3.0, 1.06], [7.0, 1.85, 1.1]]))
    wheels(0.52, 5.9, -3.2, -4.5, -5.8)
  } else if (kind === 'bus') {
    add(PAINT, slab([[h, 0.5, w], [h - 0.05, 2.0, w], [h - 0.3, 3.2, w - 0.08], [-h + 0.1, 3.2, w - 0.08], [-h, 0.5, w]]))
    add(GLASS, box(width + 0.03, 1.0, length - 1.6, 0, 2.25, -0.2), box(2.2, 1.35, 0.04, 0, 2.2, h - 0.08, -0.12), box(2.1, 0.9, 0.04, 0, 2.4, -h + 0.04))
    add(PAINT, box(2.3, 0.12, length - 1, 0, 3.22, -0.1))
    add(DARK, box(2.45, 0.3, length - 0.2, 0, 0.45, 0))
    wheels(0.48, 3.6, -3.4)
  } else if (kind === 'van') {
    add(PAINT, slab([[h, 0.45, w - 0.06], [h - 0.05, 0.95, w - 0.05], [h - 0.85, 1.22, w - 0.04], [h - 1.55, 2.12, w - 0.14], [-h + 0.05, 2.2, w - 0.12], [-h, 0.45, w]]))
    add(GLASS, slab([[h - 0.9, 1.28, w - 0.12], [h - 1.5, 2.02, w - 0.2], [h - 1.44, 2.05, w - 0.2], [h - 0.84, 1.27, w - 0.12]]), box(width - 0.02, 0.5, 0.9, 0, 1.62, h - 2.1), box(1.4, 0.55, 0.03, 0, 1.65, -h + 0.01))
    add(DARK, box(width - 0.05, 0.22, length, 0, 0.4, 0), box(0.03, 1.5, 0.03, 0, 1.3, -h - 0.005))
    wheels(0.36, h - 0.95, -h + 1.05)
    plate()
  } else if (kind === 'pickup') {
    add(PAINT, slab([[h, 0.55, w - 0.05], [h - 0.05, 1.02, w - 0.05], [h - 1.4, 1.12, w - 0.03], [-h, 1.12, w - 0.03], [-h, 0.55, w - 0.03]]))
    add(GLASS, slab([[h - 1.45, 1.1, w - 0.12], [h - 2.0, 1.74, w - 0.25], [h - 3.05, 1.74, w - 0.25], [h - 3.2, 1.1, w - 0.12]]))
    add(PAINT, box(width - 0.46, 0.06, 1.1, 0, 1.77, h - 2.52))
    add(DARK, box(width - 0.3, 0.03, 1.7, 0, 1.125, -h + 0.95), box(width, 0.22, 0.14, 0, 0.55, -h))
    wheels(0.42, h - 0.95, -h + 1.1)
  } else {
    // Cars: the same recipe with other proportions.
    const f = { hatch: { nose: 0.85, roof: 1.46, back: 0.18, deck: 1.0, front: 0.85 }, sedan: { nose: 0.82, roof: 1.42, back: 0.95, deck: 0.98, front: 1.15 }, suv: { nose: 1.0, roof: 1.72, back: 0.12, deck: 1.15, front: 1.0 }, sports: { nose: 0.66, roof: 1.18, back: 0.75, deck: 0.92, front: 1.25 } }[kind]
    const belt = f.deck + 0.02
    add(PAINT, slab([[h, 0.34, w - 0.16], [h + 0.02, f.nose * 0.72, w - 0.1], [h - 0.25, f.nose, w - 0.07], [h - f.front, belt - 0.05, w - 0.02], [-h + f.back, f.deck, w - 0.02], [-h + 0.02, f.deck - 0.05, w - 0.08], [-h, 0.36, w - 0.08]]))
    const [a, b, c, d] = [h - f.front + 0.05, h - f.front - 0.75, -h + f.back + 0.62, -h + f.back + 0.02]
    add(GLASS, slab([[a, belt - 0.06, w - 0.1], [b, f.roof - 0.03, w - 0.29], [c, f.roof - 0.04, w - 0.29], [d, f.deck - 0.02, w - 0.12]]))
    add(PAINT, slab([[b + 0.1, f.roof - 0.045, w - 0.28], [b, f.roof, w - 0.32], [c, f.roof - 0.01, w - 0.32], [c - 0.14, f.roof - 0.1, w - 0.28]]))
    for (const s of [1, -1]) add(PAINT, beam([s * (w - 0.11), belt - 0.03, (a + d) / 2 - 0.1], [s * (w - 0.285), f.roof - 0.02, (b + c) / 2 - 0.05], 0.06, 0.09), box(0.18, 0.12, 0.1, s * (w + 0.02), belt + 0.06, a - 0.5))
    add(DARK, box(width - 0.14, 0.2, length - 0.1, 0, 0.32, 0), box(width - 0.3, 0.2, 0.04, 0, 0.42, -h - 0.02), box(width - 0.7, 0.14, 0.04, 0, 0.5, h + 0.02))
    if (kind === 'sports') add(DARK, box(width - 0.2, 0.05, 0.28, 0, f.deck + 0.2, -h + 0.15), box(0.06, 0.2, 0.1, 0.5, f.deck + 0.08, -h + 0.17), box(0.06, 0.2, 0.1, -0.5, f.deck + 0.08, -h + 0.17))
    wheels(kind === 'suv' ? 0.38 : 0.34, h - 0.85, -h + 0.85)
    plate()
  }
  return merge(parts)
}

interface Placed {
  s: number
  lateral: number
  yaw: number
  kind: Kind
  tone: number
  id: number
  /** Facing us. */
  oncoming: boolean
  braking: boolean
  /** +1 left, -1 right, 0 off. */
  blink: number
}

/** All the others: one draw call per kind of car, one for every lamp, one for the glow round them at night. */
export class TrafficMesh {
  readonly group = new THREE.Group()
  private meshes: Record<string, THREE.InstancedMesh> = {}
  private lamps: THREE.InstancedMesh
  private glow: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private glowAt = new THREE.BufferAttribute(new Float32Array(MOST * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage)
  private glowColor = new THREE.BufferAttribute(new Float32Array(MOST * 4 * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private glows = 0
  private count: Record<string, number> = {}
  private lampCount = 0
  /** Cars on the other side: only there to be looked at. */
  private others = Array.from({ length: 16 }, (_, i) => ({ s: i * 62 + Math.random() * 40, lane: i % 3, speed: 27 + Math.random() * 9, tone: Math.random(), kind: (['sedan', 'suv', 'hatch', 'lorry', 'sedan', 'van', 'hatch', 'sports'] as Kind[])[i % 8], id: 1000 + i }))
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler(0, 0, 0, 'YXZ')
  private p = new THREE.Vector3()
  private one = new THREE.Vector3(1, 1, 1)
  private size = new THREE.Vector3()
  private c = new THREE.Color()
  private at = new THREE.Vector3()
  private time = 0
  private run: Highway

  constructor(run: Highway) {
    this.run = run
    const body = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    for (const kind of Object.keys(kinds) as Kind[]) {
      const mesh = new THREE.InstancedMesh(shape(kind), body, 40)
      mesh.setColorAt(0, this.c.set('#fff'))
      mesh.castShadow = true
      this.meshes[kind] = mesh
    }
    this.lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MOST * 6)
    this.lamps.setColorAt(0, this.c)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', this.glowAt)
    g.setAttribute('color', this.glowColor)
    this.glow = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 700 }, power: { value: 1 } },
      vertexShader: 'attribute vec4 color; uniform float scale; varying vec3 k; void main() { k = color.rgb; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(color.a * scale / -p.z, 3.0, 220.0); k *= smoothstep(1.0, 5.0, -p.z) * smoothstep(620.0, 260.0, -p.z); }',
      fragmentShader: 'uniform float power; varying vec3 k; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - r); gl_FragColor = vec4(k * a * a * a * power, 1.0); }',
    }))
    this.glow.renderOrder = 8
    for (const o of [...Object.values(this.meshes), this.lamps, this.glow]) {
      o.frustumCulled = false
      this.group.add(o)
    }
    for (const o of Object.values(this.meshes)) o.renderOrder = -3
  }

  /** ahead: seconds since the last physics step. */
  update(dt: number, ahead: number, night: number, reach: number, scale: number) {
    this.time += dt
    const { run } = this
    this.count = {}
    this.lampCount = this.glows = 0
    this.glow.material.uniforms.scale.value = scale
    this.glow.material.uniforms.power.value = 0.25 + night * 0.75
    const blinkOn = this.time % 0.66 < 0.36
    for (const c of run.traffic.cars) {
      if (c.s - run.spot.s > reach) continue
      this.put({ s: c.s + c.speed * ahead, lateral: c.lateral, yaw: c.yaw, kind: c.kind, tone: c.tone, id: c.id, oncoming: false, braking: c.braking, blink: c.to !== c.lane && !c.careless && blinkOn ? Math.sign(c.lane - c.to) : 0 }, night)
    }
    for (const o of this.others) {
      o.s -= o.speed * dt
      if (o.s < run.spot.s - 60) o.s += 62 * this.others.length
      if (o.s > run.spot.s + 62 * this.others.length + 60) o.s = run.spot.s + Math.random() * 900
      if (o.s - run.spot.s < reach) this.put({ s: o.s, lateral: 14.3 + o.lane * 3.8, yaw: Math.PI, kind: o.kind, tone: o.tone, id: o.id, oncoming: true, braking: false, blink: 0 }, night)
    }
    for (const [kind, mesh] of Object.entries(this.meshes)) {
      mesh.count = this.count[kind] ?? 0
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
    this.lamps.count = this.lampCount
    this.lamps.instanceMatrix.needsUpdate = this.lamps.instanceColor!.needsUpdate = true
    this.glow.geometry.setDrawRange(0, this.glows)
    this.glowAt.needsUpdate = this.glowColor.needsUpdate = true
  }

  private put(o: Placed, night: number) {
    const mesh = this.meshes[o.kind]
    const i = this.count[o.kind] ?? 0
    if (i >= 40) return
    this.count[o.kind] = i + 1
    const at = this.run.path.at(o.s, o.lateral)
    this.p.set(at.x, lift(o.s), at.z)
    this.e.set(-Math.atan(slope(o.s)) * (o.oncoming ? -1 : 1), at.yaw + o.yaw, 0)
    this.q.setFromEuler(this.e)
    mesh.setMatrixAt(i, this.m.compose(this.p, this.q, this.one))
    const list = o.kind === 'lorry' ? loads : paints
    const taxi = o.kind === 'sedan' && regionAt(o.s) === 'city' && o.id % 3 === 0
    mesh.setColorAt(i, this.c.set(taxi ? '#f2b21c' : list[Math.floor(o.tone * list.length)]))

    const { width, length } = kinds[o.kind]
    const tall = o.kind === 'lorry' || o.kind === 'bus'
    const y = tall ? 0.95 : o.kind === 'van' || o.kind === 'suv' ? 0.95 : 0.76
    const x = width / 2 - 0.24
    for (const s of [1, -1]) {
      if (!o.oncoming) {
        const on = o.braking ? 2.4 : 0.35 + night * 0.75
        this.lamp(s * x, y, -length / 2 - 0.02, tall ? 0.2 : 0.34, tall ? 0.3 : 0.13, 1 * on, 0.06 * on, 0.05 * on)
        this.halo(s * x, y, -length / 2 - 0.15, 1, 0.07, 0.04, o.braking ? 1.5 : 0.8, (o.braking ? 1 : 0.6 * night))
        if (o.blink === s) {
          this.lamp(s * (x + 0.14), y - 0.02, -length / 2 - 0.03, 0.16, 0.16, 2.6, 1.1, 0.05)
          this.lamp(s * (x + 0.14), y - 0.1, length / 2, 0.16, 0.12, 2.6, 1.1, 0.05)
          this.halo(s * (x + 0.14), y, -length / 2 - 0.2, 1, 0.5, 0.05, 1.5, 1)
        }
      } else {
        this.lamp(s * x, y - 0.12, length / 2 + 0.01, 0.3, 0.14, 1.6, 1.5, 1.3)
        this.halo(s * x, y - 0.12, length / 2 + 0.2, 1, 0.92, 0.72, 2.2, 0.3 + night * 0.5)
      }
    }
  }

  private lamp(x: number, y: number, z: number, w: number, h: number, r: number, g: number, b: number) {
    const i = this.lampCount
    if (i >= MOST * 6) return
    this.lampCount++
    this.at.set(x, y, z).applyQuaternion(this.q).add(this.p)
    this.lamps.setMatrixAt(i, this.m.compose(this.at, this.q, this.size.set(w, h, 0.06)))
    this.lamps.setColorAt(i, this.c.setRGB(r, g, b))
  }
  private halo(x: number, y: number, z: number, r: number, g: number, b: number, size: number, power: number) {
    if (this.glows >= MOST * 4 || power < 0.02) return
    this.at.set(x, y, z).applyQuaternion(this.q).add(this.p)
    this.glowAt.setXYZ(this.glows, this.at.x, this.at.y, this.at.z)
    this.glowColor.setXYZW(this.glows++, r * power, g * power, b * power, size)
  }
}
