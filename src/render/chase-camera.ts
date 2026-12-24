import * as THREE from 'three'
import { clamp, lerp } from '../sim/util.ts'
import type { Vehicle } from '../sim/vehicle.ts'

const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt))

/**
 * Chase camera with lag. It aims between where the car points and where it travels, so a
 * drift shows the flank of the car instead of just swinging the world around.
 */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1600)
  heightAt: (x: number, z: number) => number = () => -Infinity
  private yaw = 0
  private distance = 5.6
  private y = 0
  private shake = 0
  private lastSpeed = 0
  private accel = 0
  private time = 0
  private dir = new THREE.Vector3()
  private target = new THREE.Vector3()

  snap(carPos: THREE.Vector3, yaw: number) {
    this.yaw = yaw
    this.y = carPos.y
    this.distance = 5.6
    this.lastSpeed = 0
    this.accel = 0
    this.shake = 0
  }

  bump(amount: number) {
    this.shake = Math.min(1, this.shake + amount)
  }

  update(dt: number, carPos: THREE.Vector3, carRot: THREE.Quaternion, v: Vehicle, roughness: number) {
    this.time += dt
    const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
    if (dt > 0) this.accel = damp(this.accel, clamp((v.forwardSpeed - this.lastSpeed) / dt, -14, 10), 5, dt)
    this.lastSpeed = v.forwardSpeed

    this.dir.set(0, 0, 1).applyQuaternion(carRot)
    const heading = Math.atan2(this.dir.x, this.dir.z)
    let travel = heading
    if (v.forwardSpeed > 3) travel = Math.atan2(v.velocity.x, v.velocity.z)
    const offset = clamp(wrap(travel - heading), -1.1, 1.1)
    const aim = heading + offset * 0.55 * clamp((speed - 3) / 8, 0, 1)
    this.yaw += wrap(aim - this.yaw) * (1 - Math.exp(-(4.2 + speed * 0.06) * dt))

    // Falls back under acceleration, tucks in with speed and under braking.
    const wanted = 5.7 - clamp(speed / 45, 0, 1) * 0.7 + clamp(this.accel, -10, 8) * 0.085
    this.distance = damp(this.distance, wanted, 4, dt)
    this.y = damp(this.y, carPos.y, 11, dt)

    const cam = this.camera
    // Narrow (portrait) screens need more distance to keep the road visible.
    const narrow = clamp(1.25 / cam.aspect, 1, 1.7)
    const d = this.distance * narrow
    cam.position.set(carPos.x - Math.sin(this.yaw) * d, this.y + 1.75 * narrow, carPos.z - Math.cos(this.yaw) * d)
    const floor = this.heightAt(cam.position.x, cam.position.z) + 0.9
    if (cam.position.y < floor) cam.position.y = floor

    this.shake = damp(this.shake, 0, 6, dt)
    const jitter = this.shake * 0.16 + roughness * clamp(speed / 25, 0, 1) * 1.1
    cam.position.y += Math.sin(this.time * 61) * jitter
    cam.position.x += Math.sin(this.time * 47 + 1) * jitter * 0.6

    this.target.set(carPos.x + Math.sin(this.yaw) * 5, this.y + 0.75, carPos.z + Math.cos(this.yaw) * 5)
    cam.lookAt(this.target)
    const fov = 60 + 20 * clamp(speed / 44, 0, 1) ** 1.3
    if (Math.abs(fov - cam.fov) > 0.02) {
      cam.fov = damp(cam.fov, fov, 5, dt)
      cam.updateProjectionMatrix()
    }
  }
}

export const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}
