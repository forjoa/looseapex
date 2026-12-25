// What the suspension does over whoops, a big drop, a kerb under one side and a hole.
// Usage: [CAR=truck] node tools/ride.ts ['{"suspension.stiffness":20}']
import RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../src/config/car.ts'
import { cars } from '../src/config/cars.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { GROUP_GROUND, groups, type Ground } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'

await RAPIER.init()

/** A straight strip of dirt with any shape along and across it. Fine enough for a wheel. */
export function strip(height: (x: number, z: number) => number, length = 260): Ground {
  const [STEP, HALF] = [0.3, 6]
  return {
    surfaceAt: () => 'dirt',
    heightAt: height,
    addColliders(rapier, world) {
      const [nx, nz] = [(HALF * 2) / STEP + 1, Math.round((length + 20) / STEP)]
      const points = new Float32Array(nx * nz * 3)
      const index = new Uint32Array((nx - 1) * (nz - 1) * 6)
      let k = 0
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const [x, z] = [i * STEP - HALF, j * STEP - 20]
        points.set([x, height(x, z), z], (j * nx + i) * 3)
        if (i + 1 < nx && j + 1 < nz) {
          const a = j * nx + i
          index.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k)
          k += 6
        }
      }
      world.createCollider(rapier.ColliderDesc.trimesh(points, index).setFriction(0.5).setCollisionGroups(groups(GROUP_GROUND, 0xffff)))
    },
    start: { x: 0, y: 0, z: 0, yaw: 0 },
  }
}

export interface Ride {
  /** Most and least suspension length seen, as travel used, m. */
  travel: number
  /** Range of body height, m, and of pitch and roll, deg. */
  heave: number
  pitch: number
  roll: number
  /** Least the car was the right way up, 1 = level. */
  up: number
  /** Share of the time with all wheels off the ground. */
  air: number
  speed: number
}
const deg = (r: number) => (r * 180) / Math.PI
const spread = (a: number[]) => Math.max(...a) - Math.min(...a)

/** Drives straight over a strip and looks at it between two places. */
export function over(car: CarConfig, ground: Ground, kmh: number, from: number, to: number, keys: Partial<Controls> = { throttle: 0.5 }): Ride {
  const sim = new Simulation(RAPIER, ground, car)
  for (let i = 0; i < 40; i++) sim.step(neutral())
  sim.vehicle.body.setLinvel({ x: 0, y: 0, z: kmh / 3.6 }, true)
  const seen: Record<'y' | 'pitch' | 'roll' | 'up', number[]> = { y: [], pitch: [], roll: [], up: [] }
  const lengths: number[][] = [[], [], [], []]
  let [air, n] = [0, 0]
  for (let i = 0; i < 60 * 14; i++) {
    const v = sim.vehicle
    // Hold the speed with the throttle, as a foot would.
    sim.step({ ...neutral(), ...keys, throttle: v.forwardSpeed * 3.6 < kmh ? 1 : 0 })
    const { z } = v.position
    if (z > to) break
    if (z < from) continue
    const q = v.rotation
    n++
    if (!v.grounded) air++
    seen.y.push(v.position.y)
    seen.pitch.push(deg(Math.asin(2 * (q.w * q.x - q.y * q.z))))
    seen.roll.push(deg(Math.asin(2 * (q.x * q.y + q.w * q.z))))
    seen.up.push(1 - 2 * (q.x * q.x + q.z * q.z))
    v.wheels.forEach((w, k) => lengths[k].push(w.suspension))
  }
  return { travel: Math.max(...lengths.map(spread)), heave: spread(seen.y), pitch: spread(seen.pitch), roll: spread(seen.roll), up: Math.min(...seen.up), air: air / n, speed: sim.vehicle.forwardSpeed * 3.6 }
}

/** Washboard you could hide a dog in: half a metre from top to bottom would be a jump, this is not. */
export const whoops = (high = 0.24, long = 5) => strip((_x, z) => (z > 40 && z < 160 ? (high / 2) * (1 - Math.cos(((z - 40) / long) * Math.PI * 2)) : 0))
const lump = (at: number, long: number, high: number) => (x: number, z: number) => (x > 0.1 && Math.abs(z - at) < long / 2 ? high * Math.cos(((z - at) / long) * Math.PI) ** 2 : 0)
export const kerb = strip(lump(60, 2.4, 0.22))
export const hole = strip(lump(60, 2.4, -0.22))

export interface Drop {
  /** Lowest point below ride height and highest point after it, m. */
  dip: number
  rebound: number
  /** Times all wheels left the ground again. */
  bounces: number
  /** Seconds until it stays within 2.5 cm of ride height. */
  settled: number
  /** Lowest corner of the body over the ground, m. */
  clearance: number
}
/** Falls flat from `height` at 70 km/h. */
export function drop(car: CarConfig, height: number, roll = 0): Drop {
  const sim = new Simulation(RAPIER, strip(() => 0), car)
  const v = sim.vehicle
  const rest = v.rideHeight()
  v.body.setTranslation({ x: 0, y: rest + height, z: 0 }, true)
  v.body.setLinvel({ x: 0, y: 0, z: 70 / 3.6 }, true)
  if (roll) v.body.setRotation({ x: 0, y: 0, z: Math.sin(roll / 2), w: Math.cos(roll / 2) }, true)
  let [low, high, bounces, last, down, was, clearance] = [Infinity, -Infinity, 0, 0, -1, 0, Infinity]
  for (let i = 0; i < 60 * 5; i++) {
    sim.step(neutral())
    const { y } = v.position
    if (down < 0 && v.grounded >= 2) down = i
    if (down < 0) continue
    if (was && !v.grounded) bounces++
    was = v.grounded
    low = Math.min(low, y)
    clearance = Math.min(clearance, y + 0.08 - car.body.halfExtents[1])
    if (y > low + 0.01) high = Math.max(high, y)
    if (Math.abs(y - rest) > 0.025) last = i
  }
  return { dip: rest - low, rebound: high - rest, bounces, settled: (last - down) / 60, clearance }
}

/** Steady corner, full braking and full throttle on the same dirt: how far the body moves, deg. */
export function weight(car: CarConfig) {
  const flat = strip(() => 0, 700)
  const corner = over(car, flat, 60, 30, 60, { steer: 0.35, digital: false })
  const angle = (keys: Partial<Controls>, kmh: number) => {
    const sim = new Simulation(RAPIER, flat, car)
    for (let i = 0; i < 40; i++) sim.step(neutral())
    sim.vehicle.body.setLinvel({ x: 0, y: 0, z: kmh / 3.6 }, true)
    let most = 0
    for (let i = 0; i < 70; i++) {
      sim.step({ ...neutral(), ...keys })
      const q = sim.vehicle.rotation
      const p = deg(Math.asin(2 * (q.w * q.x - q.y * q.z)))
      if (Math.abs(p) > Math.abs(most)) most = p
    }
    return most
  }
  return { roll: corner.roll, dive: angle({ brake: 1 }, 80), squat: angle({ throttle: 1 }, 5) }
}

if (import.meta.main) {
  const patch = JSON.parse(process.argv[2] ?? '{}') as Record<string, unknown>
  const f = (n: number, d = 2) => n.toFixed(d)
  for (const car of Object.values(cars).filter((c) => !process.env.CAR || process.env.CAR.split(',').includes(c.id))) {
    const cfg = structuredClone(car) as any
    for (const [path, value] of Object.entries(patch)) {
      const keys = path.split('.')
      const last = keys.pop()!
      keys.reduce((o, k) => o[k], cfg)[last] = value
    }
    console.log(`== ${car.id}`)
    for (const kmh of [60, 90]) {
      const r = over(cfg, whoops(), kmh, 60, 158)
      console.log(`whoops ${kmh}: travel ${f(r.travel)} heave ${f(r.heave)} pitch ${f(r.pitch, 1)} air ${f(r.air * 100, 0)}% up ${f(r.up)} ends ${f(r.speed, 0)}`)
    }
    for (const [name, g] of [['kerb', kerb], ['hole', hole]] as const) {
      const r = over(cfg, g, 90, 55, 100)
      console.log(`${name} 90: travel ${f(r.travel)} roll ${f(r.roll, 1)} pitch ${f(r.pitch, 1)} heave ${f(r.heave)}`)
    }
    for (const [h, a] of [[0.8, 0], [2, 0], [1.2, 0.35]]) {
      const d = drop(cfg, h, a)
      console.log(`drop ${h}${a ? ' on one side' : ''}: dip ${f(d.dip)} rebound ${f(d.rebound, 3)} bounces ${d.bounces} settled ${f(d.settled)}s clear ${f(d.clearance)}`)
    }
    const w = weight(cfg)
    console.log(`corner roll ${f(w.roll, 1)} dive ${f(w.dive, 1)} squat ${f(w.squat, 1)}`)
  }
}
