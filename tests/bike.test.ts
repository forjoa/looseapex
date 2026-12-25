import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { bike, hatch } from '../src/config/cars.ts'
import { stages } from '../src/config/stages.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { keyboardBot, skills } from '../tools/bot.ts'
import { ramp, ride } from '../tools/bike.ts'
import { whoops } from '../tools/ride.ts'
import { PAD, deg, drive, roll, run, slip, speed } from './helpers.ts'

const on = (x: number, kmh: number) => {
  const sim = new Simulation(RAPIER, flatGround, bike)
  sim.place({ ...flatGround.start, x })
  drive(sim, 0.5, () => ({}))
  if (kmh) roll(sim, kmh, 0)
  return sim
}
const upright = (sim: Simulation) => {
  const q = sim.vehicle.rotation
  return 1 - 2 * (q.x * q.x + q.z * q.z)
}

test('bike: full lock, full throttle, hard brakes, and it stays on its wheels', () => {
  for (const [name, x] of Object.entries(PAD)) for (const kmh of [40, 80, 120]) {
    const s = on(x, kmh)
    drive(s, 6, (t) => ({ throttle: t < 4 ? 1 : 0, brake: t < 4 ? 0 : 1, steer: Math.floor(t) % 2 ? 1 : -1, digital: true }), () => assert.ok(upright(s) > 0.9, `${name} at ${kmh}`))
    assert.ok(Math.abs(slip(s)) < 60)
  }
})

test('bike: knocked over sideways, the rider picks it up', () => {
  const s = on(0, 50)
  s.vehicle.body.setAngvel({ x: 0, y: 0, z: 5 }, true)
  let least = 1
  drive(s, 2, () => ({ throttle: 0.5 }), () => (least = Math.min(least, upright(s))))
  assert.ok(least < 0.995 && upright(s) > 0.98, `${least} ${upright(s)}`)
})

test('bike: quick off the line, long to stop', () => {
  const s = on(0, 0)
  let hundred = 0
  drive(s, 8, () => ({ throttle: 1 }), (t) => { if (!hundred && speed(s) >= 100) hundred = t })
  assert.ok(hundred > 3.4 && hundred < 5, String(hundred))
})

for (const name of ['pass', 'coast', 'forest', 'mesa'] as const)
  test(`bike: good hands take it over the ${name} clean, never on its side`, () => {
    const race = new Race(RAPIER, stages[name], bike)
    race.restart()
    const bot = keyboardBot(race, skills.expert, 1)
    while (race.phase !== 'finished' && race.clock < 60 * 200) {
      race.step(bot())
      const q = race.vehicle.rotation
      assert.ok(1 - 2 * (q.x * q.x + q.z * q.z) > 0.35, `down at ${race.roadIndex * 2} m`)
    }
    const other = run(new Race(RAPIER, stages[name], hatch), 'expert')
    assert.ok(race.phase === 'finished' && race.penalties === 0, `${race.penalties}`)
    assert.ok(Math.abs(race.clock / 60 - other) < 8, `${race.clock / 60} against ${other}`)
  })

const nose = (sim: Simulation) => {
  const q = sim.vehicle.rotation
  return deg(Math.asin(2 * (q.y * q.z - q.w * q.x)))
}

test('bike: it leans before it turns, further on asphalt than on snow', () => {
  const most: Record<string, number> = {}
  for (const [name, x] of Object.entries(PAD)) {
    const s = on(x, 80)
    let [leaned, turned] = [0, 0]
    most[name] = 0
    drive(s, 1.5, () => ({ throttle: 0.5, steer: 1 }), (t) => {
      const { lean } = s.vehicle.rider!
      if (!leaned && deg(lean) > 20) leaned = t
      if (!turned && s.vehicle.yawRate * s.vehicle.forwardSpeed > 9.81 * Math.tan(20 / 57.3)) turned = t
      most[name] = Math.max(most[name], deg(lean))
    })
    assert.ok(leaned > 0 && leaned <= turned, `${name}: leans at ${leaned}, turns at ${turned}`)
  }
  assert.ok(most.asphalt > 45 && most.snow < most.dirt && most.dirt < most.asphalt, JSON.stringify(most))
})

test('bike: gas and a tug on the bars lift the front; easing off puts it down', () => {
  let [up, high] = [0, 0]
  const s = ride(flatGround, 30, 3, (t) => ({ throttle: t < 0.75 ? 1 : 0, handbrake: t < 0.3 }), (_t, sim) => {
    high = Math.max(high, nose(sim))
    if (!sim.vehicle.wheels[0].contact && sim.vehicle.wheels[2].contact) up += 1 / 60
  })
  assert.ok(high > 18 && high < 65 && up > 0.4, `${high} deg for ${up} s`)
  assert.ok(Math.abs(nose(s)) < 6 && upright(s) > 0.98 && speed(s) > 20)
  // Not in a corner: there the same lever is a slide.
  let tilted = 0
  ride(flatGround, 50, 2, () => ({ throttle: 1, handbrake: true, steer: 1 }), (_t, sim) => (tilted = Math.max(tilted, nose(sim))))
  assert.ok(tilted < 15, `${tilted}`)
})

test('bike: a wheelie held too long comes down by itself, on its wheels', () => {
  const s = ride(flatGround, 30, 5, (t) => ({ throttle: 1, handbrake: t < 0.3 }), (_t, sim) => assert.ok(upright(sim) > 0.3))
  assert.ok(upright(s) > 0.98 && speed(s) > 60, `${speed(s)}`)
})

test('bike: hard on the brakes the back wheel comes up on asphalt, never on snow, and it stops straight', () => {
  for (const [x, light] of [[PAD.asphalt, true], [PAD.snow, false]] as const) {
    const s = on(x, 90)
    let [least, up] = [0, 0]
    drive(s, 5, () => (speed(s) > 4 ? { brake: 1 } : {}), () => {
      least = Math.min(least, nose(s))
      if (s.vehicle.wheels[0].contact && !s.vehicle.wheels[2].contact) up += 1 / 60
    })
    assert.equal(up > 0.4, light, `${up} s, ${least} deg`)
    assert.ok(least > -30 && Math.abs(slip(s)) < 5 && upright(s) > 0.97)
  }
})

/** Off the ramp, with these keys while `keys` says so. Returns the widest whip and what the landing was like. */
const jump = (keys: (air: number, sim: Simulation) => object) => {
  let [whip, landed, worst, air] = [0, -1, 0, 0]
  const s = ride(ramp, 75, 6, (_t, sim) => {
    const r = sim.vehicle.rider!
    return { throttle: sim.vehicle.position.z < 60 ? 1 : 0, digital: true, ...(sim.vehicle.position.z > 58 && r.air > 0 ? keys(r.air, sim) : {}) }
  }, (_t, sim) => {
    const v = sim.vehicle
    air = Math.max(air, v.rider!.air)
    if (v.rider!.air > 0.2) whip = Math.max(whip, Math.abs(slip(sim)))
    if (air > 0.6 && landed < 0 && v.grounded) landed = v.rider!.landed
    worst = Math.max(worst, v.rider!.wobble)
  })
  return { whip, landed, worst, s }
}

test('bike: a whip goes wide, comes back when the keys are let go, and lands clean', () => {
  for (const steer of [1, -1]) {
    const j = jump((air) => ({ steer: air < 0.55 ? steer : 0 }))
    assert.ok(j.whip > 16, `${j.whip} deg`)
    assert.equal(j.landed, 0)
    assert.ok(upright(j.s) > 0.97 && speed(j.s) > 60, `${speed(j.s)}`)
  }
})

test('bike: brakes drop the nose and gas lifts it; a bad angle costs speed, not the run', () => {
  const at = (keys: object) => {
    let last = 0
    const j = jump((_a, sim) => { last = nose(sim); return keys })
    return { ...j, last }
  }
  const [down, up, still] = [at({ brake: 1 }), at({ throttle: 1 }), at({})]
  assert.ok(down.last < still.last - 10 && up.last > still.last + 3, `${down.last} ${still.last} ${up.last}`)
  assert.ok(still.worst === 0 && down.worst > 0, `${still.worst} ${down.worst}`)
  assert.ok(upright(down.s) > 0.97)
})

test('bike: the front and the back wheel mind their own business', () => {
  let apart = 0
  ride(whoops(), 60, 6, () => ({ throttle: 0.4 }), (_t, { vehicle: v }) => {
    if (v.position.z > 60) apart = Math.max(apart, Math.abs(v.wheels[0].suspension - v.wheels[2].suspension))
  })
  assert.ok(apart > 0.12, `${apart} m`)
})

test('bike: fast and in a corner the bars hold still', () => {
  for (const kmh of [60, 100, 140, 170]) {
    let [last, was, flips] = [0, 0, 0]
    ride(flatGround, kmh, 3, (t) => ({ throttle: 0.7, steer: t > 1 && t < 2 ? 0.5 : 0 }), (_t, { vehicle: v }) => {
      const step = v.yawRate - last
      if (step * was < 0 && Math.abs(step) > 0.02) flips++
      ;[last, was] = [v.yawRate, step]
    })
    assert.ok(flips < 4, `${flips} shakes at ${kmh} km/h`)
  }
})
