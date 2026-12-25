import { kinds, LANES, laneAt, traffic as T, type Kind } from '../config/highway.ts'
import { STEP } from './simulation.ts'
import { approach, clamp, lerp, rng } from './util.ts'

export interface Car {
  id: number
  kind: Kind
  width: number
  length: number
  s: number
  lateral: number
  speed: number
  cruise: number
  lane: number
  /** Lane it is indicating for or moving to; the same as `lane` when it is content. */
  to: number
  /** Seconds of indicator left before it moves. */
  warning: number
  /** Changing lane without a signal. */
  careless?: boolean
  braking: boolean
  /** Picks a colour. */
  tone: number
  /** Smallest gap so far while side by side with the player, and on which side of the player it was. */
  gap: number
  side: number
  passed: boolean
  /** Spin after being hit, rad/s. */
  spin: number
  yaw: number
}

/** Everyone else on the road. Lives in road coordinates: metres along and metres to the left. */
export class Traffic {
  cars: Car[] = []
  /** Who turns up, one source per lane, and what they do when they are here. */
  private arrivals: (() => number)[] | null = null
  private random = rng(1)
  /** Where the road starts to fill up. */
  private zero = 0
  private seed = 1
  private ids = 0
  private gaps: number[] = []
  /** Seconds until someone does not look. */
  private calm = 0

  /** fixed: the same cars in the same order whatever the player does, for a day that everyone shares. */
  reset(seed: number, from: number, zero = 0, fixed = false) {
    this.seed = seed >>> 0
    this.random = rng(this.seed)
    this.zero = zero
    this.arrivals = fixed ? Array.from({ length: LANES }, (_, lane) => rng(Math.imul(this.seed + lane, 0x9e3779b1) >>> 0)) : null
    this.ids = 0
    this.cars = []
    this.gaps = Array.from({ length: LANES }, () => 90 + this.random() * 90)
    this.calm = this.patience()
    this.fill(from, from, Infinity)
  }

  /** Every change of the player's mind changes what the others do next: no two runs are alike. */
  stir(code: number, clock: number) {
    this.seed = Math.imul(this.seed ^ code ^ Math.imul(clock, 0x9e3779b1), 0x85ebca6b) >>> 0
    this.random = rng(this.seed)
  }

  private patience() {
    return lerp(T.careless.every[0], T.careless.every[1], this.random())
  }
  private hardness(s: number) {
    return clamp((s - this.zero) / T.worst, 0, 1)
  }
  private dice(lane: number) {
    return this.arrivals?.[lane] ?? this.random
  }

  private fill(s: number, start: number, speed: number) {
    const hard = this.hardness(s)
    for (let lane = 0; lane < LANES; lane++) {
      // A lane that is faster than the player fills up from behind, any other from the horizon.
      if (T.speeds[lane] * 0.94 > speed + 2) {
        this.arrive(lane, s, hard)
        continue
      }
      for (let guard = 0; guard < 30; guard++) {
        let last = start
        for (const c of this.cars) if ((c.lane === lane || c.to === lane) && c.s + c.length / 2 > last) last = c.s + c.length / 2
        const at = last + this.gaps[lane]
        if (at > s + T.ahead) break
        // Newcomers appear at the far end, never in the middle of the view.
        this.spawn(lane, this.cars.length < 8 || start === s ? at : Math.max(at, s + T.ahead - 30))
        this.gaps[lane] = lerp(T.spacing[0], T.spacing[1], hard) * (0.35 + this.dice(lane)() * 1.3)
      }
    }
  }

  /** The next one in a lane that overtakes the player. */
  private arrive(lane: number, s: number, hard: number) {
    let last = Infinity
    for (const c of this.cars) if (c.lane === lane || c.to === lane) last = Math.min(last, c.s - c.length / 2)
    if (last - this.gaps[lane] < s - T.back) return
    const c = this.spawn(lane, s - T.back, -1)
    // Being overtaken is not a pass.
    c.passed = true
    this.gaps[lane] = lerp(T.spacing[0], T.spacing[1], hard) * (0.35 + this.dice(lane)() * 1.3)
  }

  private spawn(lane: number, s: number, way = 1) {
    const r = this.dice(lane)
    let roll = r() * 100
    let kind: Kind = 'sedan'
    for (const [k, { share }] of Object.entries(kinds)) {
      kind = k as Kind
      if ((roll -= share) < 0) break
    }
    // Long ones keep right, and nobody buys a sports car for the slow lane.
    if (lane < 2 && (kind === 'lorry' || kind === 'bus')) kind = 'suv'
    if (lane === 3 && kind === 'sports') kind = 'hatch'
    const { width, length } = kinds[kind]
    // Never a wall: with three lanes taken at one spot, the fourth car stands back.
    let at = s + (way * length) / 2
    for (let i = 0; i < 4 && new Set(this.cars.filter((c) => Math.abs(c.s - at) < 16).map((c) => c.lane)).size >= LANES - 1; i++) at += 18 * way
    const cruise = T.speeds[lane] * (0.94 + r() * 0.12) * (kind === 'lorry' ? 0.95 : kind === 'sports' ? 1.08 : 1)
    const car: Car = {
      id: ++this.ids, kind, width, length, s: at, lateral: laneAt(lane) + (r() - 0.5) * 0.5, speed: cruise, cruise, lane, to: lane, warning: 0,
      braking: false, tone: r(), gap: 9, side: 0, passed: false, spin: 0, yaw: 0,
    }
    this.cars.push(car)
    return car
  }

  /** player: where they are, how fast, how long. */
  step(player: { s: number; lateral: number; speed: number; length: number; width: number }) {
    const { cars } = this
    const hard = this.hardness(player.s)
    const restless = lerp(T.restless[0], T.restless[1], hard) * STEP
    for (const c of cars) {
      if (c.spin !== 0) {
        c.speed = Math.max(0, c.speed - 9 * STEP)
        c.yaw += c.spin * STEP
        c.spin *= 0.985
        c.s += c.speed * STEP
        c.braking = true
        continue
      }
      // Whoever is in front, in this lane or the one it is moving to.
      let room = 1e9
      let ahead = 0
      let stuck = false
      for (const o of cars) {
        if (o === c || o.s <= c.s || Math.abs(o.lateral - c.lateral) > (o.width + c.width) / 2 + 0.3) continue
        const gap = o.s - c.s - (o.length + c.length) / 2
        if (gap < room) [room, ahead] = [gap, o.speed]
      }
      if (player.s > c.s && Math.abs(player.lateral - c.lateral) < (player.width + c.width) / 2) {
        const gap = player.s - c.s - (player.length + c.length) / 2
        if (gap < room) [room, ahead, stuck] = [gap, player.speed, true]
      }
      // Someone crawling in the fast lane: whoever comes up behind sees it in time, and stands on the brakes.
      const brakes = stuck ? clamp((c.speed - ahead) ** 2 / (2 * Math.max(room - 8, 1)), 8, 14) : 8
      let wanted = room < (stuck ? 130 : 90) ? Math.min(c.cruise, Math.max(0, ahead + (room - 11) * 0.45)) : c.cruise
      // The last to arrive hangs back: four abreast would be a wall.
      if (this.abreast(c, -3, 24) >= LANES - 1) wanted = Math.min(wanted, c.speed - 5)
      const before = c.speed
      c.speed = approach(c.speed, wanted, (wanted < c.speed ? brakes : 2.2) * STEP)
      c.braking = c.speed < before - 0.02
      c.s += c.speed * STEP

      if (c.to !== c.lane) {
        if (c.warning > 0) {
          c.warning -= STEP
          if (c.warning <= 0 && !this.free(c, c.to, player)) c.to = c.lane
        } else {
          const goal = laneAt(c.to)
          c.lateral = approach(c.lateral, goal, T.sidle * STEP)
          c.yaw = clamp((goal - c.lateral) * 0.06, -0.055, 0.055)
          if (c.lateral === goal) {
            c.lane = c.to
            c.yaw = 0
            c.careless = false
          }
        }
        continue
      }
      const near = c.s - player.s
      // Held up by the player, it looks for a way round at once.
      const round = stuck && c.speed > player.speed - 1 && c.speed > 3 && near > -130
      if (!round && (near < 60 || near > 420)) continue
      if (this.random() > (round ? 1.5 * STEP : restless * (room < 45 ? 5 : 1))) continue
      const to = c.lane + (this.random() < 0.5 ? 1 : -1)
      if (to < 0 || to >= LANES || (to < 2 && (c.kind === 'lorry' || c.kind === 'bus')) || !this.free(c, to, player)) continue
      c.to = to
      c.warning = T.warning
    }
    this.calm -= STEP
    if (this.calm <= 0 && this.cutIn(player)) this.calm = this.patience()
    // Gone: left behind by the player, or away over the horizon.
    this.cars = cars.filter((c) => (c.speed > player.speed ? c.s > player.s - T.back - 90 && c.s < player.s + T.ahead + 60 : c.s > player.s - T.behind - c.length))
    // Someone who overtook and is met again further on is a new one to pass.
    for (const c of this.cars) if (c.passed && c.s > player.s + 120) [c.passed, c.gap] = [false, 9]
    this.fill(player.s, player.s, player.speed)
  }

  /**
   * Someone in the next lane moves over in front of the player without a signal. Far enough
   * to brake or go round, and only where there is a lane left to go round in.
   */
  private cutIn(player: { s: number; lateral: number; speed: number }) {
    for (const c of this.cars) {
      if (c.to !== c.lane || c.spin || c.kind === 'lorry' || c.kind === 'bus') continue
      const time = (c.s - player.s) / Math.max(1, player.speed - c.speed)
      if (time < T.careless.away[0] || time > T.careless.away[1] || c.s - player.s < 22) continue
      for (const to of [c.lane - 1, c.lane + 1]) {
        if (to < 0 || to >= LANES || Math.abs(player.lateral - laneAt(to)) > 1.3 || !this.free(c, to, null)) continue
        c.to = to
        c.careless = true
        return true
      }
    }
    return false
  }

  /** How many other lanes have someone (or someone on the way) between these distances ahead of a car. */
  private abreast(c: Car, from: number, to: number) {
    let lanes = 0
    for (const o of this.cars) {
      const away = o.s - c.s
      if (o === c || away < from || away > to || (away <= 0 && o.id < c.id)) continue
      if (o.lane !== c.lane) lanes |= 1 << o.lane
      if (o.to !== c.lane) lanes |= 1 << o.to
    }
    let n = 0
    for (; lanes; lanes &= lanes - 1) n++
    return n
  }

  /** Nobody there, and no player about to arrive, if anyone looks. */
  private free(c: Car, lane: number, player: { s: number; lateral: number; speed: number } | null) {
    const middle = laneAt(lane)
    for (const o of this.cars) if (o !== c && (o.lane === lane || o.to === lane) && Math.abs(o.s - c.s) < (o.length + c.length) / 2 + 9) return false
    let taken = (1 << c.lane) | (1 << lane)
    for (const o of this.cars) if (o !== c && Math.abs(o.s - c.s) < 26) taken |= (1 << o.lane) | (1 << o.to)
    if (taken === (1 << LANES) - 1) return false
    if (!player) return true
    const away = c.s - player.s
    return Math.abs(player.lateral - middle) > 3 || away < -20 || away > Math.max(14, (player.speed - c.speed) * 1.25)
  }
}
