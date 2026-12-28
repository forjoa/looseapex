import type { SurfaceId } from '../config/surfaces.ts'
import { ROAD_STEP, type Road } from '../sim/road.ts'
import { isCorner, KERB } from '../sim/terrain.ts'
import { clamp } from '../sim/util.ts'
import type { Vehicle } from '../sim/vehicle.ts'

/** What the ground does to a camera. Only a picture: the car itself is moved by surfaces.ts. */
export interface Ride {
  /** Metres the chase camera moves at 90 km/h. */
  size: number
  /** How quick it is, rad/s. Hard ground rattles, deep ground rolls. */
  beat: number
}

/**
 * The surface decides how much and how quick; speed only scales it, up to a cap. Loose ground is
 * what it always was, or a little more: tests/shake.test.ts holds it there.
 */
export const rides: Record<SurfaceId | 'motorway' | 'kerb', Ride> = {
  // As flat as a road gets. At 200 km/h the picture stands still and the world goes by.
  motorway: { size: 0.0004, beat: 72 },
  // A country road: there, if you look for it.
  asphalt: { size: 0.0016, beat: 70 },
  wet: { size: 0.0016, beat: 68 },
  // Soft: slow, small, and more of a float than a rattle.
  snow: { size: 0.005, beat: 27 },
  deepSnow: { size: 0.009, beat: 22 },
  gravel: { size: 0.015, beat: 66 },
  // From here on it is meant to be rough.
  sand: { size: 0.0198, beat: 52 },
  mud: { size: 0.0215, beat: 48 },
  wetDirt: { size: 0.0228, beat: 58 },
  dirt: { size: 0.0235, beat: 61 },
  grass: { size: 0.0415, beat: 56 },
  rock: { size: 0.0415, beat: 52 },
  // Teeth. How quick depends on how fast they go by.
  kerb: { size: 0.019, beat: 0 },
}
/** Speed at which a surface shakes as the table says, m/s; and the cap, a share on top, reached at the second. */
const FULL = 25
const CAP = 42
const MORE = 0.4
/** Metres between the teeth of a kerb, and as quick as sixty pictures a second can show, rad/s. */
const TEETH = 2.6
const QUICKEST = 75
/** How quickly the camera notices that the ground is another one, 1/s. */
const NOTICE = 9
/** From the seat it is nearer: this much of the metres is more of the picture. */
export const SEAT = 0.27

/** Speed, m/s, as a factor. Never more than 1 + MORE, however fast. */
export const pace = (speed: number) => clamp(speed / FULL, 0, 1) + MORE * clamp((speed - FULL) / (CAP - FULL), 0, 1)

/** Everything the ground does to the picture, for whichever camera is looking. Same steps, same shake. */
export class Shake {
  /** Metres right now, for the chase camera, and which way. */
  size = 0
  up = 0
  side = 0
  private phase = 0
  private beat = rides.asphalt.beat

  reset() {
    this.size = this.up = this.side = this.phase = 0
  }

  /** `smooth`: a road without a single stone. `kerbs`: how many of the four wheels are on one. */
  update(dt: number, v: Vehicle, speed: number, smooth: boolean, kerbs: number) {
    let size = 0
    let beat = 0
    let down = 0
    for (let i = 0; i < v.wheels.length; i++) {
      const w = v.wheels[i]
      if (!w.contact) continue
      const ride = rides[smooth && w.surface === 'asphalt' ? 'motorway' : w.surface]
      size += ride.size / 4
      beat += ride.beat
      down++
    }
    if (kerbs) {
      size += (rides.kerb.size * kerbs) / 4
      beat = Math.min(QUICKEST, (speed / TEETH) * Math.PI * 2) * down
    }
    const k = 1 - Math.exp(-NOTICE * dt)
    this.size += (size * pace(speed) - this.size) * k
    if (down) this.beat += (beat / down - this.beat) * k
    this.phase += this.beat * dt
    this.up = Math.sin(this.phase) * this.size
    this.side = Math.sin(this.phase * 0.77 + 1) * this.size * 0.6
  }
}

/** Is this spot on a painted kerb? `near`: road sample the car is at. Nothing is looked up or made. */
export function onKerb(road: Road, near: number, x: number, z: number) {
  const i = clamp(Math.round(near), 0, road.count - 1)
  const k = road.curvature[i]
  if (road.surface[i] !== 'asphalt' || !isCorner(k)) return false
  const dx = x - road.x[i]
  const dz = z - road.z[i]
  const s = Math.sin(road.yaw[i])
  const c = Math.cos(road.yaw[i])
  const along = dx * s + dz * c
  if (Math.abs(along) > ROAD_STEP * 3) return false
  const e = Math.abs(dx * c - dz * s - (k * along * along) / 2) - road.half[i]
  return e > 0 && e < KERB
}
