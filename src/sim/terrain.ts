import type RAPIER from '@dimforge/rapier3d-compat'
import type { ArenaConfig } from '../config/arena.ts'
import { game } from '../config/game.ts'
import type { CircuitConfig, LandConfig, SeaConfig, StageConfig, WildConfig, WoodsConfig } from '../config/stage.ts'
import type { SurfaceId } from '../config/surfaces.ts'
import type { Weather } from '../config/weather.ts'
import { GROUP_GROUND, groups, type Ground, type Pose, type Rapier } from './ground.ts'
import { makeNoise } from './noise.ts'
import { buildRoad, ROAD_STEP, type Road } from './road.ts'
import { clamp, lerp, smoothstep } from './util.ts'
import { cos, sin } from './dmath.ts'

/** Grid spacing of the collider, metres. Fine enough that the road feels smooth. */
export const CELL = 2
const MARGIN = 150
/** How far from the road exact road data is kept, metres. */
const REACH = 26
/** Flat verge outside the road edge before the hillside begins. */
const VERGE = 3
const RUNOFF = 6
/** Kerbs are this wide, metres, and as good as road. */
export const KERB = 1.2

/** Where a circuit has kerbs. */
export const isCorner = (curvature: number) => Math.abs(curvature) > 1 / 150

export interface RoadHit {
  /** Fractional sample index along the road. */
  index: number
  /** Signed distance from the centreline, positive to the left. */
  lateral: number
}

/**
 * Procedural mountain grown around the road: near the road the ground takes the road's
 * height, further out it follows a distance-weighted blend of the whole route (which makes
 * the hillside between switchbacks), and beyond that ridges rise until they are too steep
 * to drive. No invisible walls: the mountains are the boundary.
 */
export class Terrain implements Ground {
  readonly road: Road
  readonly nx: number
  readonly nz: number
  readonly x0: number
  readonly z0: number
  /** Column-major by x, as rapier wants it: heights[ix * (nz + 1) + iz]. */
  readonly heights: Float32Array
  /** 0 summer .. 1 snow cover, same layout. */
  readonly snow: Float32Array
  /** Distance to the road edge, metres (capped at REACH), same layout. */
  readonly edge: Float32Array
  /** Nearest road sample, or -1 beyond REACH. */
  readonly near: Int16Array
  readonly start: Pose
  readonly noise: ReturnType<typeof makeNoise>
  readonly arena: ArenaConfig | null
  readonly wild: WildConfig | null
  readonly sea: SeaConfig | null
  readonly woods: WoodsConfig | null
  readonly land: LandConfig | null
  /** The water of a small lake: middle, radius and height. */
  readonly lake: { x: number; z: number; radius: number; level: number } | null = null
  /** Kerbs, run-off and all that. A cruise borrows only the drawn line. */
  readonly circuit: CircuitConfig | null
  readonly weather: Weather

  constructor(stage: StageConfig) {
    const road = (this.road = buildRoad(stage))
    this.arena = stage.arena ?? null
    this.wild = stage.wild ?? null
    this.sea = stage.sea ?? null
    this.woods = stage.woods ?? null
    this.land = stage.land ?? null
    if (this.land?.lake) {
      const { at, side, out, radius } = this.land.lake
      const i = Math.round(at * (road.count - 1))
      this.lake = { x: road.x[i] + cos(road.yaw[i]) * side * out, z: road.z[i] - sin(road.yaw[i]) * side * out, radius, level: road.y[i] - 1.7 }
    }
    this.circuit = (!stage.cruise && stage.circuit) || null
    this.weather = stage.weather ?? 'dry'
    this.noise = makeNoise(stage.seed)
    let [xa, xb, za, zb] = [Infinity, -Infinity, Infinity, -Infinity]
    for (let i = 0; i < road.count; i++) {
      xa = Math.min(xa, road.x[i])
      xb = Math.max(xb, road.x[i])
      za = Math.min(za, road.z[i])
      zb = Math.max(zb, road.z[i])
    }
    if (this.arena) {
      const { x, z, radius } = this.arena
      xa = Math.min(xa, x - radius)
      xb = Math.max(xb, x + radius)
      za = Math.min(za, z - radius)
      zb = Math.max(zb, z + radius)
    }
    this.x0 = Math.floor((xa - MARGIN) / CELL) * CELL
    this.z0 = Math.floor((za - MARGIN) / CELL) * CELL
    // Multiples of 32 cells so the visual mesh can cut it into equal chunks.
    this.nx = Math.ceil((xb + MARGIN - this.x0) / CELL / 32) * 32
    this.nz = Math.ceil((zb + MARGIN - this.z0) / CELL / 32) * 32
    const n = (this.nx + 1) * (this.nz + 1)
    this.heights = new Float32Array(n)
    this.snow = new Float32Array(n)
    this.edge = new Float32Array(n).fill(REACH)
    this.near = new Int16Array(n).fill(-1)

    this.stampRoad()
    this.shape(stage.circuit?.hills ?? stage.land?.hills ?? 1)
    if (this.arena) this.shapeBowl(this.arena)
    this.start = this.poseAt(road.gates[0] - (stage.circuit?.runUp ? stage.circuit.runUp / ROAD_STEP : 7))
  }

  /** A flat floor, a banked rim that sends you back in, mountains behind it. */
  private shapeBowl(a: ArenaConfig) {
    const { nx, nz, noise } = this
    for (let ix = 0; ix <= nx; ix++)
      for (let iz = 0; iz <= nz; iz++) {
        const k = ix * (nz + 1) + iz
        const x = this.x0 + ix * CELL
        const z = this.z0 + iz * CELL
        const d = this.fromMiddle(x, z)
        const out = d - a.radius
        const rim = clamp((out + 20) / 20, 0, 1)
        const ridge = noise.fbm(x / 80 + 3, z / 80, 3)
        if (this.land?.kind === 'port') {
          // A quay: flat to its edge, then the water.
          const pier = this.edge[k] < REACH ? Math.min(this.edge[k], out) : out
          this.heights[k] = lerp(0, -9, smoothstep(34, 40, pier))
          this.edge[k] = Math.min(this.edge[k], clamp(out, -REACH, REACH))
          this.snow[k] = 0
          continue
        }
        let h = 6 * rim * rim + noise.noise(x / 14, z / 14) * 0.28 * smoothstep(a.asphalt, a.asphalt + 14, d)
        h += clamp(out, 0, 12) * 0.35 + (ridge * 26 + 16) * smoothstep(12, 80, out) + (24 + ridge * 40) * smoothstep(60, 140, out)
        // The approach road cuts through the rim.
        const onRoad = this.edge[k] < REACH ? smoothstep(VERGE, VERGE + 9, this.edge[k]) : 1
        this.heights[k] = lerp(this.heights[k], h, onRoad)
        this.edge[k] = Math.min(this.edge[k], clamp(out, -REACH, REACH))
        const half = smoothstep(-9, 9, x - a.x + noise.noise(x / 9, z / 9) * 5)
        this.snow[k] = clamp(half + smoothstep(50, 90, h) * 0.6, 0, 1)
      }
  }

  /** Whether houses stand along this sample of the road. */
  inTown(i: number) {
    const town = this.land?.town
    return !!town && i >= town[0] * this.road.count && i < town[1] * this.road.count
  }

  private fromMiddle(x: number, z: number) {
    const a = this.arena!
    return Math.sqrt((x - a.x) * (x - a.x) + (z - a.z) * (z - a.z))
  }

  private stampRoad() {
    const { road, nx, nz } = this
    const best = new Float32Array((nx + 1) * (nz + 1)).fill(REACH * REACH)
    const r = Math.ceil(REACH / CELL)
    // Of a loop only the lap itself: run-up and way out lie on the same ground.
    for (let i = road.from; i < road.to; i++) {
      const cx = Math.round((road.x[i] - this.x0) / CELL)
      const cz = Math.round((road.z[i] - this.z0) / CELL)
      for (let ix = cx - r; ix <= cx + r; ix++)
        for (let iz = cz - r; iz <= cz + r; iz++) {
          const dx = this.x0 + ix * CELL - road.x[i]
          const dz = this.z0 + iz * CELL - road.z[i]
          const d = dx * dx + dz * dz
          const k = ix * (nz + 1) + iz
          if (d < best[k]) {
            best[k] = d
            this.near[k] = i
          }
        }
    }
  }

  private shape(hills: number) {
    const { road, nx, nz, noise } = this
    // Coarse pass: inverse-distance blend of road height and snow line.
    const step = 4
    const cw = nx / step + 1
    const ch = nz / step + 1
    const base = new Float32Array(cw * ch)
    const cold = new Float32Array(cw * ch)
    const far = new Float32Array(cw * ch)
    /** Metres to the left of the road, by the nearest piece of it. */
    const left = new Float32Array(cw * ch)
    for (let cx = 0; cx < cw; cx++)
      for (let cz = 0; cz < ch; cz++) {
        const x = this.x0 + cx * step * CELL
        const z = this.z0 + cz * step * CELL
        let sw = 0
        let sh = 0
        let ss = 0
        let min = Infinity
        let nearest = 0
        for (let i = 0; i < road.count; i += 4) {
          const dx = x - road.x[i]
          const dz = z - road.z[i]
          const d = dx * dx + dz * dz
          if (d < min) {
            min = d
            nearest = i
          }
          const w = 1 / ((d + 30) * (d + 30))
          sw += w
          sh += w * road.y[i]
          if (road.surface[i] === 'snow') ss += w
        }
        const k = cx * ch + cz
        base[k] = sh / sw
        cold[k] = ss / sw
        far[k] = Math.sqrt(min)
        if (this.sea) left[k] = (x - road.x[nearest]) * cos(road.yaw[nearest]) - (z - road.z[nearest]) * sin(road.yaw[nearest])
      }
    const coarse = (a: Float32Array, ix: number, iz: number) => {
      const fx = ix / step
      const fz = iz / step
      const x = Math.min(Math.floor(fx), cw - 2)
      const z = Math.min(Math.floor(fz), ch - 2)
      const k = x * ch + z
      return lerp(lerp(a[k], a[k + 1], fz - z), lerp(a[k + ch], a[k + ch + 1], fz - z), fx - x)
    }

    for (let ix = 0; ix <= nx; ix++)
      for (let iz = 0; iz <= nz; iz++) {
        const k = ix * (nz + 1) + iz
        const x = this.x0 + ix * CELL
        const z = this.z0 + iz * CELL
        const d = coarse(far, ix, iz)
        const ridge = noise.fbm(x / 95 + 3, z / 95, 3)
        // Rolling and drivable close to the road, real mountainside further out.
        let h = coarse(base, ix, iz)
        h += noise.noise(x / 17, z / 17) * 1.5 * smoothstep(9, 30, d)
        h += (ridge * 34 + 6) * hills * smoothstep(28, 120, d)
        h += (24 + ridge * 40) * hills * smoothstep(85, 190, d)
        if (this.wild) h = this.cliffs(h, d, ridge)
        if (this.sea) h = this.shore(this.sea, h, coarse(base, ix, iz), coarse(left, ix, iz), x, z)

        if (this.lake) {
          const { x: lx, z: lz, radius, level } = this.lake
          const from = Math.sqrt((x - lx) * (x - lx) + (z - lz) * (z - lz))
          h = lerp(level - 1.6, h, smoothstep(radius - 5, radius + 16, from))
        }
        const i = this.near[k]
        if (i >= 0) {
          const hit = this.project(x, z, i)
          const e = Math.abs(hit.lateral) - this.at(road.half, hit.index)
          this.edge[k] = Math.min(e, REACH)
          const lateral = clamp(hit.lateral, -11, 11)
          let flat = this.at(road.y, hit.index) - lateral * this.at(road.bank, hit.index)
          if (this.wild) flat += this.obstacles(this.wild, x, z, hit.index)
          // Circuits have room to go off and come back.
          h = this.circuit ? lerp(flat, h, smoothstep(RUNOFF, REACH - 9, e)) : lerp(flat, h, smoothstep(VERGE, VERGE + 9, e))
        }
        this.heights[k] = h
        if (this.weather === 'snow') this.snow[k] = this.sea ? smoothstep(this.sea.level + 2.2, this.sea.level + 3.2, h) : 1
        else this.snow[k] = this.wild || this.sea || this.woods || this.land ? 0 : clamp(coarse(cold, ix, iz) + noise.fbm(x / 22, z / 22, 2) * 0.35 + smoothstep(70, 130, h) * 0.6, 0, 1)
      }
  }

  /** Left of the road the land ends: in a cliff where the road is high, in a beach where it is low. */
  private shore(sea: SeaConfig, h: number, road: number, left: number, x: number, z: number) {
    const high = road - sea.level
    const width = 22 + 26 * (1 - smoothstep(8, 18, high)) + this.noise.noise(x / 30, z / 30) * 7
    const land = lerp(h, road + this.noise.noise(x / 17, z / 17) * 0.8, smoothstep(-24, 4, left))
    return lerp(land, sea.level - 7, smoothstep(11, 11 + width, left))
  }

  /** Desert walls: up quickly beside the course, then in layers. */
  private cliffs(h: number, d: number, ridge: number) {
    h += (13 + ridge * 16) * smoothstep(17, 44, d)
    const layer = h / 8
    const flat = Math.floor(layer)
    return lerp(h, (flat + smoothstep(0.5, 1, layer - flat)) * 8, 0.85 * smoothstep(16, 34, d))
  }

  /** What there is to drive over where nobody built a road. Flat at the gates: cars are put down there. */
  private obstacles(w: WildConfig, x: number, z: number, index: number) {
    const { road, noise } = this
    let clear = Infinity
    for (const g of road.gates) clear = Math.min(clear, Math.abs(index - g) * ROAD_STEP)
    const s = road.surface[Math.round(index)]
    let h = 0
    if (s === 'sand') {
      // Waves run straight across, and calm down where the course bends.
      const bend = Math.abs(this.at(road.curvature, index))
      h = w.whoops * sin((index * ROAD_STEP * 6.283) / 16) * (1 - smoothstep(0.006, 0.02, bend)) + noise.noise(x / 13, z / 13) * 0.15
    } else if (s === 'rock') h = w.ledges * (smoothstep(-0.22, 0.22, noise.noise(x / 12, z / 12)) + noise.noise(x / 7 + 9, z / 7) * 0.4 - 0.5)
    else h = w.lumps * (noise.noise(x / 11, z / 11) + noise.noise(x / 6 + 5, z / 6) * 0.3)
    return h * smoothstep(7, 20, clear)
  }

  /** The course is never one thing: soft pools lie on hard dirt, hard lines cross the sand. */
  private patch(x: number, z: number, s: SurfaceId): SurfaceId {
    const n = this.noise.noise(x / 15 + 50, z / 15)
    if (s === 'dirt') return n > 0.34 ? 'sand' : s
    if (s === 'sand') return n < -0.3 ? 'dirt' : s
    return n > 0.5 ? 'sand' : s
  }

  /** Linear read of a per-sample road array at a fractional index. */
  at(a: Float32Array, index: number): number {
    const i = clamp(Math.floor(index), 0, this.road.count - 2)
    return a[i] + (a[i + 1] - a[i]) * (index - i)
  }

  /** Exact position relative to the centreline, starting from a nearby sample. */
  private project(x: number, z: number, i: number): RoadHit {
    const { road } = this
    let best = Infinity
    let index = i
    let lateral = 0
    for (let s = Math.max(0, i - 2); s <= Math.min(road.count - 2, i + 1); s++) {
      const ax = road.x[s]
      const az = road.z[s]
      const ex = road.x[s + 1] - ax
      const ez = road.z[s + 1] - az
      const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1)
      const dx = x - ax - ex * t
      const dz = z - az - ez * t
      const d = dx * dx + dz * dz
      if (d < best) {
        best = d
        index = s + t
        // Left of travel is +X when heading +Z.
        lateral = Math.sign(dx * ez - dz * ex) * Math.sqrt(d)
      }
    }
    return { index, lateral }
  }

  /** Where a point sits relative to the road, or null when it is far from it. */
  locate(x: number, z: number): RoadHit | null {
    const ix = Math.round((x - this.x0) / CELL)
    const iz = Math.round((z - this.z0) / CELL)
    if (ix < 0 || iz < 0 || ix > this.nx || iz > this.nz) return null
    const i = this.near[ix * (this.nz + 1) + iz]
    return i < 0 ? null : this.project(x, z, i)
  }

  surfaceAt(x: number, z: number): SurfaceId {
    if (this.arena) {
      const d = this.fromMiddle(x, z)
      if (d < this.arena.asphalt) return 'asphalt'
      if (d < this.arena.radius) return this.sample(this.snow, x, z) > 0.5 ? 'snow' : 'dirt'
    }
    if (this.land?.kind === 'port') return 'asphalt'
    if (this.lake && this.heightAt(x, z) < this.lake.level) return 'mud'
    const hit = this.locate(x, z)
    if (hit) {
      const e = Math.abs(hit.lateral) - this.at(this.road.half, hit.index)
      const s = this.road.surface[Math.round(hit.index)]
      if (this.wild && e < 0) return this.patch(x, z, s)
      if (e < 0) return s
      if (this.circuit) {
        const k = this.at(this.road.curvature, hit.index)
        if (s === 'asphalt' && e < KERB && isCorner(k)) return s
        // Whoever arrives too fast lands in the gravel.
        if (e > 2 && e < 11 && Math.abs(k) > 1 / 90 && Math.sign(hit.lateral) !== Math.sign(k)) return 'gravel'
        return e < 1 && s !== 'asphalt' ? 'gravel' : 'grass'
      }
      if (e < 1.6) return s === 'snow' ? 'deepSnow' : 'gravel'
    }
    if (this.wild) return 'gravel'
    if (this.sea) return this.isBeach(x, z) ? 'sand' : this.weather === 'snow' ? 'deepSnow' : 'grass'
    return this.sample(this.snow, x, z) > 0.5 ? 'deepSnow' : 'grass'
  }

  isBeach(x: number, z: number) {
    return !!this.sea && this.heightAt(x, z) < this.sea.level + 2.4
  }

  heightAt(x: number, z: number): number {
    return this.sample(this.heights, x, z)
  }

  /** Reads a grid the way the collider is triangulated, so visuals sit exactly on physics. */
  sample(a: Float32Array, x: number, z: number): number {
    const fx = clamp((x - this.x0) / CELL, 0, this.nx - 1e-3)
    const fz = clamp((z - this.z0) / CELL, 0, this.nz - 1e-3)
    const ix = Math.floor(fx)
    const iz = Math.floor(fz)
    const u = fx - ix
    const v = fz - iz
    const k = ix * (this.nz + 1) + iz
    const h10 = a[k + this.nz + 1]
    const h01 = a[k + 1]
    if (u + v < 1) {
      const h00 = a[k]
      return h00 + (h10 - h00) * u + (h01 - h00) * v
    }
    const h11 = a[k + this.nz + 2]
    return h11 + (h01 - h11) * (1 - u) + (h10 - h11) * (1 - v)
  }

  /** Half the width of a gate. Faster roads and hidden corners get wider ones. */
  gateHalf(g: number) {
    if (this.circuit) return this.road.half[g] + KERB + 0.6
    return this.road.half[g] + game.gateMargin + (this.sea || this.woods ? 3 : 0)
  }

  poseAt(index: number): Pose {
    const { road } = this
    const i = clamp(Math.round(index), 0, road.count - 1)
    return { x: road.x[i], y: road.y[i], z: road.z[i], yaw: road.yaw[i] }
  }

  /** Metres along the road for a sample index. */
  metres = (index: number) => index * ROAD_STEP

  addColliders(rapier: Rapier, world: RAPIER.World) {
    const sx = this.nx * CELL
    const sz = this.nz * CELL
    world.createCollider(
      rapier.ColliderDesc.heightfield(this.nz, this.nx, this.heights, { x: sx, y: 1, z: sz }, rapier.HeightFieldFlags.FIX_INTERNAL_EDGES)
        .setTranslation(this.x0 + sx / 2, 0, this.z0 + sz / 2)
        .setFriction(0.5)
        .setCollisionGroups(groups(GROUP_GROUND, 0xffff)),
    )
  }
}
