import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { cruises, isCruise } from '../src/config/cruises.ts'
import { allStages } from '../src/config/stages.ts'
import { neutral } from '../src/input/controls.ts'
import { Race, type RaceEvent } from '../src/sim/race.ts'
import { ROAD_STEP } from '../src/sim/road.ts'
import './helpers.ts'

const roads = Object.entries(cruises).filter(([name]) => !name.endsWith('-night'))
const worlds = Object.fromEntries(roads.map(([name, stage]) => [name, new Race(RAPIER, stage, cars.crossover)]))

for (const [name] of roads)
  test(`${name}: one loop, gentle, without a seam or anything standing on it`, (t) => {
    const { terrain, props } = worlds[name]
    const { road } = terrain
    let [tight, steep] = [0, 0]
    for (let i = 1; i < road.count; i++) {
      assert.ok(Math.abs(Math.hypot(road.x[i] - road.x[i - 1], road.z[i] - road.z[i - 1]) - ROAD_STEP) < 0.12, `step at ${i}`)
      tight = Math.max(tight, Math.abs(road.curvature[i]))
      steep = Math.max(steep, Math.abs(road.y[i] - road.y[i - 1]) / ROAD_STEP)
    }
    t.diagnostic(`${road.lap * ROAD_STEP} m, tightest ${(1 / tight).toFixed(0)} m, steepest ${(steep * 100).toFixed(1)}%, grid ${terrain.nx}x${terrain.nz}, ${props.trees.length} trees, ${props.rails.length} rails`)
    assert.ok(road.lap * ROAD_STEP > 2800)
    assert.ok(1 / tight > 40, `tightest ${1 / tight}`)
    assert.ok(steep < 0.09, `steepest ${steep}`)
    assert.equal(props.gates.length, 0)
    for (const p of [...props.trees, ...props.rocks, ...props.huts]) assert.ok(terrain.sample(terrain.edge, p.x, p.z) > 1.5)
    // The sea is always on the same side.
    if (terrain.sea) for (let i = road.from; i < road.to; i += 20) assert.ok(terrain.heightAt(road.x[i] + Math.cos(road.yaw[i]) * 75, road.z[i] - Math.sin(road.yaw[i]) * 75) < terrain.sea.level, `dry at ${i}`)
  })

for (const [name] of roads)
  test(`${name}: ${name === 'cruise-coast' ? 'ten minutes' : 'twice round'} at an easy pace, and nothing ever ends, counts or is kept`, () => {
    const race = worlds[name]
    const seen: RaceEvent['type'][] = []
    race.onEvent = (e) => seen.push(e.type)
    race.restart()
    assert.equal(race.phase, 'racing')
    const { road } = race.terrain
    let [far, laps, was] = [0, 0, race.roadIndex]
    for (let i = 0; i < 600 * 60 && (laps < 2 || name === 'cruise-coast'); i++) {
      const v = race.vehicle
      const p = v.body.translation()
      const hit = race.terrain.locate(p.x, p.z)
      assert.ok(hit, `off the road after ${i / 60} s`)
      const ahead = race.terrain.poseAt(hit.index + 9)
      const q = v.body.rotation()
      const yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
      let turn = Math.atan2(ahead.x - p.x, ahead.z - p.z) - yaw
      turn = Math.atan2(Math.sin(turn), Math.cos(turn))
      race.step({ ...neutral(), steer: Math.max(-1, Math.min(1, turn * 2.5)), throttle: v.forwardSpeed < 22 ? 0.6 : 0 })
      far = Math.max(far, Math.abs(hit.lateral))
      if (Math.abs(race.roadIndex - was) > road.lap / 2) laps++
      was = race.roadIndex
    }
    assert.ok(laps >= 2, `${laps} laps`)
    assert.ok(far < 6, `${far} m off the middle`)
    assert.deepEqual(seen, ['reset'])
    assert.deepEqual([race.phase, race.clock, race.best, race.last, race.penalties], ['racing', 0, null, null, 0])
  })

test('back on the road means right here, for free, and the sea gives the car back', () => {
  const race = worlds['cruise-coast']
  race.restart()
  const { road } = race.terrain
  const i = road.from + 700
  const yaw = road.yaw[i]
  const seen: string[] = []
  race.onEvent = (e) => seen.push(e.type)
  // Into the water, from half way round.
  race.sim.place({ x: road.x[i] + Math.cos(yaw) * 20, y: road.y[i], z: road.z[i] - Math.sin(yaw) * 20, yaw })
  race.step(neutral())
  race.sim.place({ x: road.x[i] + Math.cos(yaw) * 90, y: race.terrain.sea!.level + 1, z: road.z[i] - Math.sin(yaw) * 90, yaw })
  for (let n = 0; n < 240; n++) race.step(neutral())
  assert.deepEqual(seen, ['reset'])
  assert.ok(Math.abs(race.roadIndex - i) < 20, `${race.roadIndex} for ${i}`)
  assert.equal(race.clock, 0)
})

test('no cruise has a board', () => {
  assert.ok(allStages.every((s) => !s.cruise))
  assert.ok(isCruise('cruise-coast') && !isCruise('coast') && !isCruise('toString') && !isCruise(null))
})
