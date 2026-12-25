import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { palette as P } from '../config/palette.ts'
import type { CarShape } from './car-model.ts'
import { beam, box, loft, merge, tint } from './geo.ts'
import { RiderModel, seated, type Pose } from './rider-model.ts'

// A supermoto: a dirt bike on road wheels. Tall, thin, a flat seat you can slide along, a high
// front mudguard and a number where others have a fairing. The ground is about 0.72 m below the
// body origin. Fork, swingarm, bars and rider all move on their own.

const WHEEL_Y = -0.378
const SUN = '#f5b916'
const DARK = '#1d1c22'
const FRAME = '#3a4a9c'
const PALE = '#f4efe2'
const GOLD = '#c99a3a'

/** How far the fork is raked, where its line meets the head of the frame, and where the swingarm hangs. */
const RAKE = 0.41
const HEAD: THREE.Vector3Tuple = [0, 0.3, 0.465]
const PIVOT: THREE.Vector3Tuple = [0, -0.21, -0.15]
const GRIP: THREE.Vector3Tuple = [0.36, 0.2, 0.045]

/** Closed prism from half widths at a list of (z, y) corners, front to back. */
const slab = (corners: [number, number, number][]) => loft([1, -1].map((s) => corners.map(([z, y, w]): THREE.Vector3Tuple => [s * w, y, z])))

export const bikeShape: CarShape = {
  coat: [SUN],
  wheelY: WHEEL_Y,
  tail: { x: 0.025, y: 0.285, z: -0.93, w: 0.09, h: 0.035 },
  plate: { x: 0.125, y: 0.15, z: -0.5, size: 0.2, number: '12' },
  lamps: () => [],
  body(add) {
    // Tank and shrouds in one wedge, flat seat, a tail that points up.
    add(SUN,
      slab([[0.4, 0.32, 0.1], [0.46, 0.16, 0.17], [0.3, -0.06, 0.18], [0.14, -0.02, 0.17], [-0.06, 0.13, 0.12], [-0.06, 0.28, 0.1], [0.16, 0.38, 0.12]]),
      slab([[-0.32, 0.25, 0.09], [-0.28, 0.06, 0.115], [-0.62, 0.08, 0.11], [-0.96, 0.29, 0.05], [-0.95, 0.32, 0.05], [-0.7, 0.29, 0.085]]))
    add(DARK,
      slab([[0.12, 0.375, 0.085], [0.1, 0.27, 0.105], [-0.72, 0.25, 0.1], [-0.74, 0.31, 0.085], [-0.3, 0.32, 0.085]]),
      // Radiators behind the shrouds.
      box(0.3, 0.2, 0.05, 0, 0.06, 0.36, -0.2))
    // Engine, frame round it, a plate under it.
    add(P.metal,
      box(0.24, 0.24, 0.34, 0, -0.2, 0.05), box(0.15, 0.26, 0.17, 0, 0.0, 0.14, 0.28), box(0.05, 0.16, 0.18, 0.13, -0.2, 0.03))
    add(DARK, box(0.22, 0.03, 0.5, 0, -0.34, 0.08), box(0.2, 0.03, 0.17, 0, -0.27, 0.38, -0.8))
    for (const s of [1, -1]) {
      add(FRAME,
        beam([s * 0.06, 0.24, 0.42], [s * 0.125, -0.03, -0.12], 0.05, 0.075), beam([s * 0.125, -0.03, -0.12], [s * 0.115, -0.3, -0.16], 0.05, 0.08),
        beam([s * 0.05, 0.16, 0.42], [s * 0.09, -0.3, 0.3], 0.035), beam([s * 0.08, 0.2, -0.2], [s * 0.08, 0.24, -0.75], 0.03))
      add(P.metal, box(0.12, 0.025, 0.06, s * 0.2, -0.3, -0.13))
    }
    // The spring behind the engine, and the pipe: down the front, up the right side to the tail.
    add('#e3443a', beam([0, 0.1, -0.2], [0, -0.2, -0.27], 0.085))
    add(P.metal, beam([0, -0.02, 0.24], [-0.06, -0.24, 0.32], 0.045), beam([-0.12, -0.12, 0.1], [-0.14, 0.02, -0.34], 0.045), beam([-0.145, 0.0, -0.32], [-0.15, 0.17, -0.84], 0.095))
    add(DARK, beam([-0.15, 0.17, -0.83], [-0.15, 0.185, -0.88], 0.07))
  },
}

const paintedLoft = (parts: [string, THREE.BufferGeometry[]][]) => merge(parts.flatMap(([c, gs]) => gs.map((g) => tint(g, c))))

/** What turns with the bars, in the frame of the raked fork: tubes, clamps, bars, number and lamp, high mudguard. */
const front = (coat: string) => paintedLoft([
  [GOLD, [1, -1].map((s) => beam([s * 0.095, 0.1, 0], [s * 0.095, -0.42, 0], 0.052))],
  [DARK, [box(0.25, 0.04, 0.08, 0, 0.06, -0.01), box(0.25, 0.04, 0.08, 0, -0.12, -0.01), beam([-0.4, GRIP[1], GRIP[2]], [0.4, GRIP[1], GRIP[2]], 0.026), beam([0, 0.07, 0], [0, GRIP[1], GRIP[2]], 0.07),
    ...[1, -1].map((s) => box(0.13, 0.04, 0.04, s * 0.345, GRIP[1], GRIP[2]))]],
  [coat, [
    // The guard high over the wheel, bent in the middle, and shields for the hands.
    beam([0, -0.15, -0.02], [0, -0.115, 0.32], 0.13, 0.022), beam([0, -0.115, 0.32], [0, -0.2, 0.52], 0.1, 0.02), beam([0, -0.15, 0], [0, -0.23, -0.2], 0.12, 0.02),
    ...[1, -1].map((s) => box(0.15, 0.085, 0.022, s * 0.335, GRIP[1] + 0.005, GRIP[2] + 0.085, 0, s * 0.3))]],
  [PALE, [slab([[0.075, 0.2, 0.095], [0.13, -0.04, 0.075], [0.1, -0.05, 0.075], [0.05, 0.19, 0.095]])]],
])
/** Lower legs, around the axle: they slide over the tubes. */
const legs = () => paintedLoft([[DARK, [1, -1].flatMap((s) => [beam([s * 0.095, 0.0, 0], [s * 0.095, 0.52, 0], 0.062), box(0.05, 0.08, 0.09, s * 0.095, 0, 0.01)])]])
const arm = () => paintedLoft([
  [P.metal, [...[1, -1].map((s) => beam([s * 0.085, 0, 0.02], [s * 0.085, 0, -0.62], 0.035, 0.075)), box(0.18, 0.07, 0.1, 0, 0, -0.09)]],
  [DARK, [beam([0.115, 0.055, 0.02], [0.115, 0.05, -0.59], 0.014), beam([0.115, -0.03, 0.02], [0.115, -0.05, -0.59], 0.014)]],
])
/** Forearms and gloves, for the view from the saddle. */
const hands = () => paintedLoft([
  ['#2f3446', [1, -1].map((s) => beam([s * 0.43, 0.1, -0.24], [s * GRIP[0], GRIP[1] + 0.01, GRIP[2] - 0.02], 0.08))],
  [DARK, [1, -1].map((s) => box(0.09, 0.075, 0.095, s * (GRIP[0] - 0.005), GRIP[1] + 0.005, GRIP[2]))],
])

/** The moving parts of a bike. */
export class BikeParts {
  readonly rider: RiderModel
  readonly hands: THREE.Mesh
  private bars = new THREE.Group()
  private arm: THREE.Mesh
  private fork: THREE.Mesh
  private wheels: THREE.Group[]
  private cfg: CarConfig
  private grips: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()]

  constructor(cfg: CarConfig, body: THREE.Group, wheels: THREE.Group[], material: THREE.Material, coat: string | null, ghost: boolean) {
    this.cfg = cfg
    this.wheels = wheels
    const mesh = (g: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(g, material)
      m.castShadow = !ghost
      return m
    }
    const head = new THREE.Group()
    head.position.set(...HEAD)
    head.rotation.x = -RAKE
    head.add(this.bars)
    this.bars.add(mesh(front(coat ?? SUN)), (this.hands = mesh(hands())))
    this.hands.visible = false
    if (!ghost) this.bars.add(new THREE.Mesh(tint(box(0.1, 0.07, 0.02, 0, 0.03, 0.125, -0.22), '#fff3cf'), new THREE.MeshBasicMaterial({ vertexColors: true })))
    this.arm = mesh(arm())
    this.arm.position.set(...PIVOT)
    this.fork = mesh(legs())
    this.fork.rotation.x = -RAKE
    wheels[0].add(this.fork)
    this.rider = new RiderModel(coat ?? SUN, material)
    this.rider.mesh.castShadow = !ghost
    body.add(head, this.arm, this.rider.mesh)
    this.pose(seated, 0)
  }

  /** Call once the wheels have their height: the rest follows from it. */
  pose(p: Pose, bars: number) {
    const [front, , rear] = this.wheels
    const { frontZ, rearZ } = this.cfg.wheels
    // The front wheel runs along the fork, the rear one round the pivot of its arm.
    front.position.z = frontZ - (front.position.y - WHEEL_Y) * Math.tan(RAKE)
    front.rotation.y = bars
    const long = Math.hypot(rearZ - PIVOT[2], WHEEL_Y - PIVOT[1])
    const drop = THREE.MathUtils.clamp(rear.position.y - PIVOT[1], -long * 0.95, long * 0.95)
    rear.position.z = PIVOT[2] - Math.sqrt(long * long - drop * drop)
    this.arm.rotation.x = Math.asin(drop / long)
    this.bars.rotation.y = bars
    const [cos, sin] = [Math.cos(RAKE), Math.sin(RAKE)]
    for (const [i, s] of [1, -1].entries()) {
      // Grip in the frame of the body: turn with the bars, then tip back with the fork.
      const [x, y, z] = [s * GRIP[0] * Math.cos(bars) + GRIP[2] * Math.sin(bars), GRIP[1], GRIP[2] * Math.cos(bars) - s * GRIP[0] * Math.sin(bars)]
      this.grips[i].set(HEAD[0] + x, HEAD[1] + y * cos + z * sin, HEAD[2] + z * cos - y * sin)
    }
    if (this.rider.mesh.visible) this.rider.pose(p, this.grips)
  }
}

/** Axle along X: a wide slick tyre, a coloured rim, thin spokes and a big disc. */
export function bikeWheel(r: number, w: number) {
  const profile = [[r * 0.76, -w * 0.75], [r * 0.88, -w], [r * 0.97, -w * 0.62], [r, -w * 0.2], [r, w * 0.2], [r * 0.97, w * 0.62], [r * 0.88, w], [r * 0.76, w * 0.75], [r * 0.76, -w * 0.75]]
  const parts = [
    tint(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 20).rotateZ(-Math.PI / 2), P.tyre),
    tint(new THREE.CylinderGeometry(r * 0.77, r * 0.77, w * 1.3, 20, 1, true).rotateZ(Math.PI / 2), FRAME),
    tint(new THREE.TorusGeometry(r * 0.755, 0.012, 4, 20).rotateY(Math.PI / 2).translate(w * 0.62, 0, 0), FRAME),
    tint(new THREE.TorusGeometry(r * 0.755, 0.012, 4, 20).rotateY(Math.PI / 2).translate(-w * 0.62, 0, 0), FRAME),
    tint(new THREE.CylinderGeometry(0.042, 0.042, 0.15, 8).rotateZ(Math.PI / 2), P.metal),
    tint(new THREE.TorusGeometry(r * 0.4, 0.028, 3, 18).scale(1, 1, 0.25).rotateY(Math.PI / 2).translate(0.06, 0, 0), P.metal),
  ]
  for (let i = 0; i < 12; i++) parts.push(tint(box(0.01, r * 0.74, 0.012, i % 2 ? 0.025 : -0.025, r * 0.39, 0).rotateX((i / 12) * Math.PI * 2), P.rim))
  // Grooves, or a slick wheel would look as if it stood still.
  for (let i = 0; i < 10; i++) parts.push(tint(box(w * 1.1, 0.006, 0.018, 0, r - 0.001, 0, 0, i % 2 ? 0.5 : -0.5).rotateX((i / 10) * Math.PI * 2), '#34323b'))
  return merge(parts)
}
