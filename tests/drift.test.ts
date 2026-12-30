// docs/drift-physics.md and docs/no-steering-assist.md, as numbers: slides start, live on the gas,
// die off it, and are caught by hand and by nothing else.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import type { CarConfig } from '../src/config/car.ts'
import { cars } from '../src/config/cars.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { circleBot } from '../tools/bot.ts'
import { best } from '../tools/hairpin.ts'
import { PAD, deg, drive, roll, slip, speed } from './helpers.ts'

const four = Object.values(cars).filter((c) => !c.leans)
const on = (car: CarConfig, x: number, kmh: number) => {
  const sim = new Simulation(RAPIER, flatGround, car)
  sim.place({ ...flatGround.start, x })
  drive(sim, 0.5, () => ({}))
  roll(sim, kmh, 0)
  return sim
}
/** Seconds of the handbrake with the wheel turned: enough to be well sideways. */
const thrown = (car: CarConfig, x: number) => {
  const sim = on(car, x, 65)
  drive(sim, 0.9, (t) => ({ throttle: 1, steer: 1, handbrake: t > 0.2 && t < 0.7 }))
  return sim
}
/** Opposite lock as fast as people manage it, off what they saw 0.13 s ago. */
const byHand = (sim: Simulation) => {
  const seen: number[] = []
  return () => {
    seen.push(slip(sim) - deg(sim.vehicle.yawRate) * 0.3)
    const a = seen[Math.max(0, seen.length - 9)]
    return { throttle: 1, steer: a > 7 ? 1 : a < -7 ? -1 : 0 }
  }
}

for (const car of four)
  test(`${car.name}: the handbrake throws it, nothing spins it, and opposite lock catches it`, () => {
    for (const [name, x] of Object.entries(PAD)) {
      const sim = thrown(car, x)
      assert.ok(Math.abs(slip(sim)) > 12, `${name}: only ${slip(sim).toFixed(0)} deg`)
      let [peak, back] = [0, 0]
      const hands = byHand(sim)
      drive(sim, 4, hands, (t) => {
        const a = Math.abs(slip(sim))
        peak = Math.max(peak, a)
        if (a > 8) back = t
      })
      assert.ok(peak < 65, `${name}: ${peak.toFixed(0)} deg`)
      assert.ok(back < 1.6, `${name}: caught after ${back.toFixed(1)} s`)
      // Off the gas and off the wheel it scrubs to a halt or straightens, without going round.
      const lazy = thrown(car, x)
      let most = 0
      drive(lazy, 5, () => ({}), () => (most = Math.max(most, Math.abs(slip(lazy)))))
      assert.ok(most < 80, `${name}: spun to ${most.toFixed(0)} deg`)
    }
  })

test('no automatic catch: with the hands still, the slide is still there when manual opposite lock has long ended it', () => {
  for (const x of [PAD.dirt, PAD.snow]) {
    const [still, caught] = [thrown(cars.coupe, x), thrown(cars.coupe, x)]
    drive(still, 1.2, () => ({ throttle: 1 }))
    drive(caught, 1.2, byHand(caught))
    assert.ok(Math.abs(slip(still)) > Math.abs(slip(caught)) + 15, `${slip(still)} ${slip(caught)}`)
  }
})

for (const car of four)
  test(`${car.name}: a full drifting lap inside the circle of the bowl, on keys and with a wheel`, () => {
    for (const analogue of [false, true]) {
      let most = 0
      // Two circles without snow or a change of surface under them, both ways round, like anyone learning it.
      for (const [zone, side] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
        const race = new Race(RAPIER, theBowl, car)
        const a = theBowl.arena!
        const middle = { x: a.x + a.zones[zone][0], z: a.z + a.zones[zone][1] }
        race.sim.place({ x: middle.x - side * 9.5, z: middle.z - 14, yaw: 0, y: race.terrain.heightAt(middle.x - side * 9.5, middle.z - 14) })
        roll(race.sim, 34, 0)
        const bot = circleBot(() => race.vehicle, middle, 9.5, analogue, side)
        let [lap, last, out] = [0, 0, 0]
        for (let i = 0; i < 60 * 18 && most < 1; i++) {
          race.sim.step(bot())
          const { x, z } = race.vehicle.position
          const angle = Math.atan2(x - middle.x, z - middle.z)
          let step = angle - last
          if (step > Math.PI) step -= 2 * Math.PI
          if (step < -Math.PI) step += 2 * Math.PI
          last = angle
          // A third of a second to change your mind; longer than that and the lap starts again.
          const good = Math.hypot(x - middle.x, z - middle.z) < a.zoneRadius && Math.abs(slip(race.sim)) > 10 && speed(race.sim) > 16
          out = good ? 0 : out + 1
          lap = out > 20 ? 0 : lap + step
          most = Math.max(most, Math.abs(lap) / (2 * Math.PI))
        }
      }
      assert.ok(most >= 1, `${analogue ? 'wheel' : 'keys'}: ${most.toFixed(2)} of a lap`)
    }
  })

for (const car of four)
  test(`${car.name}: through a hairpin on dirt and snow a clean line is the quick one, and drifting costs little`, () => {
    for (const surface of ['dirt', 'snow'] as const) {
      const [grip, drift] = [best(car, surface, false), best(car, surface, true)]
      assert.ok(drift.widest > 30 && grip.widest < 15, `${surface}: ${drift.widest} ${grip.widest}`)
      // The other way round until physics 7, when cars only turned by sliding. The slide itself is as quick as it was.
      assert.ok(drift.seconds < Math.min(grip.seconds * 1.13, surface === 'dirt' ? 11 : 12.6), `${surface}: ${drift.seconds.toFixed(2)} s against ${grip.seconds.toFixed(2)} s`)
    }
  })

for (const car of four)
  test(`${car.name}: a slide held on the gas is not a brake, and not an engine either`, () => {
    for (const [name, x] of Object.entries(PAD)) {
      const sim = on(car, x, 80)
      for (let i = 0; i < 90 && Math.abs(slip(sim)) < 25; i++) drive(sim, 1 / 60, () => ({ throttle: 1, steer: 1, handbrake: true, digital: false }))
      const before = speed(sim)
      drive(sim, 2, () => ({ throttle: 1, digital: false, steer: Math.max(-1, Math.min(1, (32 + slip(sim)) * 0.06 - sim.vehicle.yawRate * 0.35 + 0.25)) }))
      assert.ok(Math.abs(slip(sim)) > 20, `${name}: ${slip(sim).toFixed(0)} deg`)
      assert.ok(speed(sim) > before - 6 && speed(sim) < before + 14, `${name}: ${before.toFixed(0)} to ${speed(sim).toFixed(0)} km/h`)
    }
  })

test('nothing in the simulation steers for the driver', () => {
  // The words the old layer was made of. Whoever brings one back should have to argue with this line.
  const words = /counterSteer|turnAssist|slipGain|yawAccel \+|laneKeep|autoCent(er|re)/
  for (const f of readdirSync(new URL('../src/sim/', import.meta.url))) if (f !== 'rider.ts')
    assert.ok(!words.test(readFileSync(new URL(`../src/sim/${f}`, import.meta.url), 'utf8')), f)
})
