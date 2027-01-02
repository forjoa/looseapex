import * as THREE from 'three'
import { clamp, lerp } from '../sim/util.ts'
import type { Vehicle } from '../sim/vehicle.ts'
import { SEAT, Shake } from './shake.ts'

/** Seconds in which everything that comes down belongs to one landing. */
const ONE_LANDING = 0.35

const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt))

/**
 * Chase camera with lag. It aims between where the car points and where it travels, so a
 * drift shows the flank of the car instead of just swinging the world around.
 */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1600)
  heightAt: (x: number, z: number) => number = () => -Infinity
  /** Reduced motion: no shake, and a gentler zoom. */
  calm = false
  /** The driver's eye in body coordinates, or null to follow from behind. */
  eye: THREE.Vector3 | null = null
  /** How far the body leans over, radians. */
  leaning = 0
  /** 0..1 of extra rush, on top of what speed gives. */
  kick = 0
  /** The next picture follows a cut: no zooming and no swinging over from where it was. */
  cut = false
  /** Circling a parked car for the home page. */
  orbit = false
  /** And standing beside it, where its wheels are. */
  beside = false
  /** On a floor: whatever hill there is outside does not count. */
  indoors = false
  private near = 0
  /** On a cruise: lower, later, and in no hurry. */
  easy = false
  /** A motorway or a cruise: asphalt without a single stone in it. */
  smooth = false
  /** Which spots are kerb, where there are kerbs. */
  kerb: ((x: number, z: number) => boolean) | null = null
  /** What the ground does, and nothing else does. */
  readonly ground = new Shake()
  private kerbed = 0
  /** Seconds since the last landing, and how hard that was. */
  private sinceHit = 9
  private hit = 0
  private soft = new THREE.Quaternion()
  private sway = new THREE.Vector3()
  private look = 0
  private turn = new THREE.Quaternion()
  private yaw = 0
  private distance = 5.6
  private y = 0
  private shake = 0
  /** Vertical spring that takes the hit of a landing: offset and velocity. */
  private dip = 0
  private dipSpeed = 0
  /** 0..1 how far into a slide we are, and its signed version for the horizon. */
  private slide = 0
  private roll = 0
  /** The rider's head: comes along with a lean later than the bike, and not all the way. */
  private head = 0
  private lastSpeed = 0
  private accel = 0
  private time = 0
  private dir = new THREE.Vector3()
  private target = new THREE.Vector3()

  snap(carPos: THREE.Vector3, yaw: number) {
    this.soft.setFromAxisAngle(UP, yaw)
    this.sway.set(0, 0, 0)
    this.look = 0
    this.yaw = yaw
    this.y = carPos.y
    this.distance = 5.6
    this.lastSpeed = 0
    this.accel = 0
    this.ground.reset()
    this.kerbed = this.hit = 0
    this.sinceHit = 9
    this.shake = this.dip = this.dipSpeed = this.slide = this.roll = this.head = 0
  }

  /** The car came down: the camera drops with it and springs back, once. Wheels that skip after it are the same landing. */
  land(amount: number) {
    const hard = clamp(amount, 0, 1)
    const more = this.sinceHit < ONE_LANDING ? Math.max(0, hard - this.hit) : hard
    if (!more) return
    this.hit = hard
    this.sinceHit = 0
    this.dipSpeed -= more * 6.5
  }

  bump(amount: number) {
    this.shake = Math.min(1, this.shake + amount)
  }

  update(dt: number, carPos: THREE.Vector3, carRot: THREE.Quaternion, v: Vehicle) {
    this.time += dt
    this.sinceHit += dt
    const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
    if (dt > 0) this.accel = damp(this.accel, clamp((v.forwardSpeed - this.lastSpeed) / dt, -14, 10), 5, dt)
    this.lastSpeed = v.forwardSpeed

    this.dir.set(0, 0, 1).applyQuaternion(carRot)
    const heading = Math.atan2(this.dir.x, this.dir.z)
    let travel = heading
    if (v.forwardSpeed > 3) travel = Math.atan2(v.velocity.x, v.velocity.z)
    const offset = clamp(wrap(travel - heading), -1.1, 1.1)
    const aim = heading + offset * 0.55 * clamp((speed - 3) / 8, 0, 1)
    this.yaw += wrap(aim - this.yaw) * (1 - Math.exp(-(4.2 + speed * 0.06) * (this.easy ? 0.55 : 1) * dt))

    // Falls back under acceleration, tucks in with speed and under braking.
    const angle = clamp((Math.abs(v.slip) - 0.12) / 0.5, 0, 1) * clamp((speed - 5) / 8, 0, 1) * (v.grounded > 0 ? 1 : 0)
    this.slide = damp(this.slide, angle, angle > this.slide ? 3.5 : 2.2, dt)
    const lean = v.cfg.leans && !this.calm && v.grounded ? clamp((v.yawRate * v.forwardSpeed) / 9.81, -1, 1) * 0.09 : 0
    const float = this.easy && !this.calm ? clamp((v.yawRate * v.forwardSpeed) / 9.81, -1, 1) * 0.05 : 0
    this.roll = damp(this.roll, float + lean - Math.sign(v.slip) * angle * 0.045, this.easy ? 1.6 : 3, dt)
    /** 0 standing .. 1 flat out. Most of it arrives by 100 km/h, where people actually drive. */
    const rush = (1 - (1 - clamp(speed / 46, 0, 1)) ** 1.7) * (this.easy ? 0.5 : 1)
    // A slide opens the picture up: a little further back, a little wider.
    const wanted = 5.7 + this.slide * 0.75 - rush * 0.95 + clamp(this.accel, -10, 8) * 0.085
    this.distance = damp(this.distance, wanted, 4, dt)
    this.y = damp(this.y, carPos.y, 11, dt)

    const cam = this.camera
    this.shake = damp(this.shake, 0, 6, dt)
    // Fixed sub-steps keep the spring stable on slow frames.
    for (let t = dt; t > 0; t -= 1 / 120) {
      const h = Math.min(t, 1 / 120)
      this.dipSpeed += (-190 * this.dip - 17 * this.dipSpeed) * h
      this.dip += this.dipSpeed * h
    }
    let kerbs = 0
    if (this.kerb) for (let i = 0; i < v.wheels.length; i++) if (v.wheels[i].contact && this.kerb(v.wheels[i].point.x, v.wheels[i].point.z)) kerbs++
    // Up onto it is a knock of its own.
    if (kerbs > this.kerbed && speed > 5) this.bump(0.12 * (kerbs - this.kerbed))
    this.kerbed = kerbs
    this.ground.update(dt, v, speed, this.smooth, kerbs)
    if (this.orbit) return this.circle(carPos, dt)
    if (this.eye) return this.sit(this.eye, dt, carPos, carRot, v, offset, rush)
    this.lens(0.3)
    // Narrow (portrait) screens need more distance to keep the road visible.
    const narrow = clamp(1.25 / cam.aspect, 1, 1.7)
    const { back, up } = v.cfg.camera
    const d = (this.distance + back) * narrow
    cam.position.set(carPos.x - Math.sin(this.yaw) * d, this.y + ((this.easy ? 1.6 : 2.1) + up - rush * 0.45) * narrow, carPos.z - Math.cos(this.yaw) * d)
    const floor = this.heightAt(cam.position.x, cam.position.z) + 0.9
    if (cam.position.y < floor) cam.position.y = floor

    const jolt = this.calm ? 0 : this.shake * 0.16
    const ground = this.calm ? 0 : 1
    cam.position.y += this.dip + Math.sin(this.time * 61) * jolt + this.ground.up * ground
    cam.position.x += Math.sin(this.time * 47 + 1) * jolt * 0.6 + this.ground.side * ground

    this.target.set(carPos.x + Math.sin(this.yaw) * 5, this.y + 0.8, carPos.z + Math.cos(this.yaw) * 5)
    cam.lookAt(this.target)
    cam.rotateZ(this.roll)
    this.zoom(56 + this.slide * 7 + (this.calm ? 12 : 31) * rush + (this.calm ? 3 : 11) * this.kick, dt)
  }

  private zoom(fov: number, dt: number) {
    const cam = this.camera
    if (Math.abs(fov - cam.fov) > 0.02) {
      cam.fov = this.cut ? fov : damp(cam.fov, fov, 5, dt)
      cam.updateProjectionMatrix()
    }
    this.cut = false
  }

  /** Things are closer inside a car than behind it. */
  private lens(near: number) {
    if (this.camera.near === near) return
    this.camera.near = near
    this.camera.updateProjectionMatrix()
  }

  /** In the driver's seat: the head follows the car a moment late, and looks where it is going. */
  private sit(eye: THREE.Vector3, dt: number, carPos: THREE.Vector3, carRot: THREE.Quaternion, v: Vehicle, offset: number, rush: number) {
    const cam = this.camera
    this.lens(0.1)
    this.soft.slerp(carRot, this.cut ? 1 : 1 - Math.exp(-(this.calm ? 40 : 22) * dt))
    const side = clamp((v.yawRate * v.forwardSpeed) / 9.81, -1.2, 1.2)
    const k = 1 - Math.exp(-6 * dt)
    // Thrown back by the engine, forward by the brakes, outwards by corners.
    this.sway.x += ((this.calm ? 0 : side * -0.028) - this.sway.x) * k
    this.sway.z += ((this.calm ? 0 : clamp(-this.accel, -9, 12) * 0.0055 - this.kick * 0.035) - this.sway.z) * k
    this.look = damp(this.look, clamp(offset * 0.75 + v.yawRate * 0.1, -0.7, 0.7), 5, dt)
    cam.position.copy(eye).add(this.sway)
    const jolt = this.calm ? 0 : this.shake * 0.05
    const ground = this.calm ? 0 : SEAT
    cam.position.y += clamp(this.dip, -0.3, 0.3) * 0.2 + Math.sin(this.time * 61) * jolt + this.ground.up * ground
    cam.position.x += Math.sin(this.time * 47 + 1) * jolt * 0.6 + this.ground.side * ground
    this.head = damp(this.head, this.leaning * (this.calm ? 0.6 : 0.85), 7, dt)
    if (v.cfg.leans) cam.position.applyAxisAngle(AXIS_Z, this.head)
    cam.position.applyQuaternion(carRot).add(carPos)
    // A little of a lean reaches the horizon: the neck does the rest. More than this made people sick.
    cam.quaternion.copy(this.soft)
    cam.quaternion.multiply(this.turn.setFromAxisAngle(AXIS_Z, this.head * (this.calm ? 0 : 0.2)))
    cam.quaternion.multiply(this.turn.setFromAxisAngle(UP, Math.PI + this.look))
    cam.rotateX(-0.045)
    const narrow = clamp(1.25 / cam.aspect, 1, 1.7)
    this.zoom((60 + (this.calm ? 8 : 24) * rush + (this.calm ? 2 : 10) * this.kick) * (1 + (narrow - 1) * 0.3), dt)
  }

  private circle(carPos: THREE.Vector3, dt: number) {
    const cam = this.camera
    this.lens(0.3)
    this.near = damp(this.near, this.beside ? 1 : 0, 4, dt)
    const a = this.yaw + 2.55 - this.near * 0.72 + Math.sin(this.time * 0.13) * (0.75 - this.near * 0.5)
    const d = (5.9 + this.near * 1.1) * clamp(1.7 / cam.aspect, 1, 1.75)
    cam.position.set(carPos.x - Math.sin(a) * d, this.y + 1.05 - this.near * 0.35, carPos.z - Math.cos(a) * d)
    if (!this.indoors) cam.position.y = Math.max(cam.position.y, this.heightAt(cam.position.x, cam.position.z) + 0.6)
    cam.lookAt(carPos.x, this.y + 0.1, carPos.z)
    this.zoom(42, dt)
  }
}

const UP = new THREE.Vector3(0, 1, 0)
const AXIS_Z = new THREE.Vector3(0, 0, 1)
export const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}
