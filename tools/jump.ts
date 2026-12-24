// The jump, tick by tick. Usage: node tools/jump.ts [km/h]
import { drive, newRace, roll, speed } from '../tests/helpers.ts'
const { sim, terrain } = newRace()
const p = terrain.poseAt(500)
sim.place(p)
roll(sim, Number(process.argv[2] ?? 80), p.yaw)
drive(sim, 3.4, () => ({ throttle: 0.7 }), (t) => {
  const v = sim.vehicle
  if (Math.round(t * 60) % 6 === 0)
    console.log(t.toFixed(1), `${((terrain.locate(v.position.x, v.position.z)?.index ?? 0) * 2).toFixed(0)}m`, `${speed(sim).toFixed(0)}km/h`, `clear ${(v.position.y - terrain.heightAt(v.position.x, v.position.z)).toFixed(2)}`, `vy ${v.velocity.y.toFixed(1)}`, `g${v.grounded}`, `pitch ${(Math.asin(2 * (v.rotation.w * v.rotation.x - v.rotation.y * v.rotation.z)) * 57.3).toFixed(0)}`, v.wheels.map((w) => w.suspension.toFixed(2)).join(' '))
})
