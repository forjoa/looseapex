import type { Highway } from '../src/sim/highway.ts'
import { laneAt } from '../src/config/highway.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import type { Race } from '../src/sim/race.ts'
import { ROAD_STEP } from '../src/sim/road.ts'
import { surfaces } from '../src/config/surfaces.ts'
import { STEP } from '../src/sim/simulation.ts'
import { rng } from '../src/sim/util.ts'
import type { Vehicle } from '../src/sim/vehicle.ts'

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
  expert: { think: 0.05, delay: 0.05, nerve: 0.97, late: 0.85, slips: 0, handbrake: true },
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
      const face = (speed > 3 ? heading + 0.5 * wrap(travel - heading) : heading) + v.yawRate * (skill.delay + (v.rider ? 0.08 : 0.15))
      // Feeling the car come round and easing the wheel in time is what catches a slide.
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
      // Pointing nowhere near the road nobody stays on the gas: that would only be a circle on the spot.
      c.throttle = speed < allowed - 0.5 && (Math.abs(err) < 1.2 || speed < 5) ? 1 : 0
      c.brake = speed > allowed + 1.5 ? 1 : 0
      const tight = Math.abs(road.curvature[Math.min(i + 4, road.count - 1)]) > 1 / 32
      c.handbrake = skill.handbrake && tight && speed > 9 && Math.abs(err) > 0.3 && Math.abs(v.slip) < 0.25
      queue.push({ at: t + skill.delay, c })
    }
    while (queue.length && queue[0].at <= t) current = queue.shift()!.c
    return current
  }
}
/** What anyone does with their nose against a tree: back off a little, wheel the other way, and on. */
export function backingOff(race: Race, bot: () => Controls) {
  let [still, back, side] = [0, 0, 1]
  return (): Controls => {
    const c = bot()
    if (race.phase !== 'racing') return c
    const slow = Math.abs(race.vehicle.forwardSpeed) < 1
    still = slow && !back ? still + 1 : 0
    if (still > 40) {
      back = 80
      side = c.steer ? -Math.sign(c.steer) : 1
    }
    if (!back) return c
    back--
    return { ...neutral(), brake: 1, steer: side }
  }
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** Arena driver: heads for the live zone and slides around its barrel. Keys only. */
export function arenaBot(race: Race, skill: Skill, seed = 1) {
  return backingOff(race, arenaKeys(race, skill, seed))
}
function arenaKeys(race: Race, skill: Skill, seed = 1) {
  const r = rng(seed)
  const queue: { at: number; c: Controls }[] = []
  let [t, nextThink, current, side] = [0, 0, neutral(), 1]
  // At the ring it draws the circle; how well depends on who is driving.
  let ring = -1
  let circle: null | (() => Controls) = null
  return (): Controls => {
    t += 1 / 60
    const { zone, cleared } = race.drift!
    const away = Math.hypot(zone.x - race.vehicle.position.x, zone.z - race.vehicle.position.z)
    if (ring !== cleared || away > 19) circle = null
    if (!circle && away < 14 && skill.think < 0.15 && !race.vehicle.rider) {
      ring = cleared
      const v = race.vehicle
      const [dx, dz] = [v.position.x - zone.x, v.position.z - zone.z]
      circle = circleBot(() => race.vehicle, zone, skill.delay < 0.1 ? 9 : 10, false, dz * v.velocity.x - dx * v.velocity.z >= 0 ? 1 : -1)
    }
    if (circle) return circle()
    if (t >= nextThink) {
      nextThink = t + skill.think * (0.7 + r() * 0.6)
      const v = race.vehicle
      const { zone } = race.drift!
      const [dx, dz] = [zone.x - v.position.x, zone.z - v.position.z]
      const dist = Math.hypot(dx, dz)
      const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
      const travel = speed > 3 ? Math.atan2(v.velocity.x, v.velocity.z) : 0
      const to = Math.atan2(dx, dz)
      if (dist > 16) side = wrap(to - travel) >= 0 ? 1 : -1
      // Aim beside the barrel, not at it; once close, orbit.
      const orbit = 8.5
      const aim = dist > orbit ? to - side * Math.asin(orbit / dist) : to - side * 1.7
      const err = wrap(aim - travel - v.yawRate * skill.delay * 0.4)
      const c = neutral()
      c.throttle = speed < (dist < 22 ? 11 : 17) ? 1 : 0
      c.brake = speed > (dist < 22 ? 14 : 24) ? 1 : 0
      c.steer = err > 0.05 ? 1 : err < -0.05 ? -1 : 0
      c.handbrake = dist < 24 && speed > 8 && Math.abs(v.slip) < 0.3 && c.steer !== 0
      queue.push({ at: t + skill.delay, c })
    }
    while (queue.length && queue[0].at <= t) current = queue.shift()!.c
    return current
  }
}

/**
 * Drives the highway with keys. `nerve` 0..1: how close it dares to pass and how much it
 * boosts; `late`: ticks between looks at the road, as people have.
 */
export function highwayBot(run: Highway, nerve: number, late: number, seed = 1) {
  const r = rng(seed)
  let keys: Controls = { ...neutral(), throttle: 1 }
  let goal = run.spot.lateral
  let wait = 0
  // A bike has to lean first: start earlier, and let go earlier.
  const [pace, before, lead] = run.vehicle.rider ? [6, 0.6, 0.5] : [7, 0.45, 0.25]
  let was = 0
  return (): Controls => {
    if (--wait > 0) return keys
    wait = Math.max(1, Math.round(late * (0.6 + r() * 0.8)))
    const { spot, width, length } = run
    const speed = run.vehicle.forwardSpeed
    let [best, least] = [goal, Infinity]
    let clear = 0
    for (let at = -9.2; at <= 7.6; at += 0.3) {
      let cost = Math.abs(at - spot.lateral) * 0.35 + (Math.abs(at) > 6.9 ? 14 : 0)
      let open = 300
      for (const c of run.traffic.cars) {
        const away = c.s - spot.s
        if (away < -length || away > 260) continue
        // Where it will be by the time we are there.
        const time = Math.max(0, away / Math.max(4, speed - c.speed))
        const there = c.to !== c.lane && time > 0.6 ? laneAt(c.to) : c.lateral
        for (const lateral of [c.lateral, there]) {
          const gap = Math.abs(lateral - at) - (c.width + width) / 2
          const reachable = Math.abs(at - spot.lateral) / pace + before
          if (gap < 0.35 + (1 - nerve) * 0.7) {
            cost += time < reachable + 0.5 ? 60 : 22 / (0.5 + time)
            if (time < 4) open = Math.min(open, away)
          } else if (gap < 1.2) cost -= nerve * 3 / (1 + time)
          // The way across has to be clear as well.
          if (time < reachable && Math.min(at, spot.lateral) - 1.6 < lateral && lateral < Math.max(at, spot.lateral) + 1.6 && Math.abs(away) < 30) cost += 40
        }
      }
      if (cost < least) [best, least, clear] = [at, cost, open]
    }
    goal = best
    // Cross at a pace that still leaves room to straighten up, and tap towards that pace.
    const want = Math.max(-pace, Math.min(pace, (goal - spot.lateral) * 1.6))
    const change = (run.sideways - was) / (wait * STEP)
    was = run.sideways
    const off = want - run.sideways - Math.max(-6, Math.min(6, change)) * lead
    const steer = Math.abs(off) < 0.5 ? 0 : Math.sign(off)
    const danger = least > 25 || clear < 30
    keys = { ...neutral(), steer, throttle: danger ? 0 : 1, brake: danger && speed > 30 ? 1 : 0, handbrake: !danger && nerve > 0.4 && run.boost > (run.boosting ? 0.05 : 0.6) }
    return keys
  }
}

/**
 * Drifts round a point and nothing else: the test of docs/drift-physics.md. It sees the car late,
 * as people do, and has only what they have: steering, gas and the handbrake to begin with.
 * `analogue` drives with a wheel or a stick, otherwise with keys.
 */
export function circleBot(v: () => Vehicle, middle: { x: number; z: number }, radius: number, analogue = false, side = 1, wide = 0.6) {
  const late: { at: number; c: Controls }[] = []
  let [t, next, now, begun] = [0, 0, neutral(), false]
  let last: number | undefined
  // Keys are all or nothing: people tap them, longer for more, about five times a second.
  let [owed, key, held] = [0, 0, 0]
  const tap = (wish: number) => {
    owed = Math.max(-2, Math.min(2, owed + Math.max(-1, Math.min(1, wish)) - key))
    if (held++ >= 1) {
      const press = Math.abs(owed) > 0.5 ? Math.sign(owed) : 0
      if (press !== key) held = 0
      key = press
    }
    return key
  }
  return (): Controls => {
    t += STEP
    if (t >= next) {
      next = t + 0.05
      const car = v()
      const [dx, dz] = [car.position.x - middle.x, car.position.z - middle.z]
      const off = Math.hypot(dx, dz) - radius
      const speed = Math.hypot(car.forwardSpeed, car.sideSpeed)
      const grip = car.wheels.reduce((sum, w) => sum + surfaces[w.surface].grip / 4, 0)
      const pace = Math.sqrt(grip * 9.81 * radius * 0.75)
      // Where it will be by the time the hands move. Positive: nose inside the circle.
      const travel = Math.atan2(car.velocity.x, car.velocity.z)
      const turning = last === undefined ? 0 : (wrap(travel - last) * side) / 0.05
      last = travel
      const spin = car.yawRate * side
      const angle = -car.slip * side + Math.max(-2, Math.min(2, spin - turning)) * 0.2
      // The way round, bent inwards when too far out; and how much nose that takes.
      const round = Math.atan2(-dz * -side, -dx * side)
      const drifted = wrap(round - travel) * side + Math.max(-0.5, Math.min(0.5, off * 0.15))
      const want = Math.max(0.35, Math.min(1, wide + drifted * 0.5))
      if (angle > want * 0.7) begun = true
      else if (angle < 0.12) begun = false
      const error = speed / radius + (want - angle) * 3.5 - spin
      const c = neutral()
      c.digital = !analogue
      if (!begun) {
        // Round the circle on grip until there is speed for it, then throw the tail out.
        const ready = speed > pace * 0.92 && Math.abs(off) < 4
        c.handbrake = ready || (last !== undefined && angle > 0.12 && speed > 4)
        const bend = drifted * 2.5 + 0.25
        c.steer = (c.handbrake ? 1 : analogue ? Math.max(-1, Math.min(1, bend)) : bend > 0.25 ? 1 : bend < -0.25 ? -1 : 0) * side
        c.throttle = speed < pace ? 1 : 0.3
      } else {
        c.steer = (analogue ? Math.max(-1, Math.min(1, error * 0.7)) : tap(error * 0.5)) * side
        const gas = 0.8 + (pace * 0.9 - speed) * 0.4
        // Half gas neither feeds a slide nor ends it: on or off, with a wheel as with keys.
        c.throttle = gas > 0.45 ? 1 : 0
      }
      late.push({ at: t + 0.12, c })
    }
    while (late.length && late[0].at <= t) now = late.shift()!.c
    return now
  }
}
