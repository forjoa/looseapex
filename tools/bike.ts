// The bike's own tricks, tick by tick: wheelie, stoppie, whip, landing. Usage: node tools/bike.ts [wheelie|stoppie|whip|corner]
import RAPIER from '@dimforge/rapier3d-compat'
import { bike } from '../src/config/cars.ts'
import { neutral, type Controls } from '../src/input/controls.ts'
import { flatGround, type Ground } from '../src/sim/ground.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { strip } from './ride.ts'

/** A ramp to 2 m and a slope down on the other side of a gap. */
export const ramp = strip((_x, z) => (z > 50 && z < 62 ? 2 * ((z - 50) / 12) ** 1.6 : z > 84 && z < 100 ? 1.6 * (1 - (z - 84) / 16) : z > 80 && z <= 84 ? 1.6 * ((z - 80) / 4) : 0))

export const ride = (ground: Ground, kmh: number, seconds: number, keys: (t: number, sim: Simulation) => Partial<Controls>, each: (t: number, sim: Simulation) => void) => {
  const sim = new Simulation(RAPIER, ground, bike)
  for (let i = 0; i < 40; i++) sim.step(neutral())
  sim.vehicle.body.setLinvel({ x: 0, y: 0, z: kmh / 3.6 }, true)
  for (let i = 0; i < seconds * 60; i++) {
    sim.step({ ...neutral(), ...keys(i / 60, sim) })
    each(i / 60, sim)
  }
  return sim
}

if (import.meta.main) {
  const what = process.argv[2]
  const d = (r: number) => ((r * 180) / Math.PI).toFixed(0)
  const show = (every: number) => (t: number, { vehicle: v }: Simulation) => {
    if (Math.round(t * 60) % every) return
    const r = v.rider!
    console.log(`${t.toFixed(2)} z ${v.position.z.toFixed(0)} y ${v.position.y.toFixed(2)} ${(v.forwardSpeed * 3.6).toFixed(0)}km/h nose ${d(Math.asin(v.rotation.w * v.rotation.x * -2 + v.rotation.y * v.rotation.z * 2))} lean ${d(r.lean)} bars ${d(r.bars)} yaw ${d(v.arcade.slip)} rate ${v.yawRate.toFixed(2)} ${v.wheels[0].contact ? 'F' : '-'}${v.wheels[2].contact ? 'R' : '-'}${r.wheelie ? ' wheelie' : ''}${r.stoppie === 1 ? ' stoppie' : ''} wobble ${r.wobble.toFixed(2)} shift ${r.shift.toFixed(1)} fork ${v.wheels[0].suspension.toFixed(2)} rear ${v.wheels[2].suspension.toFixed(2)}`)
  }
  if (!what || what === 'wheelie') { console.log('-- wheelie, gas pinned after one tug'); ride(flatGround, 30, 5, (t) => ({ throttle: 1, handbrake: t < 0.4 }), show(12)) }
  if (!what || what === 'stoppie') { console.log('-- stoppie'); ride(flatGround, 90, 3, () => ({ brake: 1 }), show(10)) }
  if (!what || what === 'whip') { console.log('-- whip'); ride(ramp, 75, 4.2, (_t, s) => ({ throttle: s.vehicle.position.z < 60 ? 1 : 0, steer: s.vehicle.grounded === 0 && s.vehicle.position.z < 76 && s.vehicle.position.z > 60 ? 1 : 0 }), (t, s) => { if (t > 1.9) show(5)(t, s) }) }
  if (!what || what === 'corner') { console.log('-- corner'); ride(flatGround, 70, 2.4, (t) => ({ throttle: 0.6, steer: t < 1.2 ? 1 : 0 }), show(8)) }
}
