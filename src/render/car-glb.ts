import * as THREE from 'three'
import { lit, sunSpot } from './look.ts'
import type { CarConfig } from '../config/car.ts'
import type { CarModel } from './car-model.ts'
import type { Rims } from '../rims.ts'
import { rimCoats } from '../config/economy.ts'

// Cars modelled in Blender. The car built in code is there from the first picture; this one is
// fetched afterwards, only for the car in use, and takes its place. If it does not come, nothing is missing.

interface Source {
  url: string
  /** What the paint shop paints over. */
  factory: string
  /** Metres the wheels sit further in than the tracks of the physics. */
  tuck: number
  nose: THREE.Vector3Tuple
  tail: THREE.Vector3Tuple
  /** From the seat: what lies further forward than this is still in sight, and what lies further out. */
  bonnet: number
  flank: number
  /** Lamps that rise are modelled risen: how far they sink into the bonnet. */
  drop?: number
}
const sources: Record<string, Source> = {
  crossover: { url: new URL('./models/crossover.glb', import.meta.url).href, factory: '#f3f3f1', tuck: 0.039, nose: [0.62, 0.05, 2.08], tail: [0.695, 0.28, -1.9], bonnet: 1.0, flank: 0.86 },
  hatch: { url: new URL('./models/hatch.glb', import.meta.url).href, factory: '#8d939a', tuck: 0.064, nose: [0.57, 0.14, 1.99], tail: [0.69, 0.37, -1.73], bonnet: 0.95, flank: 0.84 },
  coupe: { url: new URL('./models/coupe.glb', import.meta.url).href, factory: '#f1f1ec', tuck: 0.075, nose: [0.449, 0.1, 1.9], tail: [0.39, 0.13, -2.1], bonnet: 0.72, flank: 0.79, drop: 0.135 },
  truck: { url: new URL('./models/truck.glb', import.meta.url).href, factory: '#f1f1ee', tuck: -0.011, nose: [0.66, 0.17, 2.18], tail: [0.85, 0.075, -2.11], bonnet: 1.02, flank: 0.88 },
  roadster: { url: new URL('./models/roadster.glb', import.meta.url).href, factory: '#b30f16', tuck: 0.088, nose: [0.48, 0.08, 1.72], tail: [0.395, 0.04, -1.86], bonnet: 0.5, flank: 0.7, drop: 0.13 },
  boxer: { url: new URL('./models/boxer.glb', import.meta.url).href, factory: '#0a3fa8', tuck: 0.082, nose: [0.52, -0.04, 2.12], tail: [0.555, 0.09, -2.05], bonnet: 0.88, flank: 0.78 },
  six: { url: new URL('./models/six.glb', import.meta.url).href, factory: '#1c47b8', tuck: 0.073, nose: [0.56, 0.06, 2.16], tail: [0.6, 0.17, -2.2], bonnet: 0.92, flank: 0.79 },
  rotary: { url: new URL('./models/rotary.glb', import.meta.url).href, factory: '#e8b407', tuck: 0.068, nose: [0.58, 0.03, 1.84], tail: [0.52, 0.08, -2.1], bonnet: 0.72, flank: 0.78, drop: 0.13 },
  fastback: { url: new URL('./models/fastback.glb', import.meta.url).href, factory: '#f1f2f2', tuck: 0.061, nose: [0.66, 0.05, 1.74], tail: [0.62, 0.2, -1.9], bonnet: 0.85, flank: 0.8 },
  tourer: { url: new URL('./models/tourer.glb', import.meta.url).href, factory: '#d14a0a', tuck: 0.065, nose: [0.5, -0.02, 1.92], tail: [0.5, 0.13, -2.12], bonnet: 0.85, flank: 0.79 },
  saloon: { url: new URL('./models/saloon.glb', import.meta.url).href, factory: '#a3a8ad', tuck: 0.078, nose: [0.55, 0.02, 2.08], tail: [0.6, 0.08, -2.44], bonnet: 0.9, flank: 0.79 },
  pocket: { url: new URL('./models/pocket.glb', import.meta.url).href, factory: '#c3151b', tuck: 0.049, nose: [0.58, 0.15, 1.87], tail: [0.62, 0.4, -1.67], bonnet: 1.0, flank: 0.84 },
  sedan: { url: new URL('./models/sedan.glb', import.meta.url).href, factory: '#8fa9b8', tuck: 0.045, nose: [0.53, 0.035, 1.96], tail: [0.5, 0.13, -2.32], bonnet: 0.88, flank: 0.79 },
  hyper: { url: new URL('./models/hyper.glb', import.meta.url).href, factory: '#1673c9', tuck: 0.02, nose: [0.66, -0.04, 2.01], tail: [0.5, -0.02, -2.23], bonnet: 0.8, flank: 0.86 },
}
/** One of the two kinds of picture a car is in. */
export interface Skin {
  outside: THREE.Object3D[]
  inside: THREE.Object3D[]
}
type Parts = Record<string, THREE.BufferGeometry>

const fetched = new Map<string, Promise<Parts>>()
/** The loader and its decoder are a download of their own, and only for whoever needs them. */
async function parts(id: string): Promise<Parts> {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')])
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(sources[id].url)
  scene.updateMatrixWorld(true)
  const out: Parts = {}
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    // Packed as small whole numbers: spelled out once, here, so that everything after it is metres.
    // The packer hangs every mesh under a node of its own, and that one has the name.
    const name = [o.name, o.parent!.name].find((n) => /^(body|wheel|pop)_/.test(n))
    if (name) out[name] = plain(o.geometry, o.matrixWorld)
  })
  for (const need of ['body_paint', 'body_trim', 'body_gloss', 'wheel_rim', 'wheel_tyre']) if (!out[need]) throw new Error(`no ${need} in ${id}`)
  // One mesh and one material for all that is not paint: a wheel is one call, as it was before.
  const solid = (['trim', 'satin', 'gloss', 'rim'] as const).filter((k) => out[`body_${k}`])
  out.body_parts = together(solid.map((k) => out[`body_${k}`]), solid)
  out.wheel_parts = together([out.wheel_tyre, out.wheel_rim], ['trim', 'rim'])
  if (out.body_glass) out.body_panes = together([out.body_glass, ...(out.body_clear ? [out.body_clear] : [])], ['glass', 'clear'])
  if (out.pop_trim) out.pop_parts = together([out.pop_trim, out.pop_gloss], ['trim', 'gloss'])
  for (const done of ['body_trim', 'body_satin', 'body_gloss', 'body_rim', 'body_glass', 'body_clear', 'wheel_tyre', 'wheel_rim', 'pop_trim', 'pop_gloss']) delete out[done]
  for (const g of Object.values(out)) pack(g)
  return out
}

/** How rough, and how much of a metal. For panes: how much they hide, and how much of that is tint. */
const finishes = { trim: [0.85, 0], satin: [0.42, 0], gloss: [0.07, 0.1], rim: [0.3, 0.75], glass: [0.62, 1], clear: [0.1, 0] } as const
function together(list: THREE.BufferGeometry[], looks: (keyof typeof finishes)[]) {
  const count = list.reduce((n, g) => n + g.getAttribute('position').count, 0)
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'color']) {
    const flat = new Float32Array(count * 3)
    let at = 0
    for (const g of list) {
      flat.set(g.getAttribute(name).array, at)
      at += g.getAttribute(name).count * 3
    }
    out.setAttribute(name, new THREE.BufferAttribute(flat, 3))
  }
  const finish = new Float32Array(count * 2)
  const index: number[] = []
  let from = 0
  for (const [i, g] of list.entries()) {
    const n = g.getAttribute('position').count
    for (let k = from; k < from + n; k++) finish.set(finishes[looks[i]], k * 2)
    for (const k of g.index!.array) index.push(k + from)
    from += n
  }
  out.setAttribute('finish', new THREE.BufferAttribute(finish, 2))
  out.setIndex(index)
  return out
}
/** The sun in the paint, on top of what three.js works out: also where there is no lacquer to answer it. */
const sunny = (s: { uniforms: Record<string, THREE.IUniform>; fragmentShader: string }) => {
  s.uniforms.sunGlint = lit.glint
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float sunGlint;').replace('#include <opaque_fragment>', `${sunSpot}\n#include <opaque_fragment>`)
}
function lacquer(color: string) {
  const m = new THREE.MeshPhysicalMaterial({ color, vertexColors: true, metalness: 0.5, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.9 })
  m.onBeforeCompile = sunny
  return m
}
/** Glass, chrome, gold, rubber and plastic at once: what each spot is made of comes with its vertices. */
function mixed() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 2.2 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFinish;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
  }
  return m
}
/**
 * Windows and lamp covers, one mesh for all of them: dark or clear, and the flatter one looks at them
 * the more they mirror. Laid over the finished car, so that nothing behind them has to be sorted.
 */
function panes() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 2.6 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 finish;\nuniform float opacity;\nvarying vec2 vFinish;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;')
      // Shut windows, and lamps without a cover: nothing clear is drawn where nothing is laid over anything.
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (opacity == 1.0 && finish.y < 0.5) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vec3(0.75, 0.8, 0.84), vec3(0.022, 0.03, 0.036), vFinish.y);')
      .replace('#include <opaque_fragment>', `float facing = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
        float mirrored = 0.07 + 0.75 * pow(1.0 - facing, 4.0);
        // Weak machines get them closed: opaque, and as dark as they are with a cabin behind them.
        diffuseColor.a = opacity < 1.0 ? clamp(vFinish.x + mirrored, 0.0, 1.0) : 1.0;
        #include <opaque_fragment>`)
    sunny(s)
  }
  m.opacity = 0.99
  return m
}
function plain(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'color']) {
    const a = g.getAttribute(name)
    // The packer leaves out what is white all over.
    const flat = new Float32Array(g.getAttribute('position').count * 3).fill(1)
    if (a) for (let i = 0; i < a.count; i++) flat.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3)
    out.setAttribute(name, new THREE.BufferAttribute(flat, 3))
  }
  out.setIndex(g.index)
  return out.applyMatrix4(m)
}

/** The triangles somebody in the seat can see: bonnet, wings, mirrors, and nothing of the cabin. */
function ahead(g: THREE.BufferGeometry, { bonnet, flank }: Source) {
  const p = g.getAttribute('position')
  const from = g.index!.array
  const keep: number[] = []
  for (let i = 0; i < from.length; i += 3) {
    let [x, z] = [0, 0]
    for (let k = 0; k < 3; k++) {
      x += p.getX(from[i + k]) / 3
      z += p.getZ(from[i + k]) / 3
    }
    if (z > bonnet || (z > 0.4 && Math.abs(x) > flank)) keep.push(from[i], from[i + 1], from[i + 2])
  }
  // The same points, other triangles: nothing goes to the graphics card twice.
  const out = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a)
  out.setIndex(keep)
  return out
}
/** Back to small numbers for the graphics card, once everything is where it belongs: less to read for every point. */
function pack(g: THREE.BufferGeometry) {
  const { normal, color, finish } = g.attributes
  const n = normal.count
  // In fours, because that is how they are read.
  const small = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, to: Int16Array | Uint8Array, most: number) => {
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) to[i * 4 + k] = k < a.itemSize ? Math.round(a.getComponent(i, k) * most) : most
    return new THREE.BufferAttribute(to, 4, true)
  }
  g.setAttribute('normal', small(normal, new Int16Array(n * 4), 32767))
  g.setAttribute('color', small(color, new Uint8Array(n * 4), 255))
  if (finish) g.setAttribute('finish', small(finish, new Uint8Array(n * 4), 255))
  g.computeBoundingSphere()
}

const load = (id: string) => {
  if (!fetched.has(id)) fetched.set(id, parts(id))
  return fetched.get(id)!.catch((e: unknown) => {
    fetched.delete(id)
    throw e
  })
}

const coated = new Map<string, THREE.BufferGeometry>()
/** The same wheel with its metal in another colour. Shade and edges stay, because only the hue is laid over them. */
function recoat(id: string, wheel: THREE.BufferGeometry, coat: string): THREE.BufferGeometry {
  const key = `${id} ${coat}`
  const known = coated.get(key)
  if (known) return known
  const { finish, color } = wheel.attributes
  const metal = (i: number) => Math.abs(finish.getY(i) - finishes.rim[1]) < 0.02
  const light = (i: number) => Math.max(color.getX(i), color.getY(i), color.getZ(i))
  let most = 0.01
  for (let i = 0; i < color.count; i++) if (metal(i)) most = Math.max(most, light(i))
  const to = new THREE.Color(rimCoats[coat].color)
  const flat = new Uint8Array(color.array)
  for (let i = 0; i < color.count; i++) {
    if (!metal(i)) continue
    const shade = (light(i) / most) * 255
    flat.set([to.r * shade, to.g * shade, to.b * shade], i * 4)
  }
  const out = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(wheel.attributes)) out.setAttribute(name, a)
  out.setAttribute('color', new THREE.BufferAttribute(flat, 4, true))
  out.setIndex(wheel.index)
  coated.set(key, out)
  return out
}

export const hasModel = (id: string) => id in sources

/** Puts the modelled car on in place of the one built in code. Resolves when it is on, or when it is not going to be. */
export async function dress(car: CarModel, cfg: CarConfig, paint: string | null, rims: Rims = {}): Promise<boolean> {
  // Tests build cars too, and have nowhere to show them.
  if (!hasModel(cfg.id) || typeof document === 'undefined') return false
  const source = sources[cfg.id]
  const from = rims.from && hasModel(rims.from) ? rims.from : cfg.id
  let p: Parts
  let wheel: THREE.BufferGeometry
  try {
    // Somebody else's wheels are a download more. If they do not come, it keeps its own.
    const other = from === cfg.id ? null : load(from).catch(() => null)
    p = await load(cfg.id)
    const theirs = (await other)?.wheel_parts
    wheel = theirs ?? p.wheel_parts
    if (rims.coat && Object.hasOwn(rimCoats, rims.coat)) wheel = recoat(theirs ? from : cfg.id, wheel, rims.coat)
  } catch (e) {
    console.info('the modelled car did not come, the one built in code stays', e)
    return false
  }
  const { coach, wheels, glow, brakeLights } = car
  // Dark corners are in the colours of the vertices: no textures, nothing more to fetch.
  const looks: Record<string, THREE.Material> = {
    paint: lacquer(paint ?? source.factory),
    parts: mixed(),
    panes: panes(),
    lamp: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: '#fff0c8', emissiveIntensity: 0.12, envMapIntensity: 1.5 }),
    brake: brakeLights!,
  }
  const mesh = (g: THREE.BufferGeometry, look: string, shadow = look === 'paint') => {
    const m = new THREE.Mesh(g, looks[look])
    // Near things first, as View does with the car it is given.
    m.renderOrder = look === 'panes' ? 1 : -4
    m.castShadow = shadow
    return m
  }
  const skin: Skin = { outside: [], inside: [] }
  // The coach keeps what is not its shell: the glow of the lamps, and the cockpit once there is one.
  for (const old of [...coach.children]) if (old instanceof THREE.Mesh) old.removeFromParent()
  if (car.pops) {
    // They go on from where the others were.
    const { group } = car.pops
    group.clear()
    for (const [name, g] of Object.entries(p)) if (name.startsWith('pop_')) group.add(mesh(g, name.slice(4)))
    group.position.y *= source.drop! / car.pops.drop
    car.pops.drop = source.drop!
  }
  for (const [name, g] of Object.entries(p)) {
    const [where, look] = name.split('_')
    if (where !== 'body') continue
    const [out, seat] = [mesh(g, look), mesh(ahead(g, source), look)]
    seat.visible = false
    skin.outside.push(out)
    if (seat.geometry.index!.count) skin.inside.push(seat)
  }
  coach.add(...skin.outside, ...skin.inside)
  // A tyre as big as that car's own. The physics may roll on a bigger one: then the axle hangs lower, and it still stands on the ground.
  p.wheel_parts.computeBoundingBox()
  const own = p.wheel_parts.boundingBox!
  const sink = cfg.wheels.radius - own.max.y
  // Any wheel is made as big as the one it replaces, and its face stands where that one's stood: it fits every arch.
  wheel.computeBoundingBox()
  const size = own.max.y / wheel.boundingBox!.max.y
  const face = own.max.x - wheel.boundingBox!.max.x * size
  for (const [i, pivot] of wheels.entries()) {
    const spinner = pivot.children[0]
    spinner.position.y = -sink
    spinner.clear()
    const side = i % 2 ? -1 : 1
    const m = mesh(wheel, 'parts', true)
    m.scale.setScalar(size)
    if (side < 0) m.rotation.y = Math.PI
    m.position.x = side * (face - source.tuck)
    spinner.add(m)
  }
  const lamps = coach.children.filter((c) => c instanceof THREE.Sprite)
  for (const [i, s] of lamps.entries()) {
    const [x, y, z] = i % 2 ? source.tail : source.nose
    s.position.set((i < 2 ? 1 : -1) * x, y, z)
  }
  car.lamp = looks.lamp as THREE.MeshStandardMaterial
  car.coat = looks.paint as THREE.MeshPhysicalMaterial
  car.panes = looks.panes as THREE.MeshStandardMaterial
  car.skin = skin
  if (glow) glow.front.needsUpdate = true
  return true
}
