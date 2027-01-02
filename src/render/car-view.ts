import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import type { Vehicle } from '../sim/vehicle.ts'
import { buildCar, leanTo, type CarModel } from './car-model.ts'
import type { Rims } from '../rims.ts'
import type { Pose } from './rider-model.ts'
import { STEP } from '../sim/simulation.ts'
import { LegsView } from './legs-view.ts'
import { buildCockpit, openUp, type Cockpit } from './cockpit.ts'

/** The angle that balances a sideways acceleration, m/s^2. Left is positive. */
export const leanFor = (most: number, sideways: number) => THREE.MathUtils.clamp(Math.atan(sideways / 9.81), -most, most)

/** The visual state of a car at one physics step. */
class Snapshot {
  position = new THREE.Vector3()
  rotation = new THREE.Quaternion()
  suspension = [0, 0, 0, 0]
  spin = [0, 0, 0, 0]
  steer = 0
  /** On two wheels: what the rider is up to. */
  bars = 0
  pose: Pose = { lean: 0, shift: 0, stand: 0, air: 0, yaw: 0, dab: 0 }

  capture(v: Vehicle) {
    this.position.copy(v.body.translation())
    this.rotation.copy(v.body.rotation())
    for (let i = 0; i < 4; i++) {
      this.suspension[i] = v.wheels[i].suspension
      this.spin[i] = v.wheels[i].spin
    }
    this.steer = v.wheels[0].steer
    if (v.rider) this.watch(v, v.rider)
  }
  /** Reads the rider's mind once per step: the big moves come from the physics, the small ones from here. */
  private watch(v: Vehicle, r: NonNullable<Vehicle['rider']>) {
    const { pose: p } = this
    const flying = r.air > 0.08
    let rough = 0
    for (const i of [0, 2]) rough = Math.max(rough, Math.abs(v.wheels[i].suspension - this.last[i]) * 60)
    for (const i of [0, 2]) this.last[i] = v.wheels[i].suspension
    const loose = v.grounded > 0 && v.wheels[2].surface !== 'asphalt' && v.wheels[2].surface !== 'wet' && v.forwardSpeed > 9
    const up = flying || r.wheelie || r.wobble > 0.1 ? 1 : Math.min(1, rough * 0.55) + (loose ? 0.55 : 0)
    // Quick to their feet, slow to sit back down.
    p.stand += (Math.min(1, up) - p.stand) * (up > p.stand ? 0.14 : 0.025)
    p.air += ((flying ? 1 : 0) - p.air) * (flying ? 0.1 : 0.22)
    // The same lean, eased in: bodies this size do not jerk.
    p.lean += (r.lean - p.lean) * 0.2
    p.shift = r.shift
    p.yaw = v.slip ? -v.slip : 0
    const dab = !flying && Math.abs(r.lean) > 0.45 && v.forwardSpeed < 24 && v.forwardSpeed > 4 ? 1 : 0
    p.dab += (dab - p.dab) * 0.12
    this.bars = r.bars
  }
  private last = [0, 0, 0, 0]
  copy(o: Snapshot) {
    this.position.copy(o.position)
    this.rotation.copy(o.rotation)
    for (let i = 0; i < 4; i++) {
      this.suspension[i] = o.suspension[i]
      this.spin[i] = o.spin[i]
    }
    this.steer = o.steer
    this.bars = o.bars
    Object.assign(this.pose, o.pose)
  }
}

/** Draws the car between the last two physics steps, so any refresh rate looks smooth. */
export class CarView {
  readonly model: CarModel
  private prev = new Snapshot()
  private next = new Snapshot()
  private cfg: CarConfig
  private pose: Pose = { lean: 0, shift: 0, stand: 0, air: 0, yaw: 0, dab: 0 }
  /** Lamps on: some have to wake up first. */
  lit = false
  /** Tired of wheels. */
  bug = false
  private legs: LegsView | null = null
  private walked = new THREE.Vector3()
  /** A coat of lacquer over the paint. A weak machine does without: the paint itself is glossier then. */
  lacquer = true
  private cockpit: Cockpit | null = null
  private hands = 0
  private seated = false
  /** The body from outside, and opened up for the view from inside. */
  private shells: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null

  constructor(cfg: CarConfig, paint: string | null = null, rims: Rims = {}) {
    this.cfg = cfg
    this.model = buildCar(cfg, false, paint, rims)
  }

  /** From the driver's seat: what they see of the car, or the car as others see it. */
  set inside(on: boolean) {
    const { shell } = this.model
    if (on && !this.cockpit) {
      this.model.coach.add((this.cockpit = buildCockpit(this.cfg)).root)
      this.shells = [shell.geometry, openUp(shell.geometry, this.cfg)]
    }
    this.seated = on
    if (this.shells) shell.geometry = this.shells[on ? 1 : 0]
    if (this.cockpit) this.cockpit.root.visible = on
    const { bike } = this.model
    if (bike) {
      bike.rider.mesh.visible = !on
      bike.hands.visible = on
    }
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
    const want = THREE.MathUtils.clamp(v.wheels[0].steer * 4.5 + v.yawRate * 0.9, -2.4, 2.4)
    this.hands += (want - this.hands) * (1 - Math.exp(-14 * dt))
    this.cockpit.update(this.hands, v.rpm / v.cfg.drivetrain.maxRpm, boost)
  }

  /** The modelled car comes when it comes: whoever is looking then sees the right side of it. */
  private wear({ outside, inside }: NonNullable<CarModel['skin']>) {
    if (outside[0].visible === this.seated) {
      for (const m of outside) m.visible = !this.seated
      for (const m of inside) m.visible = this.seated
    }
    const { lamp, coat, panes } = this.model
    if (coat && coat.clearcoat > 0 !== this.lacquer) {
      coat.clearcoat = this.lacquer ? 1 : 0
      coat.roughness = this.lacquer ? 0.4 : 0.2
      // And its windows are shut: dark, as they look from outside anyway, and nothing is laid over anything.
      panes!.transparent = this.lacquer
      panes!.depthWrite = !this.lacquer
      panes!.opacity = this.lacquer ? 0.99 : 1
      panes!.needsUpdate = true
    }
    if (lamp) lamp.emissiveIntensity += ((this.lit ? 1.4 : 0.12) - lamp.emissiveIntensity) * 0.15
  }

  private walk(alpha: number) {
    const { body, root, wheels } = this.model
    if (!this.legs) {
      this.legs = new LegsView(this.cfg, wheels[0].position.y)
      this.walked.copy(root.position)
      body.add(this.legs.mesh)
    }
    const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion)
    const metres = this.walked.subVectors(root.position, this.walked).dot(ahead)
    this.walked.copy(root.position)
    const drop = [0, 1, 2, 3].map((i) => THREE.MathUtils.lerp(this.prev.suspension[i], this.next.suspension[i], alpha) - this.cfg.wheels.mountY)
    const rolling = this.legs.update(this.bug, this.steps * STEP, metres, drop)
    this.steps = 0
    for (const w of wheels) w.visible = rolling
  }
  /** Physics steps since the last picture: time as a clip sees it, too. */
  private steps = 0

  /** Call after every physics step. */
  capture(v: Vehicle) {
    this.prev.copy(this.next)
    this.next.capture(v)
    this.steps++
  }

  /** Call after a teleport so nothing is interpolated across it. */
  snap(v: Vehicle) {
    Object.assign(this.next.pose, { lean: 0, shift: 0, stand: 0, air: 0, yaw: 0, dab: 0 })
    this.next.capture(v)
    this.prev.copy(this.next)
  }

  update(alpha: number, braking: boolean) {
    const { root, bike, pops, wheels, brakeLights } = this.model
    const { prev, next } = this
    root.position.lerpVectors(prev.position, next.position, alpha)
    root.quaternion.slerpQuaternions(prev.rotation, next.rotation, alpha)
    const lerp = THREE.MathUtils.lerp
    for (let i = 0; i < 4; i++) {
      wheels[i].position.y = this.cfg.wheels.mountY - lerp(prev.suspension[i], next.suspension[i], alpha)
      if (i < 2) wheels[i].rotation.y = lerp(prev.steer, next.steer, alpha)
      wheels[i].children[0].rotation.x = lerp(prev.spin[i], next.spin[i], alpha)
    }
    if (bike) {
      const { pose } = this
      for (const k of Object.keys(pose) as (keyof Pose)[]) pose[k] = lerp(prev.pose[k], next.pose[k], alpha)
      leanTo(this.model, this.cfg, pose.lean, pose.air)
      bike.pose(pose, lerp(prev.bars, next.bars, alpha))
    }
    if (!bike && (this.bug || this.legs)) this.walk(alpha)
    if (pops) pops.group.position.y += ((this.lit ? 0 : -pops.drop) - pops.group.position.y) * 0.12
    if (this.model.skin) this.wear(this.model.skin)
    brakeLights?.color.set(braking ? '#ff3a20' : '#7a1010')
    // The coachwork rides its suspension: roll, pitch and bob read off the four corners,
    // smoothed so it settles like a body on springs rather than snapping with the physics.
    if (!bike) {
      const s = [0, 1, 2, 3].map((i) => lerp(prev.suspension[i], next.suspension[i], alpha))
      const roll = THREE.MathUtils.clamp(((s[0] + s[2]) - (s[1] + s[3])) * 0.16, -0.045, 0.045)
      const pitch = THREE.MathUtils.clamp(((s[0] + s[1]) - (s[2] + s[3])) * 0.13, -0.04, 0.04)
      const bob = THREE.MathUtils.clamp(-(s[0] + s[1] + s[2] + s[3]) * 0.012, -0.03, 0.03)
      const { coach } = this.model
      coach.rotation.z += (roll - coach.rotation.z) * 0.18
      coach.rotation.x += (pitch - coach.rotation.x) * 0.18
      coach.position.y += (bob - coach.position.y) * 0.18
    }
    const { glow } = this.model
    if (glow) {
      glow.front.opacity += ((this.lit ? 0.75 : 0) - glow.front.opacity) * 0.15
      glow.brake.opacity += ((braking ? 0.85 : this.lit ? 0.25 : 0) - glow.brake.opacity) * 0.3
    }
  }
}
