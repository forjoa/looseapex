import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { palette as P } from '../config/palette.ts'
import { bikeFork, bikeShape, bikeWheel } from './bike-model.ts'
import { boxerShape } from './boxer-model.ts'
import { coupeShape } from './coupe-model.ts'
import { hatchShape } from './hatch-model.ts'
import { truckShape } from './truck-model.ts'
import { beam, box, loft, merge, ring, tint } from './geo.ts'

// Original low-poly awd crossover, built in code: no download, no licensed shape.
// Body origin matches the physics body; the ground is about 0.70 m below it.

const WHEEL_Y = -0.33
const ARCH_R = 0.47

function hull(cfg: CarConfig) {
  const { frontZ, rearZ } = cfg.wheels
  const stations: THREE.Vector3Tuple[][] = []
  const arch = (cz: number) =>
    [1, 0.72, 0.3, -0.3, -0.72, -1].map((k): [number, number] => {
      const dz = k * ARCH_R
      return [cz + dz, WHEEL_Y + Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dz * dz))]
    })
  const sill = -0.3
  const lerp = THREE.MathUtils.lerp
  const topAt = (z: number) =>
    z > 1.95 ? 0.2 : z > 0.95 ? lerp(0.4, 0.27, (z - 0.95) / 1) : z > -1.75 ? 0.4 : 0.36
  const add = (z: number, bottom: number) => {
    const nose = THREE.MathUtils.smoothstep(z, 1.3, 2.06)
    const tail = THREE.MathUtils.smoothstep(-z, 1.5, 2.02)
    const w = 0.9 - nose * 0.14 - tail * 0.07
    const top = topAt(z)
    stations.push(ring(z, Math.max(bottom, sill + nose * 0.1), top - 0.1, top, w - 0.05, w, w - 0.13))
  }
  add(2.06, -0.16)
  add(1.95, -0.22)
  for (const [z, y] of arch(frontZ)) add(z, Math.max(y, sill))
  add(0.62, sill)
  add(-0.5, sill)
  for (const [z, y] of arch(rearZ)) add(z, Math.max(y, sill))
  add(-1.96, -0.2)
  add(-2.02, -0.1)
  // Tail to nose: that way round the faces look outwards.
  return loft(stations.reverse())
}

function greenhouse() {
  const cut = (z: number, y: number, w: number): THREE.Vector3Tuple[] => [
    [w, y, z],
    [-w, y, z],
  ]
  const [a, b] = [cut(0.98, 0.39, 0.74), cut(0.24, 0.88, 0.6)]
  const [c, d] = [cut(-1.5, 0.87, 0.6), cut(-1.93, 0.39, 0.72)]
  // Side profile extruded across the width as two rings (left, right).
  return loft([
    [a[0], b[0], c[0], d[0]],
    [a[1], b[1], c[1], d[1]],
  ])
}

export interface CarModel {
  root: THREE.Group
  /** Turns about the line where the tyres touch the ground. Two wheels only. */
  lean: THREE.Group | null
  material: THREE.Material
  /** Always four: on two wheels the right-hand pair is empty. */
  wheels: THREE.Group[]
  brakeLights: THREE.MeshBasicMaterial | null
  rider: THREE.Mesh | null
  shell: THREE.Mesh
  /** Where things that ride along belong: the body, leaning if it leans. */
  body: THREE.Group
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

/** What differs from car to car. Wheels, lights and materials are shared. */
export interface CarShape {
  /** The colour a new coat of paint replaces, and its darker sister. */
  coat: [string, string?]
  body(add: Add, cfg: CarConfig): void
  /** Whoever sits on top, in the way of a first-person view. */
  rider?(add: Add): void
  /** Lit lamp glass, already tinted. */
  lamps(): THREE.BufferGeometry[]
  tail: { x: number; y: number; z: number; w: number; h: number }
  /** Start number on the doors. Cars without one are just cars. */
  plate: { x: number; y: number; z: number; size: number; number: string } | null
  /** Black wheels with bright faces instead of plain ones. */
  wheel?: 'twotone'
  wheelY: number
}

const crossover: CarShape = {
  coat: [P.paint],
  wheelY: WHEEL_Y,
  tail: { x: 0.66, y: 0.16, z: -2.035, w: 0.26, h: 0.13 },
  plate: { x: 0.906, y: 0.13, z: 0.22, size: 0.42, number: '7' },
  lamps: () => [
    ...[-0.42, -0.15, 0.15, 0.42].map((x) => tint(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 10).rotateX(Math.PI / 2).translate(x, 0.33, 2.09), '#fff3cf')),
    ...[1, -1].map((s) => tint(box(0.3, 0.09, 0.08, s * 0.6, 0.09, 2.04, 0, s * 0.16), '#fff3cf')),
  ],
  body(add, cfg) {
  const { frontZ, rearZ } = cfg.wheels

  add(P.paint, hull(cfg))
  add(P.glass, greenhouse())
  add(P.roof, box(1.24, 0.05, 1.78, 0, 0.9, -0.64), box(1.1, 0.035, 0.32, 0, 0.93, -1.6, -0.14))

  for (const s of [1, -1]) {
    // Pillars over the glass.
    add(P.paint,
      beam([s * 0.75, 0.39, 0.99], [s * 0.61, 0.89, 0.24], 0.07),
      beam([s * 0.735, 0.39, -1.9], [s * 0.61, 0.88, -1.48], 0.13, 0.09),
      beam([s * 0.745, 0.39, -1.3], [s * 0.61, 0.88, -1.12], 0.05, 0.08))
    add(P.cladding, beam([s * 0.75, 0.39, -0.32], [s * 0.615, 0.88, -0.32], 0.05, 0.08))
    // Roof rails, mirrors, sills, door line.
    add(P.cladding,
      beam([s * 0.55, 0.97, 0.1], [s * 0.55, 0.97, -1.35], 0.045),
      box(0.05, 0.06, 0.05, s * 0.55, 0.945, 0.08),
      box(0.05, 0.06, 0.05, s * 0.55, 0.945, -1.32),
      box(0.17, 0.12, 0.09, s * 0.88, 0.47, 0.7),
      box(0.09, 0.15, 1.72, s * 0.875, -0.24, 0.01),
      box(0.02, 0.03, 0.16, s * 0.9, 0.2, -0.28))
    // Wheel arch cladding, five flat segments per arch.
    for (const cz of [frontZ, rearZ]) {
      for (let i = 0; i < 5; i++) {
        const a0 = Math.PI * (0.02 + (i / 5) * 0.96)
        const a1 = Math.PI * (0.02 + ((i + 1) / 5) * 0.96)
        const p = (a: number): THREE.Vector3Tuple => [s * 0.87, WHEEL_Y + Math.sin(a) * 0.5, cz + Math.cos(a) * 0.5]
        add(P.cladding, beam(p(a0), p(a1), 0.12, 0.09))
      }
      add(P.cladding, box(0.24, 0.24, 0.025, s * 0.79, -0.4, cz - 0.52))
    }
  }

  // Bumpers, skid plate, grille, rack bars, spoiler, exhaust.
  add(P.cladding,
    box(1.56, 0.2, 0.2, 0, -0.17, 2.0),
    box(0.92, 0.13, 0.05, 0, 0.06, 2.06),
    box(1.6, 0.22, 0.2, 0, -0.16, -1.96),
    box(0.33, 0.2, 0.05, 0.66, 0.16, -2.01),
    box(0.33, 0.2, 0.05, -0.66, 0.16, -2.01),
    box(1.14, 0.04, 0.05, 0, 0.965, -0.15),
    box(1.14, 0.04, 0.05, 0, 0.965, -1.1),
    box(1.3, 0.06, 1.0, 0, 0.0, 1.32),
    box(1.3, 0.06, 1.0, 0, 0.0, -1.3))
  add(P.metal, box(0.8, 0.05, 0.34, 0, -0.29, 1.96, -0.45), box(0.09, 0.07, 0.12, 0.45, -0.26, -2.05))
  // Bonnet stripe and vent.
  add(P.roof, box(0.34, 0.012, 1.0, 0.33, 0.372, 1.46, 0.128))
  add(P.cladding, box(0.4, 0.02, 0.22, -0.2, 0.395, 1.36, 0.13))
  // Rally light pod.
  for (const x of [-0.42, -0.15, 0.15, 0.42]) {
    const lamp = new THREE.CylinderGeometry(0.115, 0.095, 0.1, 10).rotateX(Math.PI / 2).translate(x, 0.33, 2.03)
    add(P.cladding, lamp)
  }
  },
}

const shapes: Record<string, CarShape> = { crossover, boxer: boxerShape, hatch: hatchShape, coupe: coupeShape, truck: truckShape, bike: bikeShape }

export function buildCar(cfg: CarConfig, ghost = false, paint: string | null = null): CarModel {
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
    const { suspension: s, wheels: w } = cfg
    const height = s.restLength - 9.81 / (4 * s.stiffness) + w.radius - w.mountY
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
    : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const shell = new THREE.Mesh(merge(parts), bodyMat)
  shell.castShadow = !ghost
  body.add(shell)
  let rider: THREE.Mesh | null = null
  if (shape.rider) {
    const worn: THREE.BufferGeometry[] = []
    shape.rider((color, ...g) => g.forEach((x) => worn.push(tint(x, coat(color)))))
    rider = new THREE.Mesh(merge(worn), bodyMat)
    rider.castShadow = !ghost
    body.add(rider)
  }

  let brakeLights: THREE.MeshBasicMaterial | null = null
  if (!ghost) {
    body.add(new THREE.Mesh(merge(shape.lamps()), new THREE.MeshBasicMaterial({ vertexColors: true })))

    brakeLights = new THREE.MeshBasicMaterial({ color: '#7a1010' })
    const tail = merge([1, -1].map((s) => tint(box(shape.tail.w, shape.tail.h, 0.06, s * shape.tail.x, shape.tail.y, shape.tail.z), '#fff')))
    body.add(new THREE.Mesh(tail, brakeLights))

    const { plate: door } = shape
    const plateMat = door && new THREE.MeshLambertMaterial({ map: numberPlate(door.number) })
    if (door && plateMat) for (const s of [1, -1]) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(door.size, door.size * 0.8), plateMat)
      plate.position.set(s * door.x, door.y, door.z)
      plate.rotation.y = (s * Math.PI) / 2
      body.add(plate)
    }
  }

  const wheelGeo = lean ? bikeWheel(cfg.wheels.radius, 0.065) : buildWheel(cfg.wheels.radius, shape.wheel)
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
  if (lean) {
    const fork = new THREE.Mesh(bikeFork(), bodyMat)
    fork.castShadow = !ghost
    wheels[0].add(fork)
  }
  return { root, lean, material: bodyMat, wheels, brakeLights, rider, shell, body }
}

/** Axle along X, outer face towards +X. */
function buildWheel(r: number, style?: 'twotone') {
  const w = r > 0.42 ? 0.17 : 0.13
  const profile = [
    [r * 0.62, -w],
    [r * 0.93, -w],
    [r, -w * 0.7],
    [r, w * 0.7],
    [r * 0.93, w],
    [r * 0.66, w],
    [r * 0.62, w * 0.5],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const parts = [tint(new THREE.LatheGeometry(profile, 16).rotateZ(-Math.PI / 2), P.tyre)]
  parts.push(tint(new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.05, 16).rotateZ(Math.PI / 2).translate(0.02, 0, 0), P.cladding))
  if (style) {
    // Five black spokes, each with a bright V cut into its face, inside a bright lip.
    const black = '#17171b'
    const bright = '#d9dde3'
    parts.push(tint(new THREE.TorusGeometry(r * 0.63, 0.012, 4, 20).rotateY(Math.PI / 2).translate(0.09, 0, 0), bright))
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2
      parts.push(tint(box(0.05, r * 0.6, 0.12, 0.07, r * 0.32, 0).rotateX(a), black))
      for (const s of [1, -1]) parts.push(tint(box(0.012, r * 0.56, 0.03, 0.101, r * 0.35, s * 0.045, s * 0.13).rotateX(a), bright))
    }
    parts.push(tint(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 8).rotateZ(-Math.PI / 2).translate(0.09, 0, 0), black))
    return merge(parts)
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const spoke = box(0.05, r * 0.6, 0.085, 0.085, r * 0.32, 0)
    parts.push(tint(spoke.rotateX(a), P.rim))
  }
  parts.push(tint(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8).rotateZ(-Math.PI / 2).translate(0.09, 0, 0), P.rim))
  return merge(parts)
}
