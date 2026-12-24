import * as THREE from 'three'
import type { SurfaceId } from '../config/surfaces.ts'
import type { Vehicle } from '../sim/vehicle.ts'

/** Colour, and opacity when just rolling / fully sliding. */
const ink: Record<SurfaceId, [string, number, number]> = {
  asphalt: ['#17151c', 0, 0.62],
  dirt: ['#5b3d28', 0.26, 0.6],
  snow: ['#8d9abf', 0.36, 0.7],
  gravel: ['#55483d', 0.22, 0.5],
  grass: ['#5a4a2a', 0.22, 0.6],
  deepSnow: ['#8794bb', 0.5, 0.8],
  sand: ['#a87c4c', 0.42, 0.7],
  rock: ['#4a2a22', 0.05, 0.45],
  mud: ['#2f231a', 0.5, 0.8],
  wet: ['#1d1d25', 0.16, 0.42],
  wetDirt: ['#3a2a1f', 0.36, 0.7],
}
const HALF = 0.115
const MIN = 0.35

/** Persistent tyre marks: one ring buffer of quads, one draw call. Old marks fall off the end. */
export class SkidMarks {
  readonly mesh: THREE.Mesh
  private quads: number
  private head = 0
  private pos: THREE.BufferAttribute
  private col: THREE.BufferAttribute
  private last = Array.from({ length: 4 }, () => ({ on: false, x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, a: 0 }))
  private color = new THREE.Color()
  private middle = new THREE.Vector3()

  constructor(quads = 6000) {
    this.quads = quads
    const g = new THREE.BufferGeometry()
    this.pos = new THREE.BufferAttribute(new Float32Array(quads * 12), 3).setUsage(THREE.DynamicDrawUsage)
    this.col = new THREE.BufferAttribute(new Float32Array(quads * 16), 4).setUsage(THREE.DynamicDrawUsage)
    const index = new Uint16Array(quads * 6)
    for (let i = 0; i < quads; i++) index.set([0, 2, 1, 1, 2, 3].map((k) => k + i * 4), i * 6)
    g.setAttribute('position', this.pos)
    g.setAttribute('color', this.col)
    g.setIndex(new THREE.BufferAttribute(index, 1))
    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
  }

  /** Lift the pen, e.g. after a teleport. */
  break() {
    for (const l of this.last) l.on = false
  }

  step(v: Vehicle) {
    const speed = Math.hypot(v.velocity.x, v.velocity.z)
    for (let i = 0; i < 4; i++) {
      const w = v.wheels[i]
      // Two wheels stand on two close pairs of rays: one line down the middle of each.
      const twin = v.cfg.leans ? v.wheels[i ^ 1] : null
      if (twin && i % 2) continue
      const l = this.last[i]
      const [hex, roll, slide] = ink[w.surface]
      const a = w.contact && speed > 0.5 ? roll + (slide - roll) * Math.min(1, w.slip * 1.3) : 0
      if (a < 0.04) {
        l.on = false
        continue
      }
      const p = twin?.contact ? this.middle.lerpVectors(w.point, twin.point, 0.5) : w.point
      const moved = Math.hypot(p.x - l.x, p.z - l.z)
      if (l.on && moved < MIN) continue
      const [dx, dz] = l.on ? [(p.x - l.x) / moved, (p.z - l.z) / moved] : [v.velocity.x / speed, v.velocity.z / speed]
      // Sideways along the ground: normal x direction of travel.
      const n = w.normal
      const sx = n.y * dz * HALF
      const sz = -n.y * dx * HALF
      const sy = (n.z * dx - n.x * dz) * HALF
      const lift = 0.05
      const next = { on: true, x: p.x, y: p.y, z: p.z, lx: p.x + sx, ly: p.y + sy + lift, lz: p.z + sz, rx: p.x - sx, ry: p.y - sy + lift, rz: p.z - sz, a }
      if (l.on && moved < 4) {
        const k = this.head * 4
        this.pos.setXYZ(k, l.lx, l.ly, l.lz)
        this.pos.setXYZ(k + 1, l.rx, l.ry, l.rz)
        this.pos.setXYZ(k + 2, next.lx, next.ly, next.lz)
        this.pos.setXYZ(k + 3, next.rx, next.ry, next.rz)
        const c = this.color.set(hex)
        this.col.setXYZW(k, c.r, c.g, c.b, l.a)
        this.col.setXYZW(k + 1, c.r, c.g, c.b, l.a)
        this.col.setXYZW(k + 2, c.r, c.g, c.b, a)
        this.col.setXYZW(k + 3, c.r, c.g, c.b, a)
        this.pos.addUpdateRange(k * 3, 12)
        this.col.addUpdateRange(k * 4, 16)
        this.pos.needsUpdate = this.col.needsUpdate = true
        this.head = (this.head + 1) % this.quads
      }
      Object.assign(l, next)
    }
  }
}
