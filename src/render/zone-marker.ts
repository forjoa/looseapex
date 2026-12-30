import * as THREE from 'three'
import type { DriftScore } from '../sim/drift-score.ts'
import type { Terrain } from '../sim/terrain.ts'

const LIVE = new THREE.Color('#ff5a24')
const INSIDE = new THREE.Color('#ffd75e')
const SEGMENTS = 48

/** The live drift zone: a painted ring that fills up, a wall of light, and an arrow to find it. */
export class ZoneMarker {
  readonly group = new THREE.Group()
  private ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private filled: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private wall: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private arrow: THREE.Mesh
  private terrain: Terrain
  private drift: DriftScore
  private at = -1
  private time = 0

  constructor(terrain: Terrain, drift: DriftScore) {
    this.terrain = terrain
    this.drift = drift
    const flat = (opacity: number) => new THREE.MeshBasicMaterial({ color: LIVE, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false })
    this.ring = new THREE.Mesh(new THREE.BufferGeometry(), flat(0.45))
    this.filled = new THREE.Mesh(new THREE.BufferGeometry(), flat(0.95))
    const wall = new THREE.CylinderGeometry(1, 1, 1, SEGMENTS, 1, true).translate(0, 0.5, 0)
    const fade = new Float32Array(wall.attributes.position.count * 4).fill(1)
    for (let i = 0; i < wall.attributes.position.count; i++) fade[i * 4 + 3] = wall.attributes.position.getY(i) > 0.5 ? 0 : 0.32
    wall.setAttribute('color', new THREE.BufferAttribute(fade, 4))
    this.wall = new THREE.Mesh(wall, new THREE.MeshBasicMaterial({ color: LIVE, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }))
    this.arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.9, 4).rotateX(Math.PI / 2).scale(1, 0.35, 1),
      new THREE.MeshBasicMaterial({ color: LIVE, fog: false }),
    )
    this.group.add(this.ring, this.filled, this.wall, this.arrow)
    for (const m of this.group.children) m.frustumCulled = false
  }

  update(dt: number, car: THREE.Vector3) {
    const { drift, terrain } = this
    const { x, z } = drift.zone
    const r = terrain.arena!.zoneRadius
    this.time += dt
    if (this.at !== drift.cleared) {
      this.at = drift.cleared
      const strip = (from: number, to: number, turns = 1) => {
        const pos: number[] = []
        const idx: number[] = []
        for (let i = 0; i <= SEGMENTS * turns; i++) {
          const a = (i / SEGMENTS) * Math.PI * 2
          for (const d of [from, to]) {
            const [px, pz] = [x + Math.sin(a) * d, z + Math.cos(a) * d]
            pos.push(px, terrain.heightAt(px, pz) + 0.06, pz)
          }
          if (i < SEGMENTS * turns) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
        g.setIndex(idx)
        return g
      }
      this.ring.geometry.dispose()
      this.filled.geometry.dispose()
      this.ring.geometry = strip(r - 0.9, r)
      this.filled.geometry = strip(r - 1.5, r - 0.2, 2)
      this.wall.position.set(x, terrain.heightAt(x, z) - 0.6, z)
    }
    // The paint follows the car round, from where the slide came in. Twice round, so that it can begin anywhere.
    const drawn = Math.min(SEGMENTS, Math.round(drift.fill * SEGMENTS))
    const first = Math.floor((drift.from / (Math.PI * 2) + 1) * SEGMENTS) % SEGMENTS
    this.filled.geometry.setDrawRange((drift.turning > 0 ? first : (first - drawn + SEGMENTS) % SEGMENTS) * 6, drawn * 6)
    const color = drift.inside ? INSIDE : LIVE
    this.ring.material.color.copy(color)
    this.wall.material.color.copy(color)
    const pulse = drift.inside && drift.sliding ? 1 + Math.sin(this.time * 14) * 0.12 : 1
    this.wall.scale.set(r, 3.4 * pulse, r)

    const [dx, dz] = [x - car.x, z - car.z]
    this.arrow.visible = Math.hypot(dx, dz) > r + 4
    this.arrow.position.set(car.x, car.y + 2.1 + Math.sin(this.time * 5) * 0.06, car.z)
    this.arrow.rotation.y = Math.atan2(dx, dz)
  }
}
