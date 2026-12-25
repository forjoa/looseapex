import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { FRAME, type Ghost } from '../sim/ghost.ts'
import { buildCar, leanTo } from './car-model.ts'
import { leanFor } from './car-view.ts'
import { seated } from './rider-model.ts'

/** Plays back the best run, exactly as recorded, on the same clock as the player. */
export class GhostView {
  readonly model
  private material: THREE.MeshBasicMaterial
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  private qa = new THREE.Quaternion()
  private qb = new THREE.Quaternion()
  private roll = 0
  private lean = 0
  private from = new THREE.Vector3()
  private to = new THREE.Vector3()
  private most: number
  private cfg: CarConfig

  constructor(cfg: CarConfig, color?: string) {
    this.model = buildCar(cfg, true)
    this.most = cfg.leans ?? 0
    this.cfg = cfg
    this.model.root.visible = false
    this.material = this.model.material as THREE.MeshBasicMaterial
    if (color) this.material.color.set(color)
  }

  update(ghost: Ghost | null, clock: number, alpha: number, player: THREE.Vector3) {
    const { root, wheels } = this.model
    const count = ghost ? ghost.frames.length / FRAME : 0
    root.visible = count > 0
    if (!ghost || !count) return
    // The recording holds the state before each tick; the car is drawn between the last two.
    const t = Math.max(0, Math.min(clock - 1 + alpha, count - 1))
    const i = Math.floor(t)
    const j = Math.min(i + 1, count - 1)
    const f = ghost.frames
    this.a.fromArray(f, i * FRAME)
    this.b.fromArray(f, j * FRAME)
    this.qa.fromArray(f, i * FRAME + 3)
    this.qb.fromArray(f, j * FRAME + 3)
    const jump = this.a.distanceToSquared(this.b) > 9
    const k = jump ? 0 : t - i
    root.position.lerpVectors(this.a, this.b, k)
    root.quaternion.slerpQuaternions(this.qa, this.qb, k)
    if (!jump) this.roll += this.a.distanceTo(this.b) * 0.5
    const { bike } = this.model
    if (bike && !jump) {
      // Recordings hold no lean: read it off the way the bike turned between two ticks.
      const { from, to } = this
      from.set(0, 0, 1).applyQuaternion(this.qa)
      to.set(0, 0, 1).applyQuaternion(this.qb)
      const turn = (from.z * to.x - from.x * to.z) * 60
      this.lean += (leanFor(this.most, turn * this.a.distanceTo(this.b) * 60) - this.lean) * 0.14
      leanTo(this.model, this.cfg, this.lean)
      bike.pose({ ...seated, lean: this.lean, stand: 0.4 }, f[i * FRAME + 7])
    }
    wheels.forEach((w, n) => {
      if (n < 2 && !bike) w.rotation.y = f[i * FRAME + 7]
      w.children[0].rotation.x = this.roll
    })
    // Fade out when overlapping the player: it is a reference, not an obstacle.
    const d = root.position.distanceTo(player)
    this.material.opacity = 0.34 * THREE.MathUtils.smoothstep(d, 1.5, 7)
    root.visible = this.material.opacity > 0.01
  }
}
