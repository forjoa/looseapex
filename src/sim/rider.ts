import type { CarConfig } from '../config/car.ts'
import { approach, clamp, lerp, smoothstep } from './util.ts'
import { atan2, exp, sin, tan } from './dmath.ts'

const G = 9.81
export type RiderConfig = NonNullable<CarConfig['rider']>

/** What the rider feels of the bike, once per step. Angles in rad, rates in rad/s. */
export interface Feel {
  steer: number
  /** What the hand asks for right now, before any smoothing: a turn is on its way. */
  hand: number
  throttle: number
  brake: number
  handbrake: boolean
  speed: number
  wheelbase: number
  /** Wheel angle the bars would have if they steered like a car's. */
  bars: number
  /** Average friction limit under the wheels. */
  grip: number
  /** The tyres dig in: anything softer than rock. */
  loose: boolean
  front: boolean
  rear: boolean
  /** Nose above the horizon, and above the ground the wheels stand on. */
  pitch: number
  pitchRate: number
  attitude: number
  /** Nose left of the way it is going. */
  yaw: number
  yawRate: number
  drifting: boolean
  /** In the air: seconds until the ground, and how steep it is there. */
  landing: number
  slope: number
}

/**
 * The one who rides. A rider steers by leaning, moves about on the pegs, and in the air is the
 * only thing there is to push against. Pure numbers in, numbers out, like the tyres:
 * the vehicle turns them into torques.
 */
export class Rider {
  /** Left is positive. */
  lean = 0
  leanRate = 0
  /** Weight: -1 over the back wheel .. 1 over the front. */
  shift = 0
  /** Angle of the front wheel that keeps this lean, and what the bars show on the way there. */
  wheelAngle = 0
  bars = 0
  /** On the back wheel, on the front wheel. */
  wheelie = false
  stoppie = 0
  /** Seconds since a wheel last touched the ground. */
  air = 0
  /** 1 right after a bad landing .. 0. */
  wobble = 0
  /** How bad the last landing was, 0 clean .. 1, and only in the step it happened. */
  landed = 0
  private wobbling = 0
  private pulled = 0
  private wide = 0
  /** Went too far: the front is on its way down, gas or not. */
  dropping = false

  /** Accelerations to apply to the bike, rad/s^2. */
  pitchAccel = 0
  yawAccel = 0

  update(c: RiderConfig, most: number, s: Feel, dt: number) {
    const grounded = s.front || s.rear
    this.pitchAccel = this.yawAccel = this.landed = 0
    if (grounded) {
      if (this.air > c.landing.after) this.touchDown(c, s)
      this.air = 0
      this.ride(c, most, s, dt)
    } else {
      this.air += dt
      this.fly(c, s, dt)
    }
    this.wobble = approach(this.wobble, 0, dt / c.landing.settle)
  }

  /** Lean first: the bars only follow. Below walking pace it is the other way round. */
  private ride(c: RiderConfig, most: number, s: Feel, dt: number) {
    const v = Math.max(s.speed, 0.5)
    // As far as the tyres can hold: on snow it stays nearly upright.
    const cap = Math.min(most, atan2(s.grip * c.lean.nerve, 1))
    const asked = clamp(atan2(v * v * tan(s.bars), s.wheelbase * G), -cap, cap)
    this.wobbling += dt * 21
    const target = asked + sin(this.wobbling) * this.wobble * 0.3
    this.swing(target, lerp(c.lean.quick, c.lean.heavy, clamp((s.speed - 30) / 20, 0, 1)), c.lean.calm, dt)
    const pull = G * tan(this.lean)
    // Felt over a tenth of a second: answered at once, the bars shake at 100 km/h and up.
    const wide = clamp((pull / Math.max(v, 5) - s.yawRate) * c.lean.wide * (s.loose ? 1 : c.lean.firm) * Math.min(1, 40 / v), -0.12, 0.12)
    this.wide = lerp(this.wide, wide, 1 - exp(-10 * dt))
    const held = atan2(s.wheelbase * pull, v * v) + this.wide
    this.wheelAngle = lerp(s.bars, held, smoothstep(c.lean.from, c.lean.full, s.speed))
    // Pushing the inside bar is what starts the lean.
    this.bars = this.wheelAngle - this.leanRate * c.lean.counter * smoothstep(c.lean.from, c.lean.full, s.speed)

    const straight = Math.abs(this.lean) < c.wheelie.straight
    this.pullUp(c, s, straight, dt)
    this.standOnNose(c, s, straight, dt)
    const want = this.wheelie ? -1 : s.brake > 0 ? -0.7 : s.throttle * 0.35
    this.shift = lerp(this.shift, want, 1 - exp(-7 * dt))
    this.pitchAccel -= this.shift * c.weight
  }

  /**
   * On the back wheel. Weight back and a handful of gas start it; gravity pulls the front down
   * less and less the higher it is, so the gas alone climbs slowly past the point of balance.
   * There the rider touches the brake, unless the lever is still being pulled: then it goes over.
   */
  private pullUp(c: RiderConfig, s: Feel, straight: boolean, dt: number) {
    const w = c.wheelie
    const back = s.handbrake && s.throttle > 0.5 && straight && Math.abs(s.hand) < 0.3 && Math.abs(s.steer) < 0.3 && !s.drifting && s.rear
    this.pulled = back ? this.pulled + dt : 0
    if (back && s.speed > w.from && s.speed < w.until) this.wheelie = true
    const over = s.attitude > w.over && !s.handbrake
    if (this.wheelie && (over || Math.abs(this.lean) > w.straight * 1.4 || !s.rear || s.brake > 0 || s.speed > w.until || (s.front && !back && s.attitude < 0.05 && s.pitchRate <= 0))) this.wheelie = false
    if (this.wheelie) {
      const pull = back && this.pulled < w.pull ? w.start : 0
      this.pitchAccel += pull + s.throttle * w.gas * (1 - s.attitude / w.top) - s.pitchRate * w.calm
      this.dropping = false
    } else if (s.rear && !s.front && s.attitude > 0.12) {
      // Coming down: gently, or with a stamp on the back brake when it had gone too far.
      if (over) this.dropping = true
      this.pitchAccel -= (this.dropping ? w.catch : 0) + s.pitchRate * w.calm
    } else this.dropping = false
  }

  /** On the front wheel: hard braking in a straight line, for as long as there is speed to lose. */
  private standOnNose(c: RiderConfig, s: Feel, straight: boolean, dt: number) {
    const w = c.stoppie
    const hard = s.front && straight && Math.abs(s.hand) < 0.3 && s.brake > 0.7 && s.speed > 3 ? clamp(s.grip - w.grip, 0, 1) * clamp((s.speed - 3) / 5, 0, 1) : 0
    this.stoppie = approach(this.stoppie, hard > 0 ? 1 : 0, dt / (hard > 0 ? w.delay : 0.12))
    if (this.stoppie < 1 || !hard) return
    const angle = -s.attitude
    this.pitchAccel -= w.lift * hard * (1 - angle / w.top) + s.pitchRate * w.calm
  }

  /**
   * Nothing to push against but the bike. Gas brings the nose up and the brakes bring it down, the
   * bars lay it over and swing the back out. Hands still, it follows the ground it will meet.
   */
  private fly(c: RiderConfig, s: Feel, dt: number) {
    const a = c.air
    const near = 1 - smoothstep(0.1, 0.7, s.landing)
    this.wheelie = false
    this.stoppie = 0
    const pitch = s.slope * near + s.throttle * a.gas - Math.max(s.brake, s.handbrake ? 1 : 0) * a.brake
    this.pitchAccel = clamp((pitch - s.pitch) * a.pitch - s.pitchRate * a.calm, -a.most, a.most)
    // A tap in the air does little, holding it is a whip, and before the ground most of it comes back.
    const whip = s.steer * smoothstep(0.1, 0.45, this.air) * lerp(a.late, 1, smoothstep(0.08, 0.36, s.landing))
    this.yawAccel = clamp((whip * a.whip - s.yaw) * a.yaw - s.yawRate * a.yawCalm, -a.most * 1.6, a.most * 1.6)
    this.swing(whip * a.flat, 8, 0.9, dt)
    this.bars = this.wheelAngle = clamp(-s.yaw * 0.8, -0.5, 0.5)
    this.shift = lerp(this.shift, clamp(-s.pitch * 1.4, -1, 1), 1 - exp(-6 * dt))
  }

  /** The angle decides: along the slope and pointing where it is going, or it costs speed. */
  private touchDown(c: RiderConfig, s: Feel) {
    const l = c.landing
    const long = Math.abs(s.attitude - l.best) - l.pitch
    const across = Math.abs(s.yaw) - l.yaw
    this.landed = clamp(Math.max(long / 0.5, across / 0.6), 0, 1)
    this.wobble = Math.max(this.wobble, this.landed)
  }

  private swing(target: number, quick: number, calm: number, dt: number) {
    this.leanRate += ((target - this.lean) * quick * quick - this.leanRate * 2 * calm * quick) * dt
    this.lean += this.leanRate * dt
  }
}
