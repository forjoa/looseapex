import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import type { Vehicle } from '../sim/vehicle.ts'
import { buildCar, type CarModel } from './car-model.ts'
import { buildCockpit, openUp, type Cockpit } from './cockpit.ts'

/** The angle that balances a sideways acceleration, m/s^2. Left is positive. */
export const leanFor = (most: number, sideways: number) => THREE.MathUtils.clamp(Math.atan(sideways / 9.81) * 1.15, -most, most)

/** The visual state of a car at one physics step. */
class Snapshot {
  position = new THREE.Vector3()
  rotation = new THREE.Quaternion()
  suspension = [0, 0, 0, 0]
  spin = [0, 0, 0, 0]
  steer = 0
  lean = 0

  capture(v: Vehicle) {
    this.position.copy(v.body.translation())
    this.rotation.copy(v.body.rotation())
    for (let i = 0; i < 4; i++) {
      this.suspension[i] = v.wheels[i].suspension
      this.spin[i] = v.wheels[i].spin
    }
    this.steer = v.wheels[0].steer
    // As far as the corner asks, and back up in the air.
    if (v.cfg.leans) this.lean += (leanFor(v.cfg.leans, v.grounded ? v.yawRate * v.forwardSpeed : 0) - this.lean) * (v.grounded ? 0.16 : 0.05)
  }
  copy(o: Snapshot) {
    this.position.copy(o.position)
    this.rotation.copy(o.rotation)
    for (let i = 0; i < 4; i++) {
      this.suspension[i] = o.suspension[i]
      this.spin[i] = o.spin[i]
    }
    this.steer = o.steer
    this.lean = o.lean
  }
}

/** Draws the car between the last two physics steps, so any refresh rate looks smooth. */
export class CarView {
  readonly model: CarModel
  private prev = new Snapshot()
  private next = new Snapshot()
  private cfg: CarConfig
  private cockpit: Cockpit | null = null
  private hands = 0
  /** The body from outside, and opened up for the view from inside. */
  private shells: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null

  constructor(cfg: CarConfig, paint: string | null = null) {
    this.cfg = cfg
    this.model = buildCar(cfg, false, paint)
  }

  /** From the driver's seat: what they see of the car, or the car as others see it. */
  set inside(on: boolean) {
    const { shell } = this.model
    if (on && !this.cockpit) {
      this.model.body.add((this.cockpit = buildCockpit(this.cfg)).root)
      this.shells = [shell.geometry, openUp(shell.geometry, this.cfg)]
    }
    if (this.shells) shell.geometry = this.shells[on ? 1 : 0]
    if (this.cockpit) this.cockpit.root.visible = on
    if (this.model.rider) this.model.rider.visible = !on
  }
  get eye() {
    return this.cockpit?.eye ?? null
  }
  /** Lean of the body right now, radians. */
  get leaning() {
    return this.model.lean?.rotation.z ?? 0
  }

  /** The wheel in the driver's hands. boost: 0..1 of a tank. */
  hold(dt: number, v: Vehicle, boost: number) {
    if (!this.cockpit?.root.visible) return
    // Fast bends need tiny angles: turn the wheel by what the car does as much as by what the tyres do.
    const want = THREE.MathUtils.clamp(-v.wheels[0].steer * 4.5 - v.yawRate * 0.9, -2.4, 2.4)
    this.hands += (want - this.hands) * (1 - Math.exp(-14 * dt))
    this.cockpit.update(-this.hands, v.rpm / v.cfg.drivetrain.maxRpm, boost)
  }

  /** Call after every physics step. */
  capture(v: Vehicle) {
    this.prev.copy(this.next)
    this.next.capture(v)
  }

  /** Call after a teleport so nothing is interpolated across it. */
  snap(v: Vehicle) {
    this.next.lean = 0
    this.next.capture(v)
    this.prev.copy(this.next)
  }

  update(alpha: number, braking: boolean) {
    const { root, lean, wheels, brakeLights } = this.model
    const { prev, next } = this
    root.position.lerpVectors(prev.position, next.position, alpha)
    root.quaternion.slerpQuaternions(prev.rotation, next.rotation, alpha)
    const lerp = THREE.MathUtils.lerp
    for (let i = 0; i < 4; i++) {
      wheels[i].position.y = this.cfg.wheels.mountY - lerp(prev.suspension[i], next.suspension[i], alpha)
      if (i < 2) wheels[i].rotation.y = lerp(prev.steer, next.steer, alpha)
      wheels[i].children[0].rotation.x = lerp(prev.spin[i], next.spin[i], alpha)
    }
    if (lean) lean.rotation.z = -lerp(prev.lean, next.lean, alpha)
    brakeLights?.color.set(braking ? '#ff3a20' : '#7a1010')
  }
}
