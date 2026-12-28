// The modelled cars as files: light enough, with everything the game asks it for, in the right place.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as THREE from 'three'
import { boxer, cars } from '../src/config/cars.ts'
import { hasModel } from '../src/render/car-glb.ts'
import { buildCar } from '../src/render/car-model.ts'

const modelled = Object.keys(cars).filter(hasModel)
const read = async (id: string) => {
  const file = new URL(`../src/render/models/${id}.glb`, import.meta.url)
  const bytes = readFileSync(file)
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
  scene.updateMatrixWorld(true)
  const parts = new Map<string, { box: THREE.Box3; triangles: number }>()
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const name = [o.name, o.parent!.name].find((n) => /^(body|wheel|pop)_/.test(n))!
    parts.set(name, { box: new THREE.Box3().setFromObject(o), triangles: o.geometry.index!.count / 3 })
  })
  return { parts, size: statSync(file).size, json: bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString() }
}
/** Length and width of each, metres: a car that comes out as another car is noticed. */
const sizes: Record<string, [number, number]> = { boxer: [4.35, 1.95], coupe: [4.23, 1.95], crossover: [4.42, 2.18], hatch: [3.99, 2.12], truck: [4.47, 2.13], roadster: [3.82, 1.95] }

for (const id of modelled) {
  const { parts, size, json } = await read(id)
  const cfg = cars[id]
  test(`${id}: small enough for a phone and a weak laptop`, () => {
    assert.ok(size < 150_000, `${size} bytes`)
    let triangles = 0
    for (const [name, p] of parts) triangles += p.triangles * (name.startsWith('wheel') ? 4 : 1)
    assert.ok(triangles < 22_000, `${triangles} triangles`)
    assert.ok(!json.includes('"images"') && !json.includes('"textures"'))
  })
  test(`${id}: everything the game asks for is there`, () => {
    for (const name of ['body_paint', 'body_trim', 'body_gloss', 'body_brake', 'wheel_rim', 'wheel_tyre']) assert.ok(parts.has(name), name)
    // Lamps are in the nose, or they rise out of it.
    assert.ok(parts.has('body_lamp') || (parts.has('pop_lamp') && parts.has('pop_paint')))
  })
  test(`${id}: stands on the wheels of the physics, nose first, and is the size of the car`, () => {
    const all = new THREE.Box3()
    for (const [name, p] of parts) if (name.startsWith('body')) all.union(p.box)
    const [length, width] = [all.max.z - all.min.z, all.max.x - all.min.x]
    assert.ok(Math.abs(length - sizes[id][0]) < 0.12 && Math.abs(width - sizes[id][1]) < 0.12, `${length.toFixed(2)} x ${width.toFixed(2)}`)
    assert.ok(Math.abs(all.max.x + all.min.x) < 0.02)
    // The truck has four more on its roof: ahead of the driver, all the same.
    const lamps = (parts.get('body_lamp') ?? parts.get('pop_lamp')!).box
    assert.ok(lamps.max.z > 1 && lamps.min.z > 0 && parts.get('body_brake')!.box.max.z < -1)
    const tyre = parts.get('wheel_tyre')!.box
    assert.ok(Math.abs(tyre.max.y - cfg.wheels.radius) < 0.025 && Math.abs(tyre.min.y + cfg.wheels.radius) < 0.025, `${tyre.max.y}`)
  })
}

test('the bike keeps its shape, and without a page every car is the one built in code', async () => {
  assert.ok(!hasModel('bike'))
  const model = buildCar(boxer, true)
  assert.equal(await model.ready, false)
  assert.equal(model.skin, null)
  assert.equal(model.wheels.length, 4)
})
