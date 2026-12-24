import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars, crossover, truck } from '../src/config/cars.ts'
import { theMesa } from '../src/config/mesa.ts'
import { thePass } from '../src/config/stage.ts'
import { neutral } from '../src/input/controls.ts'
import { flatGround } from '../src/sim/ground.ts'
import { Race } from '../src/sim/race.ts'
import { Replay } from '../src/sim/replay.ts'
import { ROAD_STEP } from '../src/sim/road.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { decodeTrace, encodeTrace } from '../src/sim/trace.ts'
import { keyboardBot, skills } from '../tools/bot.ts'
import { PAD, drive, roll, slip, speed } from './helpers.ts'

const run = (race: Race, skill: string, seed = 1, limit = 240) => {
  race.best = null
  race.restart()
  const bot = keyboardBot(race, skills[skill], seed)
  let [missed, idle] = [false, 0]
  race.onEvent = (e) => { if (e.type === 'missed') missed = true }
  for (let i = 0; i < limit * 60 && race.phase !== 'finished'; i++) {
    race.step(bot())
    idle = race.phase === 'racing' && Math.abs(race.vehicle.forwardSpeed) < 1 ? idle + 1 : 0
    if (missed || idle > 180) { race.respawn(); missed = false; idle = 0 }
  }
  assert.equal(race.phase, 'finished', `${race.vehicle.cfg.id} ${skill} #${seed}`)
  return race.clock / 60
}

test('truck: full lock with keys never spins or tips over, on any road at any speed', () => {
  for (const x of Object.values(PAD)) for (const kmh of [40, 80, 130]) {
    const sim = new Simulation(RAPIER, flatGround, truck)
    sim.place({ ...flatGround.start, x })
    drive(sim, 0.5, () => ({}))
    roll(sim, kmh, 0)
    let [worst, lean] = [0, 1]
    drive(sim, 5, (t) => ({ throttle: 1, steer: t % 1.6 < 0.8 ? 1 : -1, digital: true, handbrake: t % 1.6 < 0.3 }), () => {
      const q = sim.vehicle.rotation
      lean = Math.min(lean, 1 - 2 * (q.x * q.x + q.z * q.z))
      worst = Math.max(worst, Math.abs(slip(sim)))
    })
    assert.ok(worst < 60 && lean > 0.95, `slip ${worst} up ${lean} at ${kmh}`)
    assert.ok(speed(sim) > 15)
  }
})

test('the mesa: every car gets to the top, whoever drives', () => {
  for (const car of Object.values(cars)) {
    const race = new Race(RAPIER, theMesa, car)
    for (const skill of ['expert', 'average', 'novice']) run(race, skill)
  }
})

test('the mesa: driven well, no car ends up on its roof', () => {
  for (const car of Object.values(cars)) {
    const race = new Race(RAPIER, theMesa, car)
    for (const seed of [1, 2, 3, 4]) {
      run(race, 'expert', seed)
      assert.equal(race.penalties, 0, `${car.id} #${seed}`)
    }
  }
})

test('the truck is the car for the mesa, the crossover the car for the pass', () => {
  const best = (stage: typeof theMesa, car: typeof truck) => {
    const race = new Race(RAPIER, stage, car)
    return (run(race, 'expert', 1) + run(race, 'expert', 2) + run(race, 'expert', 3)) / 3
  }
  assert.ok(best(theMesa, truck) < best(theMesa, crossover) - 2)
  assert.ok(best(thePass, crossover) < best(thePass, truck) - 1)
})

test('the mesa: a car put back at any gate stands on the ground and can drive on', () => {
  for (const car of Object.values(cars)) {
    const race = new Race(RAPIER, theMesa, car)
    const { road, gates } = { road: race.terrain.road, gates: race.gates }
    for (const g of gates.slice(1, -1)) {
      const pose = race.terrain.poseAt(g + 1)
      assert.ok(Math.abs(race.terrain.heightAt(pose.x, pose.z) - road.y[g + 1]) < 0.25, `gate ${g}`)
      race.sim.place(pose)
      for (let i = 0; i < 60 * 5; i++) race.sim.step({ ...neutral(), throttle: 1 })
      const p = race.vehicle.body.translation()
      assert.ok(Math.hypot(p.x - pose.x, p.z - pose.z) > 25, `${car.id} at gate ${g}`)
    }
  }
})

test('the mesa: the middle of the course is free of boulders', () => {
  const { terrain, props } = new Race(RAPIER, theMesa, truck)
  assert.ok(props.rocks.length > 200 && !props.rails.length)
  for (const p of props.rocks) {
    const hit = terrain.locate(p.x, p.z)
    if (hit) assert.ok(Math.abs(hit.lateral) - p.scale > 2.5, `boulder ${hit.lateral.toFixed(1)} m off the middle at ${(hit.index * ROAD_STEP).toFixed(0)} m`)
  }
})

test('a truck run on the mesa drives the same from its link', async () => {
  const race = new Race(RAPIER, theMesa, truck)
  run(race, 'average', 2)
  const trace = await decodeTrace(await encodeTrace(race.best!.trace!))
  const r = new Replay(RAPIER, theMesa, truck, trace!)
  while (!r.done) r.advance(100)
  assert.equal(r.ghost?.ticks, race.best!.ticks)
})
