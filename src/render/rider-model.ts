import * as THREE from 'three'
import { box, loft, merge, tint } from './geo.ts'

// The one on the bike: eleven stiff pieces on the bones of a single mesh, so a whole body costs
// one draw call. The pose is worked out from where hands, feet and hips have to be.

const { clamp, lerp } = THREE.MathUtils
const SUIT = '#2f3446'
const DARK = '#1a1a20'
const PALE = '#f4efe2'

/** What the rider is doing. Angles in rad, left positive, in the frame of the bike. */
export interface Pose {
  lean: number
  /** -1 over the back wheel .. 1 over the front. */
  shift: number
  /** 0 in the seat .. 1 up on the pegs. */
  stand: number
  /** 0 on the ground .. 1 flying, and how far the nose is off to the left of the flight. */
  air: number
  yaw: number
  /** Inside foot out, 0..1. */
  dab: number
}
export const seated: Pose = { lean: 0, shift: 0, stand: 0, air: 0, yaw: 0, dab: 0 }

const THIGH = 0.45
const SHIN = 0.46
const UPPER = 0.31
const FORE = 0.3
const TORSO = 0.48
const PEG = new THREE.Vector3(0.2, -0.27, -0.13)

/** Prism from half widths along +Z: [z, half width, half height, height of the middle]. */
const limb = (stations: [number, number, number, number?][]) =>
  loft(stations.map(([z, w, h, y = 0]) => [[w, y - h * 0.6, z], [w, y + h * 0.6, z], [w * 0.55, y + h, z], [-w * 0.55, y + h, z], [-w, y + h * 0.6, z], [-w, y - h * 0.6, z], [-w * 0.55, y - h, z], [w * 0.55, y - h, z]] as THREE.Vector3Tuple[]))

type Bone = 'hips' | 'torso' | 'head' | 'upperL' | 'upperR' | 'foreL' | 'foreR' | 'thighL' | 'thighR' | 'shinL' | 'shinR'
const NAMES: Bone[] = ['hips', 'torso', 'head', 'upperL', 'upperR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR']

/** Everything along +Z from its joint; +Y is the outside of an elbow or the front of a knee. */
function pieces(coat: string): Record<Bone, THREE.BufferGeometry[]> {
  const upper = () => [tint(limb([[-0.02, 0.06, 0.06], [0.1, 0.058, 0.06], [UPPER, 0.043, 0.045]]), SUIT), tint(box(0.13, 0.05, 0.13, 0, 0.045, 0.04), coat)]
  const fore = () => [tint(limb([[-0.01, 0.046, 0.05], [0.09, 0.047, 0.05], [FORE - 0.06, 0.034, 0.036]]), SUIT), tint(box(0.085, 0.085, 0.11, 0, 0, FORE - 0.02), DARK), tint(box(0.06, 0.03, 0.12, 0, 0.045, 0.03), DARK)]
  const thigh = () => [tint(limb([[-0.04, 0.085, 0.095], [0.16, 0.082, 0.088], [THIGH, 0.058, 0.062]]), SUIT), tint(box(0.02, 0.06, 0.24, 0.078, 0.02, 0.2), coat)]
  const shin = () => [
    tint(limb([[-0.02, 0.062, 0.066], [0.12, 0.062, 0.066, -0.01], [SHIN - 0.12, 0.05, 0.055]]), PALE),
    tint(box(0.115, 0.05, 0.17, 0, 0.055, 0.02), coat),
    tint(limb([[0.2, 0.066, 0.072], [SHIN, 0.056, 0.068]]), DARK),
    // The boot points forward: out of the shin, along its +Y.
    tint(box(0.095, 0.27, 0.075, 0, 0.075, SHIN - 0.005), DARK),
  ]
  const thigh2 = [thigh(), thigh()]
  thigh2[1].forEach((g) => g.scale(-1, 1, 1))
  // A mirrored piece is inside out: turn its triangles round.
  for (const g of thigh2[1]) {
    const p = g.attributes.position.array
    for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]
    g.computeVertexNormals()
  }
  return {
    hips: [tint(box(0.29, 0.17, 0.2, 0, 0.01, 0), SUIT)],
    torso: [
      tint(limb([[-0.03, 0.14, 0.1], [0.12, 0.145, 0.1], [0.36, 0.195, 0.125, 0.01], [TORSO, 0.13, 0.09], [TORSO + 0.05, 0.06, 0.06]]), SUIT),
      // Chest and back plates in the colour of the bike.
      tint(limb([[0.1, 0.1, 0.02, 0.105], [0.34, 0.13, 0.025, 0.125], [0.43, 0.1, 0.02, 0.095]]), coat),
      tint(limb([[0.12, 0.09, 0.02, -0.1], [0.36, 0.12, 0.022, -0.12], [0.44, 0.09, 0.02, -0.09]]), coat),
    ],
    // Upright in its own frame: +Y is up, +Z looks ahead.
    head: [
      tint(box(0.1, 0.1, 0.1, 0, 0.01, -0.02), DARK),
      tint(new THREE.IcosahedronGeometry(0.142, 1).scale(0.9, 1, 1.1).translate(0, 0.16, 0), PALE),
      tint(box(0.13, 0.085, 0.14, 0, 0.085, 0.125, 0.2), PALE),
      tint(box(0.21, 0.085, 0.09, 0, 0.18, 0.108), '#15161c'),
      tint(box(0.18, 0.022, 0.19, 0, 0.243, 0.155, -0.1), coat),
      tint(box(0.045, 0.03, 0.2, 0, 0.287, -0.01), coat),
    ],
    upperL: upper(), upperR: upper(), foreL: fore(), foreR: fore(), thighL: thigh2[0], thighR: thigh2[1], shinL: shin(), shinR: shin(),
  }
}

const [X, Y, Z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const basis = new THREE.Matrix4()
/** Points +Z from a to b, with +Y as near to `pole` as it gets. */
function aim(bone: THREE.Bone, a: THREE.Vector3, b: THREE.Vector3, pole: THREE.Vector3) {
  Z.subVectors(b, a).normalize()
  X.crossVectors(pole, Z).normalize()
  Y.crossVectors(Z, X)
  bone.position.copy(a)
  bone.quaternion.setFromRotationMatrix(basis.makeBasis(X, Y, Z))
}

export class RiderModel {
  readonly mesh: THREE.SkinnedMesh
  private bones = {} as Record<Bone, THREE.Bone>
  private hips = new THREE.Vector3()
  private neck = new THREE.Vector3()
  private up = new THREE.Vector3()
  private side = new THREE.Vector3()
  private root = new THREE.Vector3()
  private joint = new THREE.Vector3()
  private end = new THREE.Vector3()
  private pole = new THREE.Vector3()
  private axis = new THREE.Vector3()
  private turn = new THREE.Euler(0, 0, 0, 'YXZ')

  constructor(coat: string, material: THREE.Material) {
    const all = pieces(coat)
    const parts = NAMES.flatMap((name, i) => all[name].map((g) => {
      const n = g.attributes.position.count
      const [index, weight] = [new Uint16Array(n * 4), new Float32Array(n * 4)]
      for (let k = 0; k < n; k++) [index[k * 4], weight[k * 4]] = [i, 1]
      g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4))
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
      return g
    }))
    this.mesh = new THREE.SkinnedMesh(merge(parts), material)
    for (const name of NAMES) this.mesh.add((this.bones[name] = new THREE.Bone()))
    this.mesh.bind(new THREE.Skeleton(NAMES.map((n) => this.bones[n]), NAMES.map(() => new THREE.Matrix4())), new THREE.Matrix4())
    // It never goes far from the bike, and its bounds would have to follow every pose.
    this.mesh.frustumCulled = false
  }

  /** Two pieces from `root` to `end`, bending towards `pole`. */
  private reach(a: THREE.Bone, b: THREE.Bone, long: number, short: number, front: 1 | -1) {
    const { root, joint, end, pole, axis } = this
    axis.subVectors(end, root)
    const far = clamp(axis.length(), Math.abs(long - short) + 0.01, long + short - 0.002)
    axis.normalize()
    pole.addScaledVector(axis, -pole.dot(axis)).normalize()
    const along = (far * far + long * long - short * short) / (2 * far)
    joint.copy(root).addScaledVector(axis, along).addScaledVector(pole, Math.sqrt(Math.max(0, long * long - along * along)))
    end.copy(root).addScaledVector(axis, far)
    aim(a, root, joint, pole)
    aim(b, joint, end, pole.multiplyScalar(front))
  }

  /** grips: where the hands go, left and right, in the frame of the bike. */
  pose(p: Pose, grips: [THREE.Vector3, THREE.Vector3]) {
    const { bones, hips, neck, up, side } = this
    const { stand, shift, air } = p
    // The bike goes over further than whoever is on it: more so on a slide, and most in a whip.
    const stay = -p.lean * lerp(0.24, 0.62, air)
    const twist = clamp(-p.yaw * 0.7 * air, -0.5, 0.5)
    hips.set(clamp(p.lean * lerp(0.05, -0.16, air), -0.16, 0.16), lerp(0.33, 0.56, stand), lerp(-0.34, -0.31, stand) + shift * lerp(0.1, 0.24, stand))
    // Chest down over the bars when standing or pushing forward, back and tall when pulling the front up.
    const bow = clamp(lerp(0.5, 0.88, stand) + shift * 0.3, 0.2, 1.15)
    up.set(Math.sin(-stay) * -1, Math.cos(bow), Math.sin(bow)).normalize()
    side.set(Math.cos(twist), 0, -Math.sin(twist))
    side.addScaledVector(up, -side.dot(up)).normalize()
    this.pole.crossVectors(up, side)
    bones.hips.position.copy(hips)
    this.turn.set(bow * 0.5, twist * 0.5, -stay * 0.5)
    bones.hips.quaternion.setFromEuler(this.turn)
    neck.copy(hips).addScaledVector(up, TORSO + 0.03)
    aim(bones.torso, hips, neck, this.pole.negate())
    // Eyes on where they are going, level with the horizon as far as a neck allows.
    bones.head.position.copy(neck).addScaledVector(up, 0.03)
    this.turn.set(0.12, twist + p.yaw * -0.25, clamp(p.lean * 0.55, -0.6, 0.6))
    bones.head.quaternion.setFromEuler(this.turn)

    for (const [i, s] of [1, -1].entries()) {
      this.root.copy(hips).addScaledVector(up, TORSO - 0.06).addScaledVector(side, s * 0.185)
      this.end.copy(grips[i])
      // Elbows up and out.
      this.pole.set(s * 0.9, lerp(0.25, 0.55, stand), -0.35)
      this.reach(bones[i ? 'upperR' : 'upperL'], bones[i ? 'foreR' : 'foreL'], UPPER, FORE, 1)

      this.root.copy(hips).addScaledVector(side, s * 0.1)
      const out = p.lean * s > 0 ? p.dab : 0
      this.end.set(s * lerp(PEG.x, 0.46, out), lerp(PEG.y, -0.36, out), lerp(PEG.z, 0.34, out))
      this.pole.set(s * lerp(0.32, 0.8, out), 0.25, 1)
      this.reach(bones[i ? 'thighR' : 'thighL'], bones[i ? 'shinR' : 'shinL'], THIGH, SHIN, 1)
    }
  }
}
