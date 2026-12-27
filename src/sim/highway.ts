import type RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../config/car.ts'
import { game } from '../config/game.ts'
import { onHighway, rush as R, traffic as T, WALL_LEFT, WALL_RIGHT } from '../config/highway.ts'
import type { StageConfig } from '../config/stage.ts'
import { neutral, type Controls } from '../input/controls.ts'
import { atan2, cos, sin } from './dmath.ts'
import type { Ghost } from './ghost.ts'
import { GROUP_GROUND, groups, type Rapier } from './ground.ts'
import { HighwayPath, type Spot } from './highway-path.ts'
import type { RacePhase, RaceEvent } from './race.ts'
import { Simulation, STEP } from './simulation.ts'
import { BY_HAND, pack, SHIFT_DOWN, SHIFT_UP, TraceRecorder, unpack, type Trace } from './trace.ts'
import { Traffic, type Car } from './traffic.ts'
import { clamp, table } from './util.ts'

export type Pass = 'close' | 'razor' | 'threaded'
export type HighwayEvent =
  /** side: +1 when the other car was on the left. */
  | { type: 'pass'; how: Pass; points: number; side: number; car: Car; multiplier: number; stepped: boolean }
  | { type: 'scrape'; side: number }
  | { type: 'crumble'; multiplier: number }
  | { type: 'kilometre'; n: number }
  | { type: 'record' }
  | { type: 'crash'; into: Car | null }

const TICKS = Math.round(1 / STEP)
const BEAT = Math.round(game.countdownBeat * TICKS)

/**
 * The highway: no finish, one life. Deterministic like everything else in here, traffic
 * included: the first tick of a run carries a number that shuffles it, and the inputs do the
 * rest, so the server can drive any run again.
 */
export class Highway {
  readonly terrain = null
  readonly props = null
  readonly drift = null
  readonly limit = 0
  readonly penalties = 0
  readonly path: HighwayPath
  readonly traffic = new Traffic()
  readonly sim: Simulation
  phase: RacePhase = 'waiting'
  clock = 0
  best: Ghost | null = null
  rival: Ghost | null = null
  last: Trace | null = null
  onEvent: (e: RaceEvent) => void = () => {}

  points = 0
  /** Passes in a row, and seconds left to add another. */
  chain = 0
  grace = 0
  /** 0..1 of a tank. */
  boost = 0
  boosting = false
  spot: Spot = { s: 0, lateral: 0, yaw: 0, curve: 0 }
  distance = 0
  topSpeed = 0
  passes = 0
  bestMultiplier = 1
  crashed = false
  scraping = false
  /** Seconds on the hard shoulder; the way back down is as long as the way up. */
  shoulder = 0
  police = false
  /** Seconds of fines so far in this chase, points it costs per second now, and points taken so far. */
  private chase = 0
  fine = 0
  fined = 0
  /** Speed across the road, m/s to the left. */
  sideways = 0

  /** Metres into the road, and into the day, at which this one starts. */
  readonly from: number
  /** Set where everyone meets the same cars. */
  private cars: number | null
  private origin = 0
  private nonce = 0
  private car: CarConfig
  private countdown = 0
  private trace = new TraceRecorder()
  private code = 0
  private lastSide = 0
  private lastPass = -1e9
  private told = false
  private floor!: RAPIER.Collider
  private floorAt = 0

  constructor(rapier: Rapier, stage: StageConfig, car: CarConfig) {
    this.car = onHighway(car)
    this.path = new HighwayPath(stage.seed)
    this.from = stage.startAt
    this.cars = stage.cars ?? null
    this.origin = 150 + this.from
    this.sim = new Simulation(rapier, {
      start: this.pose(this.origin, -1.85),
      surfaceAt: () => 'asphalt',
      heightAt: () => 0,
      addColliders: (r, world) => {
        this.floor = world.createCollider(r.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setCollisionGroups(groups(GROUP_GROUND, 0xffff)))
      },
    }, this.car)
    this.reset()
  }

  get vehicle() {
    return this.sim.vehicle
  }
  get target() {
    return this.rival && (!this.best || (this.best.score ?? 0) < (this.rival.score ?? 0)) ? this.rival : this.best
  }
  get multiplier() {
    return Math.min(R.most, 1 + Math.floor(this.chain / R.step))
  }
  get width() {
    return this.car.body.halfExtents[0] * 2
  }
  get length() {
    return this.car.body.halfExtents[2] * 2
  }

  private pose(s: number, lateral: number) {
    return { ...this.path.at(s, lateral), y: 0 }
  }

  private reset() {
    this.phase = 'waiting'
    this.clock = this.points = this.chain = this.grace = this.distance = this.topSpeed = this.passes = 0
    this.shoulder = this.chase = this.fine = this.fined = 0
    this.police = false
    this.boost = 0.5
    this.bestMultiplier = 1
    this.boosting = this.crashed = this.scraping = this.told = false
    this.lastPass = -1e9
    this.code = 0
    this.trace.reset()
    const start = this.pose(this.origin, -1.85)
    this.floorAt = this.from
    this.floor.setTranslation(this.from ? { x: start.x, y: -1, z: start.z } : { x: 0, y: -1, z: 0 })
    this.sim.place(start)
    this.traffic.reset(this.nonce + 1, this.origin + 60, this.cars === null ? 0 : this.from - T.rush, this.cars !== null)
    this.locate(this.origin)
    const { yaw } = this.spot
    this.vehicle.body.setLinvel({ x: sin(yaw) * R.start, y: 0, z: cos(yaw) * R.start }, true)
  }

  /** nonce: 14 bits that decide what the traffic is like. The replay takes it from the run. */
  restart(nonce = Math.floor(Math.random() * 0x4000)) {
    // Only codes that survive the trip through the trace.
    this.nonce = pack(unpack((this.cars ?? nonce) & 0x3fff))
    this.reset()
    this.phase = 'countdown'
    this.countdown = BEAT * game.countdownBeats
    this.onEvent({ type: 'reset' })
    this.onEvent({ type: 'beat', left: game.countdownBeats })
  }

  /** There is no going back on a motorway. */
  respawn() {}

  /** From now until the end the driver changes gear. The first tick belongs to the traffic. */
  byHands() {
    if (this.phase !== 'racing' || !this.clock || this.vehicle.manual) return
    this.trace.event(BY_HAND)
    this.vehicle.byHands()
  }
  shift(by: 1 | -1) {
    if (this.phase !== 'racing' || !this.vehicle.shift(by)) return
    this.trace.event(by > 0 ? SHIFT_UP : SHIFT_DOWN)
  }

  /** The run up to now, or all of it once it is over. null before there is one. */
  soFar(): Trace | null {
    return this.trace.empty ? null : this.trace.finish(game.physics, this.car.id, this.clock)
  }

  private locate(near = this.spot.s) {
    const p = this.vehicle.body.translation()
    this.spot = this.path.locate(p.x, p.z, near)
    const { velocity } = this.vehicle
    this.sideways = velocity.x * cos(this.spot.yaw) - velocity.z * sin(this.spot.yaw)
    this.path.grow(this.spot.s + 1200)
    // The ground follows in big steps: numbers stay small where they matter.
    if (Math.abs(this.spot.s - this.floorAt) > 1200) {
      this.floorAt = this.spot.s
      this.floor.setTranslation({ x: p.x, y: -1, z: p.z })
    }
  }

  step(controls: Controls) {
    if (this.phase === 'waiting') {
      // Cruising along behind the menu, at the pace of the lane.
      this.pilot(this.vehicle.forwardSpeed < R.start - 1 ? 1 : 0.2)
      return this.advance()
    }
    if (this.phase === 'finished') return this.aftermath()
    if (this.phase === 'countdown') {
      this.pilot(this.vehicle.forwardSpeed < R.start ? 1 : 0.3)
      this.advance()
      this.countdown--
      if (this.countdown === 0) {
        this.phase = 'racing'
        this.origin0 = this.spot.s
        this.onEvent({ type: 'go' })
      } else if (this.countdown % BEAT === 0) this.onEvent({ type: 'beat', left: this.countdown / BEAT })
      return
    }

    const code = this.clock === 0 ? this.nonce : pack(controls)
    this.trace.push(code)
    if (code !== this.code) this.traffic.stir(code, this.clock)
    this.code = code
    this.drive(this.clock === 0 ? neutral() : unpack(code))
    this.clock++
    this.advance()
    this.score()
    this.walls()
    this.contacts()
  }
  /** Where the clock started: distance counts from here. */
  private origin0 = 0

  /** The wheels point where the hands point them. Bends, lanes and the way back are the driver's job. */
  private drive(c: Controls) {
    const v = this.vehicle
    this.boosting = c.handbrake && this.boost > 0 && v.grounded > 0
    if (this.boosting) {
      this.boost = Math.max(0, this.boost - STEP / R.tank)
      const push = R.push * clamp((R.boostTop - v.velocity.length()) / 16, 0, 1) * STEP * this.car.body.mass
      const { x, z } = v.forward
      v.body.applyImpulse({ x: x * push, y: 0, z: z * push }, true)
    }
    this.sim.step({ ...c, throttle: this.boosting ? 1 : c.throttle, brake: this.boosting ? 0 : c.brake, handbrake: false })
  }

  /** Nobody is driving yet: behind the menu and until the lights go out it keeps its lane by itself. */
  private pilot(throttle: number) {
    const v = this.vehicle
    const speed = Math.max(v.velocity.length(), 4)
    const { x, y, z, w } = v.body.rotation()
    let off = atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)) - this.spot.yaw
    if (off > Math.PI) off -= Math.PI * 2
    if (off < -Math.PI) off += Math.PI * 2
    const rate = speed * this.spot.curve - off * 4 - (this.spot.lateral + 1.85) * 0.06
    const base = this.car.wheels.frontZ - this.car.wheels.rearZ
    const steer = clamp(atan2(base * rate, speed) / table(this.car.steering.lock, speed), -1, 1)
    this.sim.step({ ...neutral(), steer, throttle, digital: false })
  }

  private advance() {
    this.locate()
    const speed = this.vehicle.forwardSpeed
    this.traffic.step({ s: this.spot.s, lateral: this.spot.lateral, speed, length: this.length, width: this.width })
  }

  private score() {
    const speed = this.vehicle.forwardSpeed
    const before = Math.floor(this.distance / 1000)
    this.distance = Math.max(this.distance, this.spot.s - this.origin0)
    this.topSpeed = Math.max(this.topSpeed, speed)
    this.patrol(speed)
    if (speed > R.paying && !this.fine) this.points += speed * STEP * this.multiplier * (this.boosting ? 1 : 0.5)
    const km = Math.floor(this.distance / 1000)
    if (km > before) this.onEvent({ type: 'kilometre', n: km })

    if (this.chain > 0) {
      this.grace -= STEP
      if (this.grace <= 0) {
        const was = this.multiplier
        this.chain = Math.max(0, (was - 2) * R.step)
        this.grace = R.crumble
        if (was > 1) this.onEvent({ type: 'crumble', multiplier: this.multiplier })
      }
    }
    if (!this.told && this.best?.score && this.points > this.best.score) {
      this.told = true
      this.onEvent({ type: 'record' })
    }
  }

  /** The hard shoulder is a lane without traffic: a minute of it is luck, more is cheating. */
  private patrol(speed: number) {
    const { after, leave, least, most } = R.police
    const on = Math.abs(this.spot.lateral) > R.shoulder
    this.shoulder = clamp(this.shoulder + (on ? STEP : -STEP), 0, after)
    if (this.shoulder >= after) this.police = true
    else if (this.shoulder < after - leave) this.police = false
    if (!this.police) this.chase = this.fined = 0
    this.fine = this.police && on ? Math.max(least, speed * 3.6) * Math.min(most, 1 + Math.floor(this.chase)) : 0
    if (!this.fine) return
    this.chase += STEP
    const taken = Math.min(this.points, this.fine * STEP)
    this.points -= taken
    this.fined += taken
  }

  /** Barriers forgive a brush: it costs speed and the chain, not the run. */
  private walls() {
    const { spot, vehicle: v } = this
    const half = this.width / 2 + 0.05
    const over = spot.lateral + half > WALL_LEFT ? 1 : spot.lateral - half < WALL_RIGHT ? -1 : 0
    const was = this.scraping
    this.scraping = over !== 0
    if (!over) return
    const { x: vx, z: vz } = v.velocity
    const [left, along] = [vx * cos(spot.yaw) - vz * sin(spot.yaw), vx * sin(spot.yaw) + vz * cos(spot.yaw)]
    const into = left * over
    if (into > R.wall && !this.crashed) return this.crash(null)
    if (!was && !this.crashed) {
      this.chain = this.grace = 0
      this.onEvent({ type: 'scrape', side: over })
    }
    const wall = over > 0 ? WALL_LEFT - half : WALL_RIGHT + half
    const p = v.body.translation()
    const off = wall - spot.lateral
    v.body.setTranslation({ x: p.x + cos(spot.yaw) * off, y: p.y, z: p.z - sin(spot.yaw) * off }, true)
    const back = into > 0 ? -over * Math.min(2.5, 0.8 + into * 0.25) : left
    const on = along * (1 - 0.45 * STEP) - 5 * STEP
    v.body.setLinvel({ x: sin(spot.yaw) * on + cos(spot.yaw) * back, y: v.velocity.y, z: cos(spot.yaw) * on - sin(spot.yaw) * back }, true)
    // Steel turns the nose along the barrier. It only takes away what points into it.
    const { x, y, z, w } = v.body.rotation()
    const heading = atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y))
    const nose = atan2(sin(heading - spot.yaw), cos(heading - spot.yaw)) * over
    if (nose > 0 && !this.crashed) v.body.setAngvel({ x: 0, y: -over * Math.min(1.2, 0.15 + nose * 5), z: 0 }, true)
    this.locate()
  }

  private contacts() {
    const { spot, vehicle: v } = this
    const { x, y, z, w } = v.body.rotation()
    const heading = atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)) - spot.yaw
    // The room a car takes up across the road when it is at an angle to it.
    const across = Math.abs(cos(heading)) * this.width + Math.abs(sin(heading)) * this.length * 0.7
    const speed = v.forwardSpeed
    for (const c of this.traffic.cars) {
      const reach = (c.length + this.length) / 2
      const away = c.s - spot.s
      const gap = Math.abs(c.lateral - spot.lateral) - (c.width + across) / 2
      if (Math.abs(away) < reach - 0.12) {
        if (gap < -0.1) {
          const hard = Math.abs(speed - c.speed)
          if (hard > R.nudge || Math.abs(away) < reach - 1) return this.crash(c)
          // A gentle touch from behind: no harm done, but no glory either.
          this.chain = this.grace = 0
          const want = away > 0 ? c.speed - 1.5 : c.speed + 1.5
          v.body.setLinvel({ x: sin(spot.yaw) * want, y: v.velocity.y, z: cos(spot.yaw) * want }, true)
          this.onEvent({ type: 'scrape', side: 0 })
        } else if (gap < c.gap) {
          c.gap = gap
          c.side = c.lateral > spot.lateral ? 1 : -1
        }
      } else if (away < 0 && !c.passed) {
        c.passed = true
        if (c.gap < R.needle && speed - c.speed > 4) this.pass(c)
      }
    }
  }

  private pass(c: Car) {
    if (this.fine) return
    const threaded = c.side === -this.lastSide && this.clock - this.lastPass < R.thread * TICKS
    this.lastSide = c.side
    this.lastPass = this.clock
    if (!threaded && c.gap >= R.close) return
    const how: Pass = threaded ? 'threaded' : c.gap < R.razor ? 'razor' : 'close'
    const was = this.multiplier
    this.chain += how === 'close' ? 1 : 2
    this.grace = R.hold
    this.passes++
    this.boost = Math.min(1, this.boost + R.fill[how])
    this.bestMultiplier = Math.max(this.bestMultiplier, this.multiplier)
    const points = Math.round((R.points[how] * this.multiplier * clamp(this.vehicle.forwardSpeed / 45, 0.5, 2)) / 10) * 10
    this.points += points
    this.onEvent({ type: 'pass', how, points, side: c.side, car: c, multiplier: this.multiplier, stepped: this.multiplier > was })
  }

  private crash(into: Car | null) {
    const { spot, vehicle: v } = this
    this.crashed = true
    this.boosting = false
    const speed = v.forwardSpeed
    const side = into ? (into.lateral > spot.lateral ? -1 : 1) : spot.lateral > 0 ? -1 : 1
    const hard = clamp(Math.abs(speed - (into?.speed ?? speed * 0.4)) / 45, 0.25, 1)
    const on = into ? into.speed * 0.55 + speed * 0.32 : speed * 0.6
    const out = side * (2 + hard * 4)
    const m = v.body
    m.setLinvel({ x: sin(spot.yaw) * on + cos(spot.yaw) * out, y: 2.5 + hard * 5, z: cos(spot.yaw) * on - sin(spot.yaw) * out }, true)
    m.setAngvel({ x: cos(spot.yaw) * hard * 5, y: side * hard * 4, z: -sin(spot.yaw) * hard * 5 - side * hard * 3 }, true)
    if (into) {
      into.speed = Math.min(into.speed + hard * 14, speed)
      into.spin = -side * (1 + hard * 3)
    }
    this.onEvent({ type: 'crash', into })

    this.phase = 'finished'
    const score = Math.floor(this.points)
    const against = (g: Ghost | null) => (g ? score - (g.score ?? 0) : null)
    const [delta, rival] = [against(this.best), against(this.rival)]
    this.last = this.clock <= R.longest ? this.trace.finish(game.physics, this.car.id, this.clock) : null
    const best = !this.best || score > (this.best.score ?? 0)
    // No ghost to look at: with other traffic around it, it would drive through people.
    if (best) this.best = { ticks: this.clock, splits: [Math.floor(this.distance)], frames: new Float32Array(8), score, ...(this.last && { trace: this.last }) }
    this.onEvent({ type: 'finish', ticks: this.clock, score, best, delta, rival, penalties: 0 })
  }

  /** The wreck comes to rest between the barriers while everyone else tries to stop. */
  private aftermath() {
    this.sim.step({ ...neutral(), handbrake: this.vehicle.grounded > 2 })
    this.locate()
    this.walls()
    const v = this.vehicle
    this.traffic.step({ s: this.spot.s, lateral: this.spot.lateral, speed: Math.max(0, v.velocity.x * sin(this.spot.yaw) + v.velocity.z * cos(this.spot.yaw)), length: this.length, width: this.width })
  }
}
