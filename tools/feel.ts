// How a car turns and how it slides, in numbers a player would notice. Usage: node tools/feel.ts [car,car] [json]
// Run it on two versions of the game to compare them: docs/driving-feel.md has the table.
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'

await RAPIER.init()
const X = { asphalt: 0, dirt: 1000, snow: -1000 } as const
type Ground = keyof typeof X
const kmh = (s: Simulation) => Math.hypot(s.vehicle.forwardSpeed, s.vehicle.sideSpeed) * 3.6
const slip = (s: Simulation) => (s.vehicle.slip * 180) / Math.PI
const heading = (s: Simulation) => {
  const v = s.vehicle.body.linvel()
  return Math.atan2(v.x, v.z)
}

function rolling(id: string, on: Ground, speed: number) {
  const sim = new Simulation(RAPIER, flatGround, cars[id])
  sim.place({ ...flatGround.start, x: X[on] })
  for (let i = 0; i < 30; i++) sim.step(neutral())
  sim.vehicle.body.setLinvel({ x: 0, y: 0, z: speed / 3.6 }, true)
  return sim
}
const step = (s: Simulation, c: Partial<Controls>) => s.step({ ...neutral(), ...c })

/** A key held down on the gas, no handbrake: how long until the car travels 60 degrees round, how wide, and how fast it still is. */
export function turn(id: string, on: Ground, speed: number) {
  const s = rolling(id, on, speed)
  let [gone, was] = [0, heading(s)]
  const from = { ...s.vehicle.position }
  for (let i = 1; i <= 60 * 8; i++) {
    step(s, { throttle: 1, steer: 1, digital: true })
    let d = heading(s) - was
    if (d < -Math.PI) d += 2 * Math.PI
    if (d > Math.PI) d -= 2 * Math.PI
    gone += d
    was = heading(s)
    if (gone > Math.PI / 3) return { seconds: i / 60, exit: kmh(s), wide: s.vehicle.position.z - from.z, widest: slip(s) }
  }
  return { seconds: 8, exit: kmh(s), wide: 0, widest: slip(s) }
}
/** Thrown in with the lever, held at about 35 degrees on the gas. Speed on the way. */
export function slide(id: string, on: Ground, speed = 80) {
  const s = rolling(id, on, speed)
  let i = 0
  for (; i < 90 && Math.abs(slip(s)) < 25; i++) step(s, { throttle: 1, steer: 1, handbrake: true, digital: false })
  const thrown = kmh(s)
  for (let j = 0; j < 180; j++) step(s, { throttle: 1, digital: false, steer: Math.max(-1, Math.min(1, (32 + slip(s)) * 0.06 - s.vehicle.yawRate * 0.35 + 0.25)) })
  return { thrown, after: kmh(s), angle: Math.abs(slip(s)), took: i / 60 }
}
/** Keys pinned: gas and full lock after a tug of the handbrake. What the slide settles at. */
export function pinned(id: string, on: Ground) {
  const s = rolling(id, on, 65)
  let least = 99
  for (let i = 0; i < 60 * 8; i++) {
    step(s, { throttle: 1, steer: 1, handbrake: i > 12 && i < 42, digital: true })
    if (i > 42) least = Math.min(least, kmh(s))
  }
  return { least, speed: kmh(s), angle: Math.abs(slip(s)) }
}

if (import.meta.main) {
  const ids = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(cars).filter((c) => c !== 'bike')
  const n = (v: number, d = 0) => v.toFixed(d).padStart(5)
  const out: Record<string, unknown> = {}
  for (const on of Object.keys(X) as Ground[]) {
    console.log(`\n${on}: 60 degrees round from 50, 80 and 110 km/h, full lock on keys, on the gas: seconds, km/h left | slide from 80: thrown at, after 3 s, angle | pinned: least, settles, angle`)
    for (const id of ids) {
      const t = [50, 80, 110].map((v) => turn(id, on, v))
      const [d, p] = [slide(id, on), pinned(id, on)]
      out[`${id} ${on}`] = { turn: t, slide: d, pinned: p }
      console.log(id.padEnd(10), t.map((x) => `${n(x.seconds, 2)}s ${n(x.exit)}`).join('  '), ' | ', n(d.thrown), n(d.after), n(d.angle), ' | ', n(p.least), n(p.speed), n(p.angle))
    }
  }
  if (process.argv[3]) console.log(JSON.stringify(out))
}
