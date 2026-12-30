import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
import { crossover } from '../src/config/car.ts'
import { backingOff, keyboardBot, skills } from '../tools/bot.ts'
import { thePass } from '../src/config/stage.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Simulation } from '../src/sim/simulation.ts'

await RAPIER.init()
export const deg = (r: number) => (r * 180) / Math.PI
export const PAD = { asphalt: 0, dirt: 1000, snow: -1000 } as const
export const newRace = () => new Race(RAPIER, thePass, crossover)

export const pad = (x: number) => {
  const sim = new Simulation(RAPIER, flatGround, crossover)
  sim.place({ ...flatGround.start, x })
  return sim
}
/** Give the car a running start along its nose, then let the suspension settle. */
export function roll(sim: Simulation, kmh: number, yaw: number) {
  const v = kmh / 3.6
  sim.vehicle.body.setLinvel({ x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v }, true)
}
export function drive(sim: Simulation, seconds: number, f: (t: number) => Partial<Controls>, each?: (t: number) => void) {
  for (let i = 0; i < seconds * 60; i++) {
    sim.step({ ...neutral(), ...f(i / 60) })
    each?.(i / 60)
  }
}
export const speed = (s: Simulation) => Math.hypot(s.vehicle.forwardSpeed, s.vehicle.sideSpeed) * 3.6
export const slip = (s: Simulation) => (speed(s) < 7 ? 0 : deg(Math.atan2(s.vehicle.sideSpeed, s.vehicle.forwardSpeed)))

/** A whole run with a key-only bot, seconds. Goes back to the gate when lost, as people do. */
export const run = (race: Race, skill: string, seed = 1, limit = 240, reverses = false) => {
  race.best = null
  race.restart()
  const keys = keyboardBot(race, skills[skill], seed)
  const bot = reverses ? backingOff(race, keys) : keys
  let [missed, idle, far, since] = [false, 0, 0, 0]
  race.onEvent = (e) => { if (e.type === 'missed') missed = true }
  for (let i = 0; i < limit * 60 && race.phase !== 'finished'; i++) {
    race.step(bot())
    idle = race.phase === 'racing' && Math.abs(race.vehicle.forwardSpeed) < 1 ? idle + 1 : 0
    // Backwards and forwards against the same tree for a quarter of a minute: anybody would press R.
    since = Math.abs(race.roadIndex - far) > 5 ? 0 : since + 1
    if (!since) far = race.roadIndex
    if (missed || idle > 180 || since > 900) { race.respawn(); missed = false; idle = since = 0 }
  }
  assert.equal(race.phase, 'finished', `${race.vehicle.cfg.id} ${skill} #${seed}`)
  return race.clock / 60
}
