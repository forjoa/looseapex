import { cos, sin } from './dmath.ts'
import { rng } from './util.ts'

export const PATH_STEP = 5
/** Metres of road over which a bend begins and ends. */
const EASE = 110

export interface Spot {
  /** Metres along the road. */
  s: number
  /** Metres left of its centre. */
  lateral: number
  /** Direction of the road here. */
  yaw: number
  /** 1 / radius, positive to the left. */
  curve: number
}

/** A road that is worked out as it is needed and never crosses itself. Flat: hills are drawn, not driven. */
export class HighwayPath {
  readonly x = [0]
  readonly z = [0]
  readonly yaw = [0]
  readonly curve = [0]
  private random: () => number
  private heading = 0
  /** The rest of the current piece: peak curvature, length, metres done. */
  private piece = { peak: 0, length: 520, at: 0 }

  constructor(seed: number) {
    this.random = rng(seed)
  }

  private nextPiece() {
    const r = this.random
    if (this.piece.peak !== 0) return { peak: 0, length: 60 + r() * r() * 520, at: 0 }
    const angle = 0.2 + r() * 0.62
    // Bends turn back before the road has gone too far off its way.
    const side = Math.abs(this.heading) > 0.55 ? -Math.sign(this.heading) : r() < 0.5 ? 1 : -1
    const peak = (side) / (640 + r() * 800)
    return { peak, length: angle / Math.abs(peak) + EASE, at: 0 }
  }

  /** Makes sure the road exists up to here. */
  grow(s: number) {
    while ((this.x.length - 1) * PATH_STEP < s) {
      if (this.piece.at >= this.piece.length) this.piece = this.nextPiece()
      const { peak, length, at } = this.piece
      const k = peak * Math.min(1, at / EASE, Math.max(0, length - at) / EASE)
      this.piece.at += PATH_STEP
      const i = this.x.length - 1
      this.curve[i] = k
      const mid = this.heading + (k * PATH_STEP) / 2
      this.x.push(this.x[i] + sin(mid) * PATH_STEP)
      this.z.push(this.z[i] + cos(mid) * PATH_STEP)
      this.heading += k * PATH_STEP
      this.yaw.push(this.heading)
      this.curve.push(k)
    }
  }

  /** Where a point is, looking onwards from a guess that is not far off. */
  locate(x: number, z: number, near: number): Spot {
    let i = Math.max(0, Math.floor(near / PATH_STEP))
    for (let tries = 0; ; tries++) {
      this.grow((i + 2) * PATH_STEP)
      const yaw = this.yaw[i]
      const [dx, dz] = [x - this.x[i], z - this.z[i]]
      const along = dx * sin(yaw) + dz * cos(yaw)
      if (along >= PATH_STEP && tries < 400) i++
      else if (along < 0 && i > 0 && tries < 400) i--
      else {
        const k = this.curve[i]
        return { s: i * PATH_STEP + along, lateral: dx * cos(yaw) - dz * sin(yaw) - (k * along * along) / 2, yaw: yaw + k * along, curve: k }
      }
    }
  }

  /** The point that far along and that far to the left. */
  at(s: number, lateral = 0) {
    this.grow(s + PATH_STEP)
    const i = Math.max(0, Math.floor(s / PATH_STEP))
    const d = s - i * PATH_STEP
    const k = this.curve[i]
    const yaw = this.yaw[i] + k * d
    const mid = this.yaw[i] + (k * d) / 2
    return { x: this.x[i] + sin(mid) * d + cos(yaw) * lateral, z: this.z[i] + cos(mid) * d - sin(yaw) * lateral, yaw }
  }
}
