// The modelled car as a file: light enough, with everything the game asks it for, in the right place.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { boxer, cars } from '../src/config/cars.ts'
import { hasModel } from '../src/render/car-glb.ts'
import { buildCar } from '../src/render/car-model.ts'

const file = new URL('../src/render/models/boxer.glb', import.meta.url)
const bytes = readFileSync(file)
const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
scene.updateMatrixWorld(true)
const parts = new Map<string, { box: THREE.Box3; triangles: number }>()
scene.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return
  const name = [o.name, o.parent!.name].find((n) => /^(body|wheel)_/.test(n))!
  parts.set(name, { box: new THREE.Box3().setFromObject(o), triangles: o.geometry.index!.count / 3 })
})

test('small enough for a phone and a weak laptop', () => {
  assert.ok(statSync(file).size < 150_000)
  let triangles = 0
  for (const [name, p] of parts) triangles += p.triangles * (name.startsWith('wheel') ? 4 : 1)
  assert.ok(triangles < 22_000, `${triangles}`)
  const json = bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString()
  assert.ok(!json.includes('"images"') && !json.includes('"textures"'))
})

test('everything the game asks for is there', () => {
  for (const name of ['body_paint', 'body_trim', 'body_gloss', 'body_lamp', 'body_brake', 'wheel_rim', 'wheel_tyre']) assert.ok(parts.has(name), name)
})

test('it stands on the wheels of the physics, nose first, and is the size of the car', () => {
  const all = new THREE.Box3()
  for (const [name, p] of parts) if (name.startsWith('body')) all.union(p.box)
  const [length, width] = [all.max.z - all.min.z, all.max.x - all.min.x]
  assert.ok(length > 4.2 && length < 4.5 && width > 1.6 && width < 2.1, `${length} x ${width}`)
  assert.ok(Math.abs(all.max.x + all.min.x) < 0.02)
  assert.ok(parts.get('body_lamp')!.box.min.z > 1 && parts.get('body_brake')!.box.max.z < -1)
  const tyre = parts.get('wheel_tyre')!.box
  assert.ok(Math.abs(tyre.max.y - boxer.wheels.radius) < 0.02 && Math.abs(tyre.min.y + boxer.wheels.radius) < 0.02)
})

test('one car has a model, and without a page every car is the one built in code', async () => {
  assert.deepEqual(Object.keys(cars).filter(hasModel), ['boxer'])
  const model = buildCar(boxer, true)
  assert.equal(await model.ready, false)
  assert.equal(model.skin, null)
  assert.equal(model.wheels.length, 4)
})
