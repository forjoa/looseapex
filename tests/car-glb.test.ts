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
  return { scene, parts, size: statSync(file).size, json: bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString() }
}
/** Length and width of each, metres: a car that comes out as another car is noticed. */
const sizes: Record<string, [number, number]> = { boxer: [4.26, 1.95], coupe: [4.26, 1.78], crossover: [4.39, 2.09], hatch: [4.04, 2.04], truck: [4.4, 2.26], roadster: [3.85, 1.73], six: [4.56, 2.05], rotary: [4.07, 1.83], fastback: [3.99, 2.02], tourer: [4.29, 1.99], saloon: [4.67, 2.08], pocket: [3.92, 2.02], sedan: [4.46, 1.94], hyper: [4.52, 2.26] }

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
    const lamps = (parts.get('body_lamp') ?? parts.get('pop_lamp')!).box
    assert.ok(lamps.max.z > 1 && lamps.min.z > 0 && parts.get('body_brake')!.box.max.z < -1)
    const tyre = parts.get('wheel_tyre')!.box
    // The real car's own size. Never bigger than what the physics rolls on, and the game hangs the axle as much lower.
    const sink = cfg.wheels.radius - tyre.max.y
    assert.ok(sink > 0 && sink < 0.04 && Math.abs(tyre.max.y + tyre.min.y) < 0.004, `${tyre.max.y}`)
  })
}

test('the bike keeps its shape, and without a page every car is the one built in code', async () => {
  assert.ok(!hasModel('bike'))
  const model = buildCar(boxer, true)
  assert.equal(await model.ready, false)
  assert.equal(model.skin, null)
  assert.equal(model.wheels.length, 4)
})

test('the truck stands so high that its wheels are seen from behind: nothing shows through them, and no tread is inside out', async () => {
  const { scene } = await read('truck')
  const wheel: THREE.Mesh[] = []
  scene.traverse((o) => o instanceof THREE.Mesh && [o.name, o.parent!.name].some((n) => n.startsWith('wheel_')) && wheel.push(o))
  // As the game draws it: only the side of a surface that faces the camera.
  for (const m of wheel) m.material = new THREE.MeshBasicMaterial({ side: THREE.FrontSide })
  const look = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Raycaster(from, to.clone().sub(from).normalize()).intersectObjects(wheel)[0]
  for (let i = 0; i < 24; i++) for (const r of [0.03, 0.09, 0.16, 0.21, 0.25, 0.3, 0.4]) {
    const a = ((i + 0.3) / 24) * Math.PI * 2
    const at = new THREE.Vector3(0, Math.cos(a) * r, Math.sin(a) * r)
    const hit = look(at.clone().setX(-1), at)
    assert.ok(hit && hit.point.x < 0, `through the wheel at ${r} m from its middle`)
  }
  // Both halves of the tread have blocks that stand out of the tyre, all the way round.
  for (const side of [1, -1]) {
    let blocks = 0
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * Math.PI * 2
      const out = new THREE.Vector3(side * 0.1, Math.cos(a), Math.sin(a))
      const { point } = look(out, new THREE.Vector3(side * 0.1, 0, 0))
      if (Math.hypot(point.y, point.z) > 0.44) blocks++
    }
    assert.ok(blocks > 60 && blocks < 150, `${blocks} of 180 on side ${side}`)
  }
})
