// Headless handling lab on the flat pad. Usage: node tools/lab.ts
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'

const car = cars[process.env.CAR ?? 'crossover']

await RAPIER.init()
const X = { asphalt: 0, dirt: 1000, snow: -1000 } as const
const deg = (r: number) => (r * 180) / Math.PI
export const kmh = (v: number) => v * 3.6

function run(surface: keyof typeof X, seconds: number, drive: (t: number, s: Simulation) => Partial<Controls>, sample?: (t: number, s: Simulation) => void) {
  const sim = new Simulation(RAPIER, flatGround, car)
  sim.place({ ...flatGround.start, x: X[surface] })
  for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60
    sim.step({ ...neutral(), ...drive(t, sim) })
    sample?.(t, sim)
  }
  return sim
}
const slipAngle = (s: Simulation) => {
  const v = s.vehicle
  return Math.hypot(v.forwardSpeed, v.sideSpeed) < 2 ? 0 : deg(Math.atan2(v.sideSpeed, v.forwardSpeed))
}
const roll = (s: Simulation) => {
  const q = s.vehicle.rotation
  return deg(Math.asin(2 * (q.x * q.y + q.w * q.z)))
}
const pitch = (s: Simulation) => {
  const q = s.vehicle.rotation
  return deg(Math.asin(2 * (q.w * q.x - q.y * q.z)))
}

for (const surface of Object.keys(X) as (keyof typeof X)[]) {
  console.log(`\n== ${surface}`)
  // Launch
  let t100 = 0
  let squat = 0
  const top = run(surface, 25, () => ({ throttle: 1 }), (t, s) => {
    if (!t100 && s.vehicle.forwardSpeed > 27.78) t100 = t
    if (t < 3) squat = Math.min(squat, pitch(s))
  })
  console.log(`0-100 ${t100.toFixed(1)}s  25s speed ${kmh(top.vehicle.forwardSpeed).toFixed(0)}  squat ${squat.toFixed(1)}deg  drift-x ${(top.vehicle.position.x - X[surface]).toFixed(2)}`)

  // Braking from 100
  let z0 = -1
  let z1 = 0
  let dive = 0
  let braking = false
  run(surface, 30, (_t, s) => {
    const v = s.vehicle.forwardSpeed
    if (!braking && v > 27.78) { braking = true; z0 = s.vehicle.position.z }
    if (braking && !z1 && v < 0.5) z1 = s.vehicle.position.z
    if (braking) dive = Math.max(dive, pitch(s))
    return z1 ? {} : braking ? { brake: 1 } : { throttle: 1 }
  })
  console.log(`100-0 in ${(z1 - z0).toFixed(0)} m  dive ${dive.toFixed(1)}deg`)

  // Full-lock corner at several speeds, throttle held
  for (const kph of [40, 70, 110]) {
    let on = -1
    let maxSlip = 0
    let maxRoll = 0
    let yaw = 0
    let n = 0
    let spin = false
    const s = run(surface, 24, (t, s) => {
      if (on < 0 && kmh(s.vehicle.forwardSpeed) > kph) on = t
      return { throttle: on < 0 ? 1 : 0.5, steer: on >= 0 ? 1 : 0 }
    }, (t, s) => {
      if (on < 0 || t > on + 5) return
      const b = Math.abs(slipAngle(s))
      maxSlip = Math.max(maxSlip, b)
      maxRoll = Math.max(maxRoll, Math.abs(roll(s)))
      if (b > 90) spin = true
      if (t > on + 1 && t < on + 3) { yaw += s.vehicle.yawRate; n++ }
    })
    const v = kph / 3.6
    console.log(`full lock @${kph}: yaw ${(yaw / n).toFixed(2)} rad/s (R~${(v / (yaw / n)).toFixed(0)} m) maxSlip ${maxSlip.toFixed(0)} roll ${maxRoll.toFixed(1)} ${spin ? 'SPIN' : 'ok'} end ${kmh(s.vehicle.forwardSpeed).toFixed(0)}`)
  }

  // Handbrake flick: turn in at 65, pull 0.6 s, hold steer + throttle, then countersteer/release
  let on = -1
  let peak = 0
  const trace: string[] = []
  let spin = false
  let rescued = -1
  run(surface, 18, (t, s) => {
    if (on < 0 && kmh(s.vehicle.forwardSpeed) > 65) on = t
    if (on < 0) return { throttle: 1 }
    const d = t - on
    if (d < 0.25) return { steer: 1, throttle: 1 }
    if (d < 0.8) return { steer: 1, handbrake: true, throttle: 1 }
    if (d < 2.5) return { steer: 1, throttle: 1 }
    return { throttle: 0.6 }
  }, (t, s) => {
    if (on < 0) return
    const d = t - on
    const b = slipAngle(s)
    if (d < 5) { peak = Math.max(peak, Math.abs(b)); if (Math.abs(b) > 90) spin = true }
    if (d > 2.5 && rescued < 0 && Math.abs(b) < 5) rescued = d - 2.5
    if (Math.round(d * 60) % 24 === 0 && d < 4.5) trace.push(`${b.toFixed(0)}/${kmh(Math.hypot(s.vehicle.forwardSpeed, s.vehicle.sideSpeed)).toFixed(0)}`)
  })
  // Hold a drift: how long does speed last with the wheel and throttle pinned?
  on = -1
  const hold = run(surface, 16, (t, s) => {
    if (on < 0 && kmh(s.vehicle.forwardSpeed) > 65) on = t
    if (on < 0) return { throttle: 1 }
    return { steer: 1, throttle: 1, handbrake: t - on > 0.2 && t - on < 0.7 }
  })
  console.log(`held drift: slip ${slipAngle(hold).toFixed(0)}deg at ${kmh(Math.hypot(hold.vehicle.forwardSpeed, hold.vehicle.sideSpeed)).toFixed(0)} km/h, yaw ${hold.vehicle.yawRate.toFixed(2)}`)
  console.log(`handbrake: peak ${peak.toFixed(0)}deg rescue ${rescued.toFixed(2)}s ${spin ? 'SPIN' : 'ok'}  [slip/kmh] ${trace.join(' ')}`)
}

// Clumsy player: random keys held for random times, throttle mostly down. Counts real spins.
{
  const { rng } = await import('../src/sim/util.ts')
  for (const surface of Object.keys(X) as (keyof typeof X)[]) {
    let spins = 0
    let drifts = 0
    let worst = 0
    let was = false
    let out = false
    for (let seed = 1; seed <= 4; seed++) {
      const r = rng(seed)
      let next = 0
      let c: Partial<Controls> = {}
      run(surface, 60, (t) => {
        if (t >= next) {
          next = t + 0.15 + r() * 0.9
          const k = r()
          c = { throttle: r() < 0.8 ? 1 : 0, brake: r() < 0.12 ? 1 : 0, steer: k < 0.35 ? 1 : k < 0.7 ? -1 : 0, handbrake: r() < 0.12 }
        }
        return c
      }, (_t, s) => {
        const b = Math.abs(slipAngle(s))
        worst = Math.max(worst, b)
        if (b > 100 && !out) { spins++; out = true }
        if (b < 30) out = false
        if (s.vehicle.arcade.drifting && !was) drifts++
        was = s.vehicle.arcade.drifting
      })
    }
    console.log(`clumsy ${surface}: 4 min, ${drifts} drifts, ${spins} spins, worst slip ${worst.toFixed(0)}deg`)
  }
}

// Rest pose and settle
const rest = run('asphalt', 3, () => ({}))
console.log(`\nrest height ${rest.vehicle.position.y.toFixed(3)} expected ${rest.vehicle.rideHeight().toFixed(3)} susp ${rest.vehicle.wheels.map((w) => w.suspension.toFixed(3)).join(' ')}`)
