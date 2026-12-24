// The test matrix from docs/cars.md, as numbers. If a tuning change breaks one of these,
// either the change is wrong or the number here needs a reason to move.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deg, drive, newRace, PAD, pad, roll, slip, speed } from './helpers.ts'

const drift: Record<string, { peak: number; rescue: number; radius: number }> = {}
for (const [name, x] of Object.entries(PAD))
  test(`handbrake drift on ${name}: starts, holds, and comes back`, () => {
    const s = pad(x)
    roll(s, 65, 0)
    let peak = 0
    let rescue = Infinity
    let turned = 0
    drive(s, 5, (t) => ({
      throttle: 1,
      steer: t > 0.1 && t < 2.2 ? 1 : 0,
      handbrake: t > 0.3 && t < 0.8,
    }), (t) => {
      const a = Math.abs(slip(s))
      peak = Math.max(peak, a)
      if (t > 1 && t < 2.2) assert.ok(a > 20, `still sliding at ${t.toFixed(1)} s (${a.toFixed(0)} deg)`)
      if (t > 1 && t < 2.2) turned += s.vehicle.yawRate / 60
      if (t > 2.2 && rescue === Infinity && a < 5) rescue = t - 2.2
    })
    assert.ok(peak > 28 && peak < 60, `peak ${peak}`)
    assert.ok(rescue < 1.1, `rescued in ${rescue}`)
    drift[name] = { peak, rescue, radius: turned }
  })

test('each surface slides differently', () => {
  assert.ok(drift.dirt.peak > drift.asphalt.peak + 4, JSON.stringify(drift))
  assert.ok(drift.snow.peak > drift.dirt.peak + 4, JSON.stringify(drift))
})

test('hairpin braking: from 110 km/h the car stops short and straight', () => {
  for (const [name, x, limit] of [['asphalt', 0, 36], ['dirt', 1000, 46], ['snow', -1000, 62]] as const) {
    const s = pad(x)
    roll(s, 110, 0)
    let worst = 0
    drive(s, 8, () => (speed(s) > 3 ? { brake: 1 } : {}), () => (worst = Math.max(worst, Math.abs(slip(s)))))
    const d = s.vehicle.position.z
    assert.ok(d < limit, `${name}: ${d.toFixed(0)} m`)
    assert.ok(worst < 3, `${name}: ${worst.toFixed(1)} deg sideways`)
  }
})

test('dirt climb: pulls away on the steepest dirt', () => {
  const race = newRace()
  const { sim, terrain } = race
  sim.place(terrain.poseAt(495))
  const y = sim.vehicle.position.y
  drive(sim, 3, () => ({ throttle: 1 }))
  assert.ok(speed(sim) > 42, `${speed(sim).toFixed(0)} km/h`)
  assert.ok(sim.vehicle.position.y > y + 1)
})

test('snow descent: brakes to a stop on the steep part without sliding round', () => {
  const race = newRace()
  const { sim, terrain } = race
  const p = terrain.poseAt(762)
  sim.place(p)
  roll(sim, 60, p.yaw)
  let worst = 0
  drive(sim, 7, () => (speed(sim) > 3 ? { brake: 1 } : { handbrake: true }), () => (worst = Math.max(worst, Math.abs(slip(sim)))))
  const d = Math.hypot(sim.vehicle.position.x - p.x, sim.vehicle.position.z - p.z)
  assert.ok(d < 34, `${d.toFixed(0)} m`)
  assert.ok(worst < 6, `${worst.toFixed(1)} deg`)
})

test('jump: flies, lands on its wheels and keeps going straight', () => {
  const race = newRace()
  const { sim, terrain } = race
  const p = terrain.poseAt(500)
  sim.place(p)
  roll(sim, 80, p.yaw)
  let air = 0
  let longest = 0
  let landed = false
  drive(sim, 4.4, () => ({ throttle: 0.7 }), () => {
    air = sim.vehicle.grounded === 0 ? air + 1 / 60 : 0
    longest = Math.max(longest, air)
    if (longest > 0.3 && sim.vehicle.grounded === 4) landed = true
    const q = sim.vehicle.rotation
    assert.ok(1 - 2 * (q.x * q.x + q.z * q.z) > 0.85, 'stays upright')
  })
  assert.ok(longest > 0.35 && longest < 1.3, `air ${longest.toFixed(2)} s`)
  assert.ok(landed, 'all four wheels down')
  assert.ok(Math.abs(slip(sim)) < 8, `slip ${slip(sim)}`)
  assert.ok(speed(sim) > 60, `${speed(sim)} km/h`)
})

test('one side off the road pulls the car, and one hand can hold it', () => {
  const pull = (steer: number) => {
    const s = pad(60)
    roll(s, 80, 0)
    drive(s, 2, () => ({ throttle: 0.4, steer, digital: false }))
    return deg(Math.atan2(s.vehicle.velocity.x, s.vehicle.velocity.z))
  }
  const free = pull(0)
  assert.ok(free > 0.25 && free < 12, `pulls ${free.toFixed(2)} deg towards the dirt (+x)`)
  assert.ok(pull(-0.12) < 0, 'a small correction wins')
})
