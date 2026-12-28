// The ground decides how much the picture shakes. See docs/surface-shake.md.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { boxer, crossover } from '../src/config/cars.ts'
import { theHighway } from '../src/config/highway.ts'
import { stages } from '../src/config/stages.ts'
import { surfaces, type SurfaceId } from '../src/config/surfaces.ts'
import { ChaseCamera } from '../src/render/chase-camera.ts'
import { onKerb, pace, rides, SEAT, Shake } from '../src/render/shake.ts'
import { Highway } from '../src/sim/highway.ts'
import { KERB, Terrain } from '../src/sim/terrain.ts'
import type { Vehicle } from '../src/sim/vehicle.ts'
import { highwayBot } from '../tools/bot.ts'

await RAPIER.init()
const DT = 1 / 60
const offroad: SurfaceId[] = ['sand', 'mud', 'wetDirt', 'dirt', 'grass', 'rock']
/** As much of a car as a camera looks at. */
const on = (surface: SurfaceId, kmh: number, grounded = 4) =>
  ({
    forwardSpeed: kmh / 3.6, sideSpeed: 0, slip: 0, yawRate: 0, grounded, velocity: new THREE.Vector3(0, 0, kmh / 3.6), cfg: crossover,
    wheels: Array.from({ length: 4 }, (_, i) => ({ contact: i < grounded, surface, point: new THREE.Vector3() })),
  }) as unknown as Vehicle
const ride = (surface: SurfaceId, kmh: number, smooth = false) => {
  const shake = new Shake()
  for (let i = 0; i < 120; i++) shake.update(DT, on(surface, kmh), kmh / 3.6, smooth, 0)
  return shake.size
}
/** How far the picture itself moves, up and down, metres: from the camera, not from the table. */
const picture = (surface: SurfaceId, kmh: number, seat = false, smooth = false) => {
  const chase = new ChaseCamera()
  chase.smooth = smooth
  if (seat) chase.eye = new THREE.Vector3()
  const [at, turn, v] = [new THREE.Vector3(), new THREE.Quaternion(), on(surface, kmh)]
  chase.snap(at, 0)
  let [low, high] = [Infinity, -Infinity]
  for (let i = 0; i < 600; i++) {
    chase.update(DT, at, turn, v)
    if (i < 400) continue
    low = Math.min(low, chase.camera.position.y)
    high = Math.max(high, chase.camera.position.y)
  }
  return (high - low) / 2
}
/** What it was until v4.12, chase camera, metres. */
const before = (surface: SurfaceId, kmh: number) => {
  const v = kmh / 3.6
  return surfaces[surface].roughness * Math.min(1, v / 25) * 1.3 + Math.min(1, Math.max(0, (v - 14) / 28)) ** 2 * 0.014
}

test('asphalt, then gravel, then everything that is no road, at every speed', () => {
  for (const kmh of [30, 60, 90, 130, 200]) {
    const [motorway, road, snow, gravel] = [ride('asphalt', kmh, true), ride('asphalt', kmh), ride('snow', kmh), ride('gravel', kmh)]
    assert.ok(motorway < road && road < snow && snow < gravel, `${kmh} km/h: ${[motorway, road, snow, gravel]}`)
    for (const s of offroad) assert.ok(ride(s, kmh) > gravel * 1.3, `${s} at ${kmh} km/h`)
  }
})

test('the camera does what the table says', () => {
  for (const seat of [false, true]) {
    const [road, gravel, dirt] = [picture('asphalt', 120, seat), picture('gravel', 120, seat), picture('dirt', 120, seat)]
    assert.ok(road < gravel / 5 && gravel < dirt, `${seat ? 'seat' : 'chase'}: ${[road, gravel, dirt]}`)
    assert.ok(Math.abs(dirt - ride('dirt', 120) * (seat ? SEAT : 1)) < dirt * 0.05)
  }
})

test('from the seat it is more of the picture than from behind', () => {
  // The dashboard is some 60 cm away, the car 5.7 m.
  assert.ok(SEAT / 0.6 > (1 / 5.7) * 2)
})

test('a real motorway at 200 km/h stands still', () => {
  for (const seat of [false, true]) {
    const run = new Highway(RAPIER, theHighway, boxer)
    run.restart(7)
    const bot = highwayBot(run, 0.5, 4, 3)
    const chase = new ChaseCamera()
    chase.smooth = true
    const eye = new THREE.Vector3(0.3, 0.55, 0)
    if (seat) chase.eye = eye
    const [at, turn] = [new THREE.Vector3(), new THREE.Quaternion()]
    let [worst, fast] = [0, 0]
    const past: number[] = []
    for (let i = 0; i < 60 * 40 && run.phase !== 'finished'; i++) {
      run.step(bot())
      const { x, y, z } = run.vehicle.body.translation()
      const q = run.vehicle.body.rotation()
      chase.update(DT, at.set(x, y, z), turn.set(q.x, q.y, q.z, q.w), run.vehicle)
      // In the seat, against the car: a body that leans in a lane change takes the driver along.
      past.push(chase.camera.position.y - (seat ? eye.clone().applyQuaternion(turn).add(at).y : 0))
      if (run.vehicle.forwardSpeed < 185 / 3.6 || past.length < 60) continue
      fast++
      // What is left once everything slower than a shake is taken out, metres.
      const w = past.slice(-13)
      worst = Math.max(worst, Math.abs(w[6] - w.reduce((a, b) => a + b, 0) / 13))
    }
    run.sim.world.free()
    assert.ok(fast > 300, `only ${fast} fast pictures`)
    // It was 14 mm from behind and 2.2 mm from the seat, all the time.
    assert.ok(worst < (seat ? 0.0005 : 0.0015), `${seat ? 'seat' : 'chase'}: ${(worst * 1000).toFixed(2)} mm`)
  }
})

test('no road is as rough as it was, or rougher, at every speed', () => {
  for (const s of offroad) for (let kmh = 10; kmh <= 230; kmh += 5) assert.ok(ride(s, kmh) >= before(s, kmh) * 0.99, `${s} at ${kmh} km/h: ${ride(s, kmh)} was ${before(s, kmh)}`)
})

test('speed scales it and has a cap, and snow is slow and soft', () => {
  for (const s of ['asphalt', 'gravel', 'dirt'] as const) {
    assert.ok(ride(s, 40) < ride(s, 90) && ride(s, 90) < ride(s, 150))
    assert.equal(ride(s, 400), ride(s, 152))
  }
  assert.equal(pace(1000), pace(42))
  for (const s of ['snow', 'deepSnow'] as const) for (const other of ['asphalt', 'gravel', ...offroad] as const) assert.ok(rides[s].beat < rides[other].beat * 0.7)
})

test('nothing shakes in the air, nor for those who asked for less motion', () => {
  const shake = new Shake()
  for (let i = 0; i < 120; i++) shake.update(DT, on('rock', 90, i < 60 ? 4 : 0), 25, false, 0)
  assert.ok(shake.size < 1e-3)
  const calm = new ChaseCamera()
  calm.calm = true
  const [at, turn] = [new THREE.Vector3(), new THREE.Quaternion()]
  calm.snap(at, 0)
  for (let i = 0; i < 400; i++) calm.update(DT, at, turn, on('rock', 90))
  const y = calm.camera.position.y
  calm.update(DT, at, turn, on('rock', 90))
  assert.ok(Math.abs(calm.camera.position.y - y) < 1e-6)
})

test('a landing is one hit, and dies away', () => {
  const low = (again: boolean) => {
    const chase = new ChaseCamera()
    const [at, turn, v] = [new THREE.Vector3(), new THREE.Quaternion(), on('asphalt', 0)]
    chase.snap(at, 0)
    for (let i = 0; i < 200; i++) chase.update(DT, at, turn, v)
    const rest = chase.camera.position.y
    const y: number[] = []
    chase.land(0.8)
    for (let i = 0; i < 90; i++) {
      // The wheels skip: three more touches, all of them softer.
      if (again && (i === 4 || i === 9 || i === 15)) chase.land(0.5)
      chase.update(DT, at, turn, v)
      y.push(chase.camera.position.y - rest)
    }
    return y
  }
  const y = low(false)
  assert.deepEqual(low(true), y)
  assert.ok(Math.min(...y) < -0.1, `${Math.min(...y)}`)
  // Down, a little over on the way back, and quiet within a second.
  assert.ok(Math.max(...y) < -Math.min(...y) * 0.2)
  assert.ok(y.slice(60).every((d) => Math.abs(d) < 0.003))
})

test('a kerb is felt, exactly where it is painted', () => {
  const terrain = new Terrain(stages.hills)
  const { road } = terrain
  let [found, wrong] = [0, 0]
  for (let i = road.from + 5; i < road.to - 5; i += 3) for (const e of [-1, 0.25, 0.6, 0.95, 2.4]) for (const side of [1, -1]) {
    const lateral = side * (road.half[i] + e)
    const [x, z] = [road.x[i] + Math.cos(road.yaw[i]) * lateral, road.z[i] - Math.sin(road.yaw[i]) * lateral]
    const kerb = onKerb(road, i, x, z)
    // Beyond the line, and still as good as road: that is what a kerb is.
    const real = e > 0 && e < KERB && terrain.surfaceAt(x, z) === 'asphalt'
    if (real) found++
    if (kerb !== real) wrong++
  }
  assert.ok(found > 50 && wrong <= found * 0.02, `${wrong} wrong of ${found}`)
  const [flat, teeth] = [new Shake(), new Shake()]
  for (let i = 0; i < 60; i++) {
    flat.update(DT, on('asphalt', 100), 28, false, 0)
    teeth.update(DT, on('asphalt', 100), 28, false, 2)
  }
  assert.ok(teeth.size > flat.size * 4)
})

test('the same steps make the same pictures, without a single throw of the dice', () => {
  // Three.js numbers its objects with it, once, when they are made.
  const [one, other] = [new ChaseCamera(), new ChaseCamera()]
  const cars = new Map((['asphalt', 'gravel', 'dirt', 'snow'] as const).map((s) => [s, on(s, 110)]))
  const film = (chase: ChaseCamera) => {
    const [at, turn] = [new THREE.Vector3(), new THREE.Quaternion()]
    chase.snap(at, 0)
    const out: number[] = []
    for (let i = 0; i < 400; i++) {
      const s = (['asphalt', 'gravel', 'dirt', 'snow'] as const)[Math.floor(i / 100)]
      if (i % 90 === 50) chase.land(0.4)
      chase.update(DT, at.set(0, 0, i * 0.5), turn, cars.get(s)!)
      out.push(...chase.camera.position.toArray(), ...chase.camera.quaternion.toArray())
    }
    return out
  }
  const { random } = Math
  Math.random = () => assert.fail('dice')
  try {
    assert.deepEqual(film(one), film(other))
  } finally {
    Math.random = random
  }
})
