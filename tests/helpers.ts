import RAPIER from '@dimforge/rapier3d-compat'
import { crossover } from '../src/config/car.ts'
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
