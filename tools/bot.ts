import { neutral, type Controls } from '../src/input/controls.ts'
import type { Race } from '../src/sim/race.ts'
import { ROAD_STEP } from '../src/sim/road.ts'
import { surfaces } from '../src/config/surfaces.ts'
import { rng } from '../src/sim/util.ts'

export interface Skill {
  /** Seconds between decisions and seconds of delay before they act. */
  think: number
  delay: number
  /** Share of the grip limit they dare to use in corners. >1 arrives too fast. */
  nerve: number
  /** Share of real braking ability they plan with. >1 brakes too late. */
  late: number
  /** Random steering mistakes per second. */
  slips: number
  handbrake: boolean
}
export const skills: Record<string, Skill> = {
  expert: { think: 0.05, delay: 0.05, nerve: 1.0, late: 0.85, slips: 0, handbrake: true },
  average: { think: 0.12, delay: 0.15, nerve: 0.9, late: 0.8, slips: 0.1, handbrake: false },
  novice: { think: 0.2, delay: 0.25, nerve: 1.02, late: 1.0, slips: 0.25, handbrake: false },
}

/** Plays with keys only: every control is 0 or 1, decided at human pace. */
export function keyboardBot(race: Race, skill: Skill, seed = 1) {
  const r = rng(seed)
  const queue: { at: number; c: Controls }[] = []
  let t = 0
  let nextThink = 0
  let current = neutral()
  let slip = 0
  let slipSide = 1
  const { road } = race.terrain
  return (): Controls => {
    t += 1 / 60
    if (t >= nextThink) {
      nextThink = t + skill.think * (0.7 + r() * 0.6)
      const v = race.vehicle
      const speed = Math.max(v.forwardSpeed, 0)
      const i = Math.floor(race.roadIndex)
      // Aim at a point on the road ahead.
      const look = i + Math.round((5 + speed * 0.55) / ROAD_STEP)
      const k = Math.min(look, road.count - 1)
      // People steer for where the car is about to be, not where it was when they looked.
      const dx = road.x[k] - v.position.x - v.velocity.x * skill.delay
      const dz = road.z[k] - v.position.z - v.velocity.z * skill.delay
      const travel = speed > 3 ? Math.atan2(v.velocity.x, v.velocity.z) : 0
      const q = v.rotation
      const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
      const face = (speed > 3 ? heading + 0.5 * wrap(travel - heading) : heading) + v.yawRate * skill.delay
      const err = wrap(Math.atan2(dx, dz) - face)
      const c = neutral()
      const dead = 0.035
      c.steer = err > dead ? 1 : err < -dead ? -1 : 0
      if (r() < skill.slips * skill.think) { slip = 0.2 + r() * 0.3; slipSide = r() < 0.5 ? 1 : -1 }
      if (slip > 0) { c.steer = slipSide; slip -= skill.think }

      // Look down the road for the corner that limits us now.
      let allowed = 99
      for (let j = i; j < Math.min(i + 75, road.count); j += 2) {
        const mu = surfaces[road.surface[j]].grip
        const vmax = Math.sqrt((mu * 9.81 * skill.nerve) / Math.max(Math.abs(road.curvature[j]), 1e-3))
        const dist = Math.max(0, (j - i) * ROAD_STEP - speed * skill.delay)
        const slope = (road.y[Math.min(j + 1, road.count - 1)] - road.y[i]) / Math.max(dist, 4)
        const decel = Math.max(1.5, mu * 9.81 * 1.2 * skill.late + slope * 6)
        allowed = Math.min(allowed, Math.sqrt(vmax * vmax + 2 * decel * dist))
      }
      c.throttle = speed < allowed - 0.5 ? 1 : 0
      c.brake = speed > allowed + 1.5 ? 1 : 0
      const tight = Math.abs(road.curvature[Math.min(i + 4, road.count - 1)]) > 1 / 32
      c.handbrake = skill.handbrake && tight && speed > 9 && Math.abs(err) > 0.3 && Math.abs(v.arcade.slip) < 0.25
      queue.push({ at: t + skill.delay, c })
    }
    while (queue.length && queue[0].at <= t) current = queue.shift()!.c
    return current
  }
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
