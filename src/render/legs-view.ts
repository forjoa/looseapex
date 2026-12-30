import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'

/** Three a side, each a thigh that goes up and a shin that comes down. */
const SIDES = [1, -1] as const
const ROW = 3
const UP = new THREE.Vector3(0, 1, 0)

/**
 * Legs where the wheels were. One call for the graphics card, and nothing is worked out while they
 * are not there. The physics knows nothing of this: under the feet the same four tyres roll on.
 */
export class LegsView {
  readonly mesh: THREE.InstancedMesh
  private cfg: CarConfig
  private y: number
  private stride = 0
  /** 0: wheels, 1: legs. */
  private out = 0
  private hip = new THREE.Vector3()
  private knee = new THREE.Vector3()
  private foot = new THREE.Vector3()
  private along = new THREE.Vector3()
  private at = new THREE.Matrix4()
  private turn = new THREE.Quaternion()
  private size = new THREE.Vector3()

  constructor(cfg: CarConfig, wheelY: number) {
    this.cfg = cfg
    this.y = wheelY
    // One unit long, thin at the far end, standing on its thick one.
    const limb = new THREE.CylinderGeometry(0.42, 1, 1, 6).translate(0, 0.5, 0)
    this.mesh = new THREE.InstancedMesh(limb, new THREE.MeshStandardMaterial({ color: '#1d1712', roughness: 0.35, metalness: 0.1 }), SIDES.length * ROW * 2)
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  /** metres: how far the car has come since the last picture. drop: of each wheel below the car's origin. Says whether the wheels are to be seen. */
  update(on: boolean, dt: number, metres: number, drop: readonly number[]) {
    this.out = THREE.MathUtils.clamp(this.out + (on ? dt : -dt) / 0.7, 0, 1)
    this.mesh.visible = this.out > 0
    if (!this.out) return true
    // Short steps, however fast it goes: feet that blur are only noise.
    this.stride += THREE.MathUtils.clamp(metres, -0.35, 0.35) * 2.6
    const { frontZ, rearZ, halfTrack, radius } = this.cfg.wheels
    const grown = this.out * this.out * (3 - 2 * this.out)
    let n = 0
    for (const [k, side] of SIDES.entries()) for (let i = 0; i < ROW; i++) {
      const t = i / (ROW - 1)
      const z = THREE.MathUtils.lerp(frontZ * 0.78, rearZ * 0.78, t)
      // Three feet down, three in the air, as beetles do.
      const phase = this.stride + ((i + k) % 2) * Math.PI
      const lift = Math.max(0, Math.sin(phase)) * 0.2
      const ground = -THREE.MathUtils.lerp(drop[k], drop[2 + k], t) - radius
      this.hip.set(side * (halfTrack - 0.2), this.y + 0.1, z)
      this.foot.set(side * (halfTrack + 0.62), ground + lift, z + (1 - t * 2) * 0.55 - Math.cos(phase) * 0.24)
      this.knee.lerpVectors(this.hip, this.foot, 0.5)
      this.knee.y = this.y + 0.62 + lift * 0.6
      this.knee.lerp(this.hip, 1 - grown)
      this.foot.lerp(this.hip, 1 - grown)
      this.limb(n++, this.hip, this.knee, 0.062)
      this.limb(n++, this.knee, this.foot, 0.044)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    return this.out < 0.5
  }
  private limb(i: number, from: THREE.Vector3, to: THREE.Vector3, thick: number) {
    const long = this.along.subVectors(to, from).length()
    this.turn.setFromUnitVectors(UP, long > 1e-4 ? this.along.divideScalar(long) : UP)
    this.mesh.setMatrixAt(i, this.at.compose(from, this.turn, this.size.set(thick, Math.max(long, 1e-3), thick)))
  }
}
