import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import { beam, box, loft, merge, tint } from './geo.ts'

/** Metres from the camera, where the land lets one see that far: in front of the painted peaks. */
const FAR = 860
/** Metres per unit of the model, which is ten tall. */
const SIZE = 28
/** Beats a minute, beats to a round, and rounds before it has had enough. */
const TEMPO = 108
const ROUND = 16
const ROUNDS = 2
/** Past this angle from the middle of the picture nobody sees it, rad. */
const UNSEEN = 1.25
/** Closer to the middle than this it stays where it is; from further out it walks in, rad/s. */
const NEAR = 0.45
const STEP = 0.55
/** Seconds to come up and to go down again. */
const RISE = 2.6

type V = THREE.Vector3Tuple
/** Where an upper arm and a forearm point, for the arm on +X. The other one mirrors it. */
type Arm = readonly [V, V]
const poses = {
  rest: [[0.35, -1, 0.1], [0.1, -1, 0.35]],
  out: [[0.55, 0.12, 0.8], [0.45, 0.1, 0.9]],
  up: [[0.7, 0.35, 0.6], [0.55, 0.8, 0.4]],
  across: [[0.25, -0.15, 1], [-1, 0.35, 0.25]],
  head: [[0.9, 0.75, 0], [-0.75, 0.75, -0.1]],
  hip: [[0.75, -0.8, 0.1], [-0.75, -0.7, 0.35]],
} as const satisfies Record<string, Arm>
/** What each arm does on each beat: one, then the other, as at any wedding. The last four are for the hips. */
const steps: readonly (keyof typeof poses)[] = ['out', 'up', 'across', 'head', 'hip', 'hip', 'hip', 'hip']

/** Where it is in the dance at this beat. Pure, so that a test can hold it to it. */
export function danceAt(beat: number) {
  const b = Math.floor(beat) % ROUND
  // Left on the even beats, right on the odd ones.
  const left = steps[b >> 1]
  const right = b === 0 ? 'rest' : steps[(b - 1) >> 1]
  return { left, right, hips: b >= 10, turn: Math.floor(beat / ROUND), jump: b === 15 ? Math.sin((beat % 1) * Math.PI) : 0 }
}

/** An oval ring of a body lying along Y. */
const oval = (y: number, w: number, d: number, z = 0): V[] =>
  Array.from({ length: 7 }, (_, i) => {
    const a = (-i / 7) * Math.PI * 2
    return [Math.cos(a) * w, y, z + Math.sin(a) * d]
  })

/** Our own animal: a round green lizard with a pale belly, who has heard a song it likes. */
function build(sun: THREE.Vector3, night: boolean) {
  const haze = new THREE.Color(P.fog)
  const paint = (hex: string) => new THREE.Color(hex).multiplyScalar(night ? 0.34 : 1).lerp(haze, 0.24)
  const [skin, belly, plate, white, dark] = ['#4f7a4a', '#c9bd84', '#d9693f', '#fff6e0', '#211d2b'].map(paint)
  /** Light is painted on, like everything else out there. */
  const bake = (parts: THREE.BufferGeometry[]) => {
    const g = merge(parts)
    const [n, c] = [g.attributes.normal, g.attributes.color]
    for (let i = 0; i < n.count; i++) {
      const lit = 0.78 + 0.34 * Math.max(-0.6, n.getX(i) * sun.x + n.getY(i) * sun.y + n.getZ(i) * sun.z)
      c.setXYZ(i, c.getX(i) * lit, c.getY(i) * lit, c.getZ(i) * lit)
    }
    return g
  }
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })
  const mesh = (parts: THREE.BufferGeometry[]) => {
    const m = new THREE.Mesh(bake(parts), material)
    m.renderOrder = 9
    m.frustumCulled = false
    return m
  }
  const spike = (y: number, z: number, h: number) => tint(new THREE.ConeGeometry(h * 0.62, h, 4).scale(0.28, 1, 1).rotateX(-0.9).translate(0, y, z - h * 0.3), plate)

  const legs = mesh([-1, 1].flatMap((s) => [
    tint(loft([oval(-3, 0.85, 0.95), oval(0.6, 0.8, 0.9), oval(2.9, 0.95, 1.05)].map((r) => r.map(([x, y, z]): V => [x + s * 1.05, y, z]))), skin),
  ]))
  const trunk = mesh([
    tint(loft([oval(2.1, 1.5, 1.35), oval(3.4, 1.95, 1.7), oval(4.9, 1.7, 1.45), oval(6.3, 1.2, 1.05), oval(7.4, 0.8, 0.8, 0.1)]), skin),
    tint(loft([oval(2.2, 0.95, 0.5, 0.98), oval(3.4, 1.25, 0.6, 1.25), oval(4.9, 1.05, 0.5, 1.08), oval(6.2, 0.62, 0.4, 0.75)]), belly),
    // The tail comes round one side, or nobody would see it.
    tint(beam([0, 2.6, -1], [1.9, 1.5, -2.6], 1.3), skin), tint(beam([1.9, 1.5, -2.6], [4, 1.1, -2.9], 0.85), skin), tint(beam([4, 1.1, -2.9], [5.6, 2.2, -2.4], 0.42), skin),
    spike(3.4, -1.6, 1.5), spike(4.9, -1.5, 1.9), spike(6.3, -1.05, 1.6), spike(7.4, -0.6, 1.1),
  ])
  const head = mesh([
    tint(box(1.7, 1.35, 1.6, 0, 0.75, 0.15), skin), tint(box(1.35, 0.62, 1.3, 0, 0.62, 1.3), skin), tint(box(1.2, 0.26, 1.15, 0, 0.1, 1.2, 0.16), belly),
    ...[-1, 1].flatMap((s) => [
      tint(box(0.5, 0.56, 0.2, s * 0.48, 1.18, 0.98), white), tint(box(0.2, 0.32, 0.12, s * 0.42, 1.16, 1.1), dark),
      tint(box(0.13, 0.22, 0.13, s * 0.42, 0.24, 1.86), white),
    ]),
    spike(1.6, -0.5, 0.8),
  ])
  head.position.set(0, 7.3, 0.15)
  const top = new THREE.Group().add(trunk, head)
  const arms = [1, -1].map((s) => {
    const upper = mesh([tint(loft([oval(-1.75, 0.38, 0.38), oval(-0.8, 0.5, 0.5), oval(0.1, 0.52, 0.52)]), skin)])
    const fore = mesh([
      tint(loft([oval(-1.5, 0.34, 0.34), oval(-0.6, 0.42, 0.42), oval(0.12, 0.38, 0.38)]), skin),
      ...[-0.24, 0, 0.24].map((x) => tint(new THREE.ConeGeometry(0.13, 0.5, 4).rotateX(Math.PI).translate(x, -1.7, 0.05), white)),
    ])
    fore.position.y = -1.7
    upper.position.set(s * 1.35, 6, 0.2)
    upper.add(fore)
    top.add(upper)
    return { s, upper, fore }
  })
  return { root: new THREE.Group().add(legs, top), top, head, arms, material }
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const DOWN = new THREE.Vector3(0, -1, 0)

/**
 * Something very large, far behind the hills, that comes up when a slide is worth getting up for.
 * It is scenery: nothing in a run knows about it. Built the first time it is needed.
 */
export class Giant {
  readonly group: THREE.Group
  /** Called on every beat it dances, with the number of the beat. */
  onBeat: ((beat: number) => void) | null = null
  private body: ReturnType<typeof build>
  private t = Infinity
  private beat = -1
  private at = 0
  private looked = 0
  private far = FAR
  private aim = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
  private to = new THREE.Vector3()

  constructor(sun: THREE.Vector3, night: boolean) {
    this.body = build(sun, night)
    this.group = this.body.root
    this.group.scale.setScalar(SIZE)
    this.group.visible = false
  }

  get awake() {
    return this.group.visible
  }

  /** Comes up in this direction, seen from the camera (rad about +Y, 0 is +Z). */
  wake(towards: number) {
    if (this.awake) return
    this.t = 0
    this.beat = -1
    this.group.visible = true
    this.looked = towards
    this.far = FAR
    this.stand(towards)
    this.pose(0, 1)
  }

  private stand(at: number) {
    this.at = at
    this.group.userData.facing = at + Math.PI
  }

  sleep() {
    this.group.visible = false
  }

  /** `look`: which way the camera points. A giant nobody watches comes round and steps into the picture.
   * `room`: metres one can see that way before a hill is in the way. It stands in front of the hill, and
   * smaller in the same measure, so that it always looks as large. */
  update(dt: number, look: number, room: (towards: number) => number = () => FAR) {
    if (!this.awake) return
    const turned = wrap(look - this.looked)
    this.looked = look
    const off = wrap(this.at - look)
    if (Math.abs(off) > UNSEEN) this.stand(look + Math.sign(Math.abs(turned) > 0.002 ? turned : off) * UNSEEN)
    else if (Math.abs(off) > NEAR) this.stand(this.at - Math.sign(off) * STEP * dt)
    this.t += dt
    const dance = (ROUNDS * ROUND * 60) / TEMPO
    const { t } = this
    const up = THREE.MathUtils.smootherstep(t, 0, RISE) * (1 - THREE.MathUtils.smootherstep(t, RISE + dance, RISE * 2 + dance))
    if (t > RISE * 2 + dance) return this.sleep()
    const beat = THREE.MathUtils.clamp(((t - RISE) * TEMPO) / 60, 0, ROUNDS * ROUND - 0.001)
    this.far += (Math.min(room(this.at), FAR) - this.far) * (1 - Math.exp(-4 * dt))
    const k = this.far / FAR
    this.group.scale.setScalar(SIZE * k)
    this.group.position.set(Math.sin(this.at) * this.far, 0, Math.cos(this.at) * this.far)
    this.group.position.y = -SIZE * 10 * k * (1 - up) + this.pose(beat, 1 - Math.exp(-14 * dt)) * SIZE * k
    if (t > RISE && t < RISE + dance && Math.floor(beat) !== this.beat) this.onBeat?.((this.beat = Math.floor(beat)))
  }

  /** Returns how high it jumps, in its own units. */
  private pose(beat: number, k: number) {
    const { root, top, head, arms } = this.body
    const d = danceAt(beat)
    const sway = Math.sin(beat * Math.PI)
    for (const { s, upper, fore } of arms) {
      const [a, b] = poses[s > 0 ? d.left : d.right]
      const [q, inverse, r] = this.aim
      q.setFromUnitVectors(DOWN, this.to.set(a[0] * s, a[1], a[2]).normalize())
      // The forearm hangs from the upper arm: take that turn off again.
      inverse.copy(q).invert()
      r.setFromUnitVectors(DOWN, this.to.set(b[0] * s, b[1], b[2]).normalize().applyQuaternion(inverse))
      upper.quaternion.slerp(q, k)
      fore.quaternion.slerp(r, k)
    }
    top.rotation.z = sway * (d.hips ? 0.13 : 0.04)
    top.position.x = sway * (d.hips ? 0.42 : 0.1)
    head.rotation.z = -sway * 0.12
    // A quarter turn after every round, with a jump: enough to see what is on its back.
    const turned = d.turn + (d.jump ? THREE.MathUtils.smoothstep(beat % 1, 0.1, 0.9) : 0)
    root.rotation.y = (root.userData.facing ?? 0) + turned * -1.1
    return d.jump * 0.9
  }
}
