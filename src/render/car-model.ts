import * as THREE from 'three'
import { rideHeight, type CarConfig } from '../config/car.ts'
import { palette as P } from '../config/palette.ts'
import { BikeParts, bikeShape, bikeWheel } from './bike-model.ts'
import { dress, type Skin } from './car-glb.ts'
import type { Rims } from '../rims.ts'
import { boxerShape } from './boxer-model.ts'
import { coupeShape } from './coupe-model.ts'
import { crossoverShape } from './crossover-model.ts'
import { hatchShape } from './hatch-model.ts'
import { roadsterShape } from './roadster-model.ts'
import { fastbackShape, hyperShape, pocketShape, rotaryShape, saloonShape, sedanShape, sixShape, tourerShape } from './sketch-model.ts'
import { truckShape } from './truck-model.ts'
import { box, merge, tint } from './geo.ts'

// Builds any of the cars in code: nothing to download, no licensed shape, no badge. What each one
// looks like is in its own file; here are the wheels, the lights and the paint they share.

export interface CarModel {
  root: THREE.Group
  /** Turns about the line where the tyres touch the ground, see leanTo. Two wheels only. */
  lean: THREE.Group | null
  material: THREE.Material
  /** Always four: on two wheels the right-hand pair is empty. */
  wheels: THREE.Group[]
  brakeLights: THREE.MeshBasicMaterial | null
  /** Pop-up lamps: at 0 they are up, at `drop` below it asleep. */
  pops: { group: THREE.Group; drop: number } | null
  /** Fork, swingarm, bars and whoever holds them. */
  bike: BikeParts | null
  shell: THREE.Mesh
  /** Where things that ride along belong: the body, leaning if it leans. */
  body: THREE.Group
  /** The sprung coachwork: everything but the wheels. It rolls and pitches on its suspension. */
  coach: THREE.Group
  /** Lamp glow, front pair and brake pair. Lit from CarView. */
  glow: { front: THREE.SpriteMaterial; brake: THREE.SpriteMaterial } | null
  /** Modelled outside and inside, once they have come. Until then, and without them, there is the shell. */
  skin: Skin | null
  /** The glass of modelled headlamps: brighter when they are lit. */
  lamp: THREE.MeshStandardMaterial | null
  /** The paint of a modelled car. */
  coat: THREE.MeshPhysicalMaterial | null
  /** Windows and lamp covers of a modelled car. */
  panes: THREE.MeshStandardMaterial | null
  /** Settled either way: nothing about this car changes any more. */
  ready: Promise<boolean>
}

function numberPlate(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = P.roof
  g.fillRect(0, 0, 64, 64)
  g.fillStyle = P.cladding
  g.font = 'italic 900 52px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 31, 35)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export type Add = (color: string, ...g: THREE.BufferGeometry[]) => void

export type WheelStyle = 'twotone' | 'gold' | 'cover' | 'eight' | 'bead' | 'black' | 'silver'

/** What differs from car to car. Wheels, lights and materials are shared. */
export interface CarShape {
  /** The colour a new coat of paint replaces, and its darker sister. */
  coat: [string, string?]
  body(add: Add, cfg: CarConfig): void
  /** Lit lamp glass, already tinted. */
  lamps(): THREE.BufferGeometry[]
  tail: { x: number; y: number; z: number; w: number; h: number }
  /** Start number on the doors. Cars without one are just cars. */
  plate: { x: number; y: number; z: number; size: number; number: string } | null
  wheel?: WheelStyle
  /** Rally mudflaps behind every wheel. */
  flaps?: boolean
  /** Where the headlamps sit, for their glow. */
  nose?: { x: number; y: number; z: number }
  /** Lamps that sleep under the bonnet, and how far they sink into it. */
  pops?: { drop: number; lids(add: Add): void; lamps(): THREE.BufferGeometry[] }
  wheelY: number
}

const shapes: Record<string, CarShape> = { crossover: crossoverShape, boxer: boxerShape, hatch: hatchShape, coupe: coupeShape, roadster: roadsterShape, truck: truckShape, bike: bikeShape, six: sixShape, rotary: rotaryShape, fastback: fastbackShape, tourer: tourerShape, saloon: saloonShape, pocket: pocketShape, sedan: sedanShape, hyper: hyperShape }

export function buildCar(cfg: CarConfig, ghost = false, paint: string | null = null, rims: Rims = {}): CarModel {
  const shape = shapes[cfg.id]
  const [main, dark] = shape.coat
  const deep = paint && `#${new THREE.Color(paint).multiplyScalar(0.42).getHexString()}`
  const coat = (c: string) => (paint && deep ? (c === main ? paint : c === dark ? deep : c) : c)
  const parts: THREE.BufferGeometry[] = []
  shape.body((color, ...g) => g.forEach((x) => parts.push(tint(x, coat(color)))), cfg)
  const { frontZ, rearZ } = cfg.wheels

  const root = new THREE.Group()
  let body = root
  let lean: THREE.Group | null = null
  if (cfg.leans) {
    const height = rideHeight(cfg)
    lean = new THREE.Group()
    lean.position.y = -height
    body = new THREE.Group()
    body.position.y = height
    lean.add(body)
    root.add(lean)
  }
  const wheels: THREE.Group[] = []
  const bodyMat = ghost
    ? new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.28, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.35, envMapIntensity: 0.3 })
  const coach = new THREE.Group()
  body.add(coach)
  const shell = new THREE.Mesh(merge(parts), bodyMat)
  shell.castShadow = !ghost
  coach.add(shell)
  let pops: CarModel['pops'] = null
  if (shape.pops) {
    const lids: THREE.BufferGeometry[] = []
    shape.pops.lids((color, ...g) => g.forEach((x) => lids.push(tint(x, coat(color)))))
    const group = new THREE.Group()
    group.add(new THREE.Mesh(merge(lids), bodyMat))
    if (!ghost) group.add(new THREE.Mesh(merge(shape.pops.lamps()), new THREE.MeshBasicMaterial({ vertexColors: true })))
    group.position.y = -shape.pops.drop
    coach.add(group)
    pops = { group, drop: shape.pops.drop }
  }

  let brakeLights: THREE.MeshBasicMaterial | null = null
  if (!ghost) {
    const lit = shape.lamps()
    if (lit.length) coach.add(new THREE.Mesh(merge(lit), new THREE.MeshBasicMaterial({ vertexColors: true })))

    brakeLights = new THREE.MeshBasicMaterial({ color: '#7a1010' })
    const tail = merge([1, -1].map((s) => tint(box(shape.tail.w, shape.tail.h, 0.06, s * shape.tail.x, shape.tail.y, shape.tail.z), '#fff')))
    coach.add(new THREE.Mesh(tail, brakeLights))

    const { plate: door } = shape
    const plateMat = door && new THREE.MeshLambertMaterial({ map: numberPlate(door.number) })
    if (door && plateMat) for (const s of [1, -1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(door.size, door.size * 0.8), plateMat)
      plate.position.set(s * door.x, door.y, door.z)
      plate.rotation.y = (s * Math.PI) / 2
      coach.add(plate)
    }
  }

  let glow: CarModel['glow'] = null
  if (!ghost && !lean) {
    if (shape.flaps) {
      const flaps: THREE.BufferGeometry[] = []
      for (const cz of [frontZ, rearZ]) for (const side of [1, -1])
        flaps.push(tint(box(0.28, 0.28, 0.03, side * cfg.wheels.halfTrack, shape.wheelY - cfg.wheels.radius + 0.16, cz - cfg.wheels.radius - 0.09, -0.12), '#101014'))
      coach.add(new THREE.Mesh(merge(flaps), bodyMat))
    }
    const halo = (color: string) => new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    glow = { front: halo('#ffedb8'), brake: halo('#ff2a18') }
    const nose = shape.nose ?? { x: shape.tail.x, y: shape.tail.y, z: 2.05 }
    for (const side of [1, -1]) {
      const f = new THREE.Sprite(glow.front)
      f.position.set(side * nose.x, nose.y, nose.z + 0.06)
      f.scale.setScalar(0.55)
      coach.add(f)
      const b = new THREE.Sprite(glow.brake)
      b.position.set(side * shape.tail.x, shape.tail.y, shape.tail.z - 0.06)
      b.scale.setScalar(0.5)
      coach.add(b)
    }
  }
  if (!ghost && !lean) body.add(belly(cfg, shape.wheelY))
  const wheelGeo = lean ? bikeWheel(cfg.wheels.radius, 0.072) : buildWheel(cfg.wheels.radius, shape.wheel)
  for (let i = 0; i < 4; i++) {
    const pivot = new THREE.Group()
    const wheel = new THREE.Mesh(wheelGeo, bodyMat)
    if (i % 2 === 1) wheel.rotation.y = Math.PI
    wheel.castShadow = !ghost
    const spinner = new THREE.Group()
    if (!lean || i % 2 === 0) spinner.add(wheel)
    pivot.add(spinner)
    const side = lean ? 0 : i % 2 === 0 ? 1 : -1
    pivot.position.set(side * cfg.wheels.halfTrack, shape.wheelY, i < 2 ? frontZ : rearZ)
    body.add(pivot)
    wheels.push(pivot)
  }
  const bike = lean && new BikeParts(cfg, body, wheels, bodyMat, paint, ghost)
  const car: CarModel = { root, lean, material: bodyMat, wheels, brakeLights, pops, bike, shell, body, coach, glow, skin: null, lamp: null, coat: null, panes: null, ready: Promise.resolve(false) }
  if (!ghost) car.ready = dress(car, cfg, paint, rims)
  return car
}

/** Only there while there are shadow maps: see View.setShadows. */
export const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
/**
 * What is between the wheels of a real car: engine, floor, seats. These shells have open arches and
 * no floor, and low sun shone right through them: a bright patch in the middle of the shadow. A
 * box that nobody sees and that only casts one.
 */
function belly({ wheels: { frontZ, rearZ, halfTrack, radius } }: CarConfig, y: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2 * (halfTrack - 0.16), radius * 1.15, frontZ - rearZ + 2 * radius + 0.5), unseen)
  mesh.position.set(0, y + radius * 0.325, (frontZ + rearZ) / 2)
  mesh.castShadow = true
  return mesh
}

let haloTex: THREE.CanvasTexture | null = null
/** A soft round falloff, drawn once and shared by every lamp. */
function glowTexture() {
  if (haloTex) return haloTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.4, 'rgba(255,255,255,0.35)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return (haloTex = new THREE.CanvasTexture(c))
}

/** Lays a bike over: about its tyres on the ground, about itself in the air. */
export function leanTo({ lean, body }: CarModel, cfg: CarConfig, angle: number, air = 0) {
  if (!lean) return
  const height = rideHeight(cfg) * (1 - air)
  lean.position.y = -height
  body.position.y = height
  lean.rotation.z = -angle
}

/** Axle along X, outer face towards +X. */
function buildWheel(r: number, style?: WheelStyle) {
  const w = r > 0.42 ? 0.17 : 0.13
  // Thin tyres on the road cars, fat ones on the truck.
  const rim = style === 'bead' ? 0.6 : 0.7
  const profile = [
    [r * (rim - 0.02), -w],
    [r * 0.93, -w],
    [r, -w * 0.7],
    [r, w * 0.7],
    [r * 0.93, w],
    [r * (rim + 0.02), w],
    [r * (rim - 0.02), w * 0.5],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const parts = [tint(new THREE.LatheGeometry(profile, 18).rotateZ(-Math.PI / 2), P.tyre)]
  const add = (color: string, ...g: THREE.BufferGeometry[]) => g.forEach((x) => parts.push(tint(x, color)))
  const plate = (radius: number, x: number, wide = 0.05, n = 18) => new THREE.CylinderGeometry(radius, radius, wide, n).rotateZ(Math.PI / 2).translate(x, 0, 0)
  const lip = (thick = 0.014) => new THREE.TorusGeometry(r * (rim - 0.01), thick, 4, 22).rotateY(Math.PI / 2).translate(w * 0.72, 0, 0)
  /** n spokes from the hub to the rim, tilted by `lean` to make a V of two. */
  const spokes = (n: number, wide: number, x: number, thick = 0.04, lean = 0, turn = 0) =>
    Array.from({ length: n }, (_, i) => box(thick, r * (rim - 0.06), wide, x, r * (rim / 2), 0, lean).rotateX(((i + turn) / n) * Math.PI * 2))

  add('#1b1b20', plate(r * rim, 0))
  // Brake disc and caliper behind the spokes, a raised sidewall ring, tread blocks on the shoulder.
  add('#9aa0a8', plate(r * 0.42, 0.028, 0.024, 20))
  add('#b02020', box(0.05, r * 0.3, 0.09, 0.035, r * 0.3, -r * 0.18))
  add('#2e2e34', new THREE.TorusGeometry(r * 0.88, 0.012, 4, 24).rotateY(Math.PI / 2).translate(w * 0.92, 0, 0))
  add('#232329', ...Array.from({ length: 20 }, (_, i) => box(w * 1.5, 0.028, 0.07, 0, r - 0.004, 0, i % 2 ? 0.35 : -0.35).rotateX((i / 20) * Math.PI * 2)))
  if (style === 'twotone') {
    // Five black spokes, each with a bright V cut into its face, inside a bright lip.
    add('#d9dde3', lip(0.012), ...spokes(5, 0.026, 0.101, 0.012, 0.13, 0.055), ...spokes(5, 0.026, 0.101, 0.012, -0.13, -0.055))
    add('#17171b', ...spokes(5, 0.12, 0.07, 0.05), plate(0.055, 0.09, 0.05, 8))
  } else if (style === 'gold') {
    add('#c79a35', lip(0.016), ...spokes(6, 0.032, 0.085, 0.045, 0.12, 0.05), ...spokes(6, 0.032, 0.085, 0.045, -0.12, -0.05), plate(0.06, 0.088, 0.05, 10))
  } else if (style === 'cover') {
    // A plastic cover over a steel wheel: a dish with seven windows.
    add('#b4b8be', plate(r * (rim - 0.02), 0.075, 0.035))
    add('#2b2b31', ...Array.from({ length: 7 }, (_, i) => box(0.02, 0.05, 0.05, 0.086, r * 0.5, 0).rotateX((i / 7) * Math.PI * 2)), plate(0.022, 0.09, 0.02, 8))
    add('#c9cdd2', plate(0.07, 0.085, 0.03, 10))
  } else if (style === 'eight') {
    // Eight straight spokes in dark metal, polished at the edge.
    add('#d4d7dc', lip(0.022))
    add('#5a5c64', ...spokes(8, 0.04, 0.07, 0.05), plate(0.06, 0.08, 0.05, 10))
  } else if (style === 'bead') {
    // Steel with a ring bolted on to hold the tyre.
    add('#8d8f96', lip(0.024))
    add('#4a4a52', ...spokes(8, 0.075, 0.09, 0.04), plate(0.085, 0.12, 0.06, 8))
    add('#d9d4c8', ...Array.from({ length: 12 }, (_, i) => box(0.02, 0.022, 0.022, w * 0.72 + 0.022, r * (rim - 0.01), 0).rotateX((i / 12) * Math.PI * 2)))
  } else if (style === 'black') {
    // Five gloss-black spokes, the crossover as its owner wants it left.
    add('#101014', lip(0.014), ...spokes(5, 0.11, 0.075, 0.05), plate(0.06, 0.09, 0.05, 10))
    add('#3a3d44', plate(0.028, 0.1, 0.03, 8))
  } else if (style === 'silver') {
    // Five plain silver spokes, small car, no drama.
    add('#d9dde3', lip(0.014), ...spokes(5, 0.07, 0.08, 0.045), plate(0.055, 0.09, 0.05, 10))
  } else add(P.rim, ...spokes(5, 0.085, 0.085, 0.05), plate(0.065, 0.09, 0.08, 8))
  return merge(parts)
}
