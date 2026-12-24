import type { CarConfig } from '../config/car.ts'
import { approach, clamp, lerp } from './util.ts'
import { atan2, exp, hypot, tan } from './dmath.ts'

export interface ArcadeInput {
  /** Smoothed steering, -1 right .. +1 left. */
  steer: number
  throttle: number
  brake: number
  handbrake: boolean
  forwardSpeed: number
  sideSpeed: number
  yawRate: number
  /** Actual front wheel angle, rad. */
  wheelAngle: number
  wheelbase: number
  /** Average surface numbers under the car. */
  grip: number
  driftAngle: number
  /** Average rolling resistance: how far the wheels sink in. */
  soft: number
  /** Rolling resistance of the left side minus the right side. */
  dragBias: number
  /** 0..1 share of wheels on the ground. */
  contact: number
}

/**
 * Decides what help the driver gets this step. Pure numbers in, numbers out: the vehicle
 * applies them. States: gripping, and drifting (entered on purpose, or by a real slide).
 */
export class Arcade {
  /** 0 gripping .. 1 drifting. */
  drift = 0
  drifting = false
  /** +1 when the nose points left of travel, -1 right. */
  private side = 1
  /** Smoothed rate at which the direction of travel is turning. */
  private pathRate = 0
  private lastTravel = 0

  /** Yaw acceleration to apply at the centre of mass, rad/s^2. */
  yawAccel = 0
  /** Extra steering angle into the slide, rad. */
  counterSteer = 0
  /** Brake force for the outer front wheel, N, and which wheel (0 FL, 1 FR). */
  outerBrake = 0
  outerWheel = 0
  /** 0..1 how far the steering asks beyond the grip available. */
  scrub = 0
  /** Slip angle: positive when the car travels to its left. */
  slip = 0

  update(cfg: CarConfig['arcade'], s: ArcadeInput, travel: number, dt: number) {
    const d = cfg.drift
    const speed = hypot(s.forwardSpeed, s.sideSpeed)
    const forward = s.forwardSpeed > 1
    this.slip = speed > 2 && forward ? atan2(s.sideSpeed, s.forwardSpeed) : 0

    let turned = travel - this.lastTravel
    if (turned > Math.PI) turned -= 2 * Math.PI
    if (turned < -Math.PI) turned += 2 * Math.PI
    this.lastTravel = travel
    const rate = speed > 3 ? clamp(turned / dt, -2.5, 2.5) : 0
    this.pathRate = lerp(this.pathRate, rate, 1 - exp(-12 * dt))

    this.updateState(d, s, speed)
    this.drift = approach(this.drift, this.drifting ? 1 : 0, dt / d.blend)

    // Steer the wheels into the slide.
    this.counterSteer = this.slip * lerp(cfg.counterSteer, cfg.counterSteerDrift, this.drift)

    this.outerBrake = 0
    this.scrub = 0
    let accel = 0
    if (s.contact > 0) {
      // Yaw the steering geometry asks for, limited by what the tyres could hold.
      const v = s.forwardSpeed
      const limit = (s.grip * 9.81 * cfg.turnGripShare) / Math.max(Math.abs(v), 3)
      const asked = (v * tan(s.wheelAngle)) / s.wheelbase
      const wanted = clamp(asked, -limit, limit) + s.dragBias * cfg.surfacePull * clamp(v / 12, 0, 1)
      if (v > 0) this.scrub = clamp(Math.abs(asked) / limit - cfg.scrubFrom, 0, 1) * clamp((v - cfg.scrubSpeed) / 4, 0, 1) * (1 - this.drift)

      let grip = clamp((wanted - s.yawRate) * cfg.turnGain, -cfg.turnMaxAccel, cfg.turnMaxAccel)
      const over = Math.abs(this.slip) - cfg.slipFree
      if (over > 0 && forward) grip += Math.sign(this.slip) * over * cfg.slipGain
      const excess = Math.abs(s.yawRate) - Math.abs(wanted) - 0.15
      if (forward && excess > 0 && v > 6 && !this.drifting) {
        this.outerBrake = Math.min(excess * cfg.outerBrake, 3000)
        this.outerWheel = s.yawRate > 0 ? 1 : 0
      }

      // Heading controller: hold the drift angle the steering asks for.
      const into = s.steer * this.side
      let angle = into >= 0 ? lerp(d.angleNeutral, d.angleFull, into) : lerp(d.angleNeutral, d.angleCounter, -into)
      angle *= s.driftAngle
      if (s.throttle < 0.1 && !s.handbrake) angle *= 0.35
      const error = angle - -this.slip * this.side
      const yaw = this.pathRate + clamp(error * d.angleGain, -2.2, 2.2) * this.side
      const slide = clamp((yaw - s.yawRate) * d.yawGain, -d.maxAccel, d.maxAccel)

      accel = lerp(grip, slide, this.drift) * s.contact
    }
    this.yawAccel = accel
  }

  private updateState(d: CarConfig['arcade']['drift'], s: ArcadeInput, speed: number) {
    const angle = Math.abs(this.slip)
    if (!this.drifting) {
      const power = s.throttle > 0.9 && Math.abs(s.steer) > d.powerSteer && speed < d.powerSpeed && s.soft < d.powerSoft
      const asked = power || (s.handbrake && Math.abs(s.steer) > d.enterSteer)
      const slid = angle > 0.38
      if (speed > d.enterSpeed && s.forwardSpeed > 2 && (asked || slid) && s.contact > 0.4) {
        this.drifting = true
        this.side = slid ? -Math.sign(this.slip) : Math.sign(s.steer)
      }
      return
    }
    // Flick the other way (scandinavian): the slide changed side, follow it.
    if (angle > 0.12 && Math.sign(this.slip) === this.side) this.side = -this.side
    const settled = angle < d.exitAngle && !s.handbrake && s.steer * this.side < 0.5
    if (speed < d.holdSpeed || s.forwardSpeed < 0.5 || settled) this.drifting = false
  }
}
