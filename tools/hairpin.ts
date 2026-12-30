// A hairpin on flat ground, gripping and drifting, each with its best braking point and speed.
// docs/drift-physics.md asks for the drift to be within 2% of the grip line on loose ground.
import RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../src/config/car.ts'
import type { SurfaceId } from '../src/config/surfaces.ts'
import { neutral } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'

/** Middle of the road and half its width, metres; the straight before and after; km/h on arrival. */
const R = 13
const HALF = 5.5
const STRAIGHT = 70
const ARRIVES = 85
const ARC = Math.PI * R

/** Point on a line `inside` metres nearer the apex than the middle of the road, `s` metres along. */
function line(s: number, inside: number) {
  if (s < STRAIGHT) return { x: 0, z: s }
  const a = (s - STRAIGHT) / R
  if (a < Math.PI) return { x: R - (R - inside * Math.sin(a)) * Math.cos(a), z: STRAIGHT + (R - inside * Math.sin(a)) * Math.sin(a) }
  return { x: 2 * R, z: STRAIGHT - (s - STRAIGHT - ARC) }
}

export interface Pass { seconds: number; widest: number }
interface Plan { drift: boolean; brakeAt: number; entry: number; from: number; ease?: number }

export function hairpin(car: CarConfig, surface: SurfaceId, { drift, brakeAt, entry, from: turnAt, ease = 1 }: Plan): Pass {
  const sim = new Simulation(RAPIER, { ...flatGround, surfaceAt: () => surface }, car)
  sim.place({ ...flatGround.start, x: 0, z: 0 })
  const v = sim.vehicle
  for (let i = 0; i < 20; i++) sim.step(neutral())
  v.body.setLinvel({ x: 0, y: 0, z: ARRIVES / 3.6 }, true)
  const from = v.position.z
  let [widest, thrown] = [0, false]
  let done: Pass = { seconds: Infinity, widest }
  for (let i = 0; i < 60 * 22; i++) {
    const [x, z] = [v.position.x, v.position.z - from]
    const angle = Math.atan2(z - STRAIGHT, R - x)
    const s = z > STRAIGHT ? STRAIGHT + angle * R : x < R ? z : STRAIGHT + ARC + STRAIGHT - z
    const off = z > STRAIGHT ? Math.hypot(x - R, z - STRAIGHT) - R : x < R ? -x : x - 2 * R
    if (Math.abs(off) > HALF) break
    if (s > 2 * STRAIGHT + ARC - 2) {
      done = { seconds: i / 60, widest }
      break
    }
    const speed = v.velocity.length()
    widest = Math.max(widest, Math.abs(v.slip) * 57.3)
    const to = line(s + 4 + speed * 0.4, drift ? 1 : 3)
    const heading = Math.atan2(v.forward.x, v.forward.z)
    const err = wrap(Math.atan2(to.x - x, to.z - z) - heading - 0.35 * wrap(Math.atan2(v.velocity.x, v.velocity.z) - heading) - v.yawRate * 0.12)
    const before = s < STRAIGHT + turnAt
    const braking = before && s > STRAIGHT + turnAt - brakeAt && speed > entry
    const c = { ...neutral(), digital: false, steer: Math.max(-1, Math.min(1, err * 3)), brake: braking ? 1 : 0, throttle: braking ? 0 : 1 }
    // Gripping, the gas waits until the car is on its way out.
    if (!drift && !before && s < STRAIGHT + ARC * 0.8 && speed > entry) c.throttle = 0.15
    if (drift && !before && !thrown) {
      // Throw it in with the lever; from there on it is gas and steering.
      Object.assign(c, { steer: 1, throttle: 1, handbrake: true })
      thrown = Math.abs(v.slip) > 0.4
    }
    // In a slide the foot does half the steering: off it when the road runs out, back on once it has come round.
    if (drift && thrown && s < STRAIGHT + ARC * 0.85 && off > 1) c.throttle = ease
    sim.step(c)
  }
  return done
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export function best(car: CarConfig, surface: SurfaceId, drift: boolean): Pass {
  let top: Pass = { seconds: Infinity, widest: 0 }
  for (const from of drift ? [-8, -5, -2, 1] : [0, 4]) for (const brakeAt of [14, 20, 27, 35, 45]) for (const entry of [7.5, 8.5, 9.5, 10.5, 11.5, 13]) {
    for (const ease of drift ? [1, 0.4] : [1]) {
      const pass = hairpin(car, surface, { drift, brakeAt, entry, from, ease })
      if (pass.seconds < top.seconds) top = pass
    }
  }
  return top
}
