import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { SurfaceId } from '../config/surfaces.ts'
import { CELL, isCorner, KERB, type Terrain } from '../sim/terrain.ts'
import { clamp, lerp, smoothstep } from '../sim/util.ts'
import { addGroundDetail } from './ground-detail.ts'

const CHUNK = 32

const c = (hex: string) => new THREE.Color(hex)
const grass = c(P.grass)
const dry = c(P.grassDry)
const rock = c(P.rock)
const rockDark = c(P.rockDark)
const snow = c(P.snow)
const snowShade = c('#c8cfe2')
const gravel = c(P.gravel)
const dirt = c(P.dirt)
const asphalt = c(P.asphalt)
const sand = c(P.sand)
const ledge = c(P.ledge)
const quay = c('#9a9690')
const pavement = c('#b3a795')

/** Everything static on the ground, cut into chunks that can be culled by distance. */
export class TerrainMesh {
  readonly group = new THREE.Group()
  private chunks: { mesh: THREE.Mesh; x: number; z: number }[] = []

  constructor(t: Terrain) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    addGroundDetail(material)
    for (let cx = 0; cx < t.nx / CHUNK; cx++)
      for (let cz = 0; cz < t.nz / CHUNK; cz++) {
        if (t.sea && drowned(t, cx * CHUNK, cz * CHUNK)) continue
        const mesh = new THREE.Mesh(chunkGeometry(t, cx * CHUNK, cz * CHUNK), material)
        mesh.receiveShadow = true
        this.add(mesh)
      }
    const road = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    addGroundDetail(road)
    // On a loop the last piece ends where the first began.
    const end = t.road.lap ? t.road.to : t.road.count - 1
    for (let i = t.road.from; !t.wild && i < end; i += 40) {
      const mesh = new THREE.Mesh(roadGeometry(t, i, Math.min(i + 40, end)), road)
      mesh.receiveShadow = true
      // Before the ground it covers.
      mesh.renderOrder = -1
      this.add(mesh)
    }
  }

  private add(mesh: THREE.Mesh) {
    mesh.geometry.computeBoundingSphere()
    const { center } = mesh.geometry.boundingSphere!
    mesh.matrixAutoUpdate = false
    this.chunks.push({ mesh, x: center.x, z: center.z })
    this.group.add(mesh)
  }

  /** Hide what the fog hides anyway. */
  cull(x: number, z: number, range: number) {
    const r = range + 46
    for (const k of this.chunks) k.mesh.visible = (k.x - x) ** 2 + (k.z - z) ** 2 < r * r
  }
}

/** Nothing of this chunk shows through the water. */
function drowned(t: Terrain, ix0: number, iz0: number) {
  for (let ix = ix0; ix <= ix0 + CHUNK; ix += 4)
    for (let iz = iz0; iz <= iz0 + CHUNK; iz += 4) if (t.heights[ix * (t.nz + 1) + iz] > t.sea!.level - 5) return false
  return true
}

const indexCache = new Map<string, THREE.BufferAttribute>()
function gridIndex(n: number, skirt: boolean) {
  const key = `${n}${skirt}`
  const hit = indexCache.get(key)
  if (hit) return hit
  const w = n + 1
  const idx: number[] = []
  for (let x = 0; x < n; x++)
    for (let z = 0; z < n; z++) {
      const a = x * w + z
      // Same diagonal as the physics heightfield.
      idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  if (skirt) {
    // One lowered copy of the border hides cracks next to finer chunks.
    let s = w * w
    const edge = (at: (i: number) => number) => {
      for (let i = 0; i < n; i++) {
        const [a, b] = [at(i), at(i + 1)]
        idx.push(a, b, s + i, b, s + i + 1, s + i, a, s + i, b, b, s + i, s + i + 1)
      }
      s += w
    }
    edge((i) => i)
    edge((i) => n * w + i)
    edge((i) => i * w)
    edge((i) => i * w + n)
  }
  const attr = new THREE.BufferAttribute(Uint16Array.from(idx), 1)
  indexCache.set(key, attr)
  return attr
}

function chunkGeometry(t: Terrain, ix0: number, iz0: number) {
  let close = Infinity
  for (let ix = ix0; ix <= ix0 + CHUNK; ix += 2)
    for (let iz = iz0; iz <= iz0 + CHUNK; iz += 2) close = Math.min(close, t.edge[ix * (t.nz + 1) + iz])
  const step = close < 16 ? 1 : 4
  const n = CHUNK / step
  const w = n + 1
  const pos: number[] = []
  const col: number[] = []
  const out = new THREE.Color()
  const vertex = (i: number, j: number, drop: number) => {
    const ix = ix0 + i * step
    const iz = iz0 + j * step
    const k = ix * (t.nz + 1) + iz
    pos.push(t.x0 + ix * CELL, t.heights[k] - drop, t.z0 + iz * CELL)
    shade(t, ix, iz, out)
    col.push(out.r, out.g, out.b)
  }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) vertex(i, j, 0)
  if (step > 1) {
    for (let j = 0; j < w; j++) vertex(0, j, 5)
    for (let j = 0; j < w; j++) vertex(n, j, 5)
    for (let i = 0; i < w; i++) vertex(i, 0, 5)
    for (let i = 0; i < w; i++) vertex(i, n, 5)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(gridIndex(n, step > 1))
  return g
}

function shade(t: Terrain, ix: number, iz: number, out: THREE.Color) {
  const W = t.nz + 1
  const h = (x: number, z: number) => t.heights[clamp(x, 0, t.nx) * W + clamp(z, 0, t.nz)]
  const k = ix * W + iz
  const y = t.heights[k]
  const slope = Math.hypot(h(ix + 1, iz) - h(ix - 1, iz), h(ix, iz + 1) - h(ix, iz - 1)) / (2 * CELL)
  const x = ix * CELL
  const z = iz * CELL
  const patch = t.noise.fbm(x / 34 + 80, z / 34, 3) * 0.5 + 0.5
  const grain = t.noise.noise(x / 5 + 9, z / 5) * 0.5 + 0.5

  out.copy(grass).lerp(dry, smoothstep(0.32, 0.72, patch))
  const bare = smoothstep(0.62, 0.95, slope + (grain - 0.5) * 0.25)
  out.lerp(grain > 0.55 ? rock : rockDark, bare)
  const edge = t.edge[k]
  const floor = t.arena && Math.hypot(t.x0 + x - t.arena.x, t.z0 + z - t.arena.z)
  if (t.land?.kind === 'port') {
    // Concrete round the yard, and the wall of the quay under it.
    out.copy(floor! < t.arena!.radius || edge < 1 ? asphalt : quay).multiplyScalar(lerp(0.93, 1.05, grain) * (y < -1 ? 0.7 : 1))
    return
  }
  if (t.arena && floor! < t.arena.radius) {
    if (floor! < t.arena.asphalt) out.copy(asphalt)
    else if (t.snow[k] > 0.5) out.copy(patch > 0.5 ? snow : snowShade)
    else out.copy(dirt).lerp(gravel, patch * 0.6)
    out.multiplyScalar(lerp(0.92, 1.05, grain))
    return
  }
  if (t.wild) {
    if (edge < 0) {
      const s = t.surfaceAt(t.x0 + x, t.z0 + z)
      out.copy(s === 'sand' ? sand : s === 'rock' ? ledge : dirt)
      if (s === 'rock') out.lerp(rockDark, smoothstep(0.12, 0.4, slope) * 0.7)
    } else {
      // Layers in the cliffs, the same ones all over the map.
      const band = Math.sin(y * 0.9 + patch * 2.5) * 0.5 + 0.5
      out.lerp(band > 0.5 ? rock : rockDark, 0.75 * smoothstep(0.35, 0.8, slope))
      if (band > 0.86) out.lerp(sand, 0.4 * smoothstep(0.35, 0.8, slope))
    }
  } else if (t.circuit) {
    if (edge < 14 && t.surfaceAt(t.x0 + x, t.z0 + z) === 'gravel') out.copy(gravel).lerp(sand, 0.45)
  } else if (t.inTown(t.near[k]) && edge < 15) {
    // Stone pavements up to the doors.
    out.lerp(pavement, 0.95 * smoothstep(15, 12, edge + grain * 2))
  } else if (edge < 5) {
    const near = t.locate(t.x0 + x, t.z0 + z)
    const loose = near && ['dirt', 'mud', 'wetDirt'].includes(t.road.surface[Math.round(near.index)]) ? dirt : gravel
    out.lerp(loose, 0.75 * smoothstep(4.5, 1.5, edge + grain))
  }
  if (t.sea) {
    const above = y - t.sea.level
    out.lerp(sand, 1 - smoothstep(1.8, 3.2, above + (grain - 0.5) * 1.4))
    // Wet sand, and a line of foam where the water ends.
    if (above < 0.7) out.multiplyScalar(0.78)
    if (Math.abs(above) < 0.45) out.lerp(snow, 0.75)
  }
  const white = smoothstep(0.42, 0.56, t.snow[k] + (grain - 0.5) * 0.12) * (1 - 0.75 * smoothstep(0.95, 1.3, slope))
  if (white > 0) out.lerp(patch > 0.5 ? snow : snowShade, white)

  // Baked occlusion: hollows go darker and cooler, crests catch light.
  const around = (h(ix + 4, iz) + h(ix - 4, iz) + h(ix, iz + 4) + h(ix, iz - 4)) / 4
  out.multiplyScalar(clamp(1 + (y - around) * 0.07, 0.72, 1.12) * lerp(0.94, 1.05, grain))
}

type Strip = [from: number, to: number, color: string, dashed?: boolean]
/** Cross-sections, in fractions of the half width; beyond 1 is metres of shoulder. */
const track: Strip[] = [[-1, -0.965, P.asphaltLine], [-0.965, -0.3, P.asphalt], [-0.3, 0.3, P.asphaltWorn], [0.3, 0.965, P.asphalt], [0.965, 1, P.asphaltLine]]
const sections: Partial<Record<SurfaceId, Strip[]>> = {
  asphalt: [
    [-1, -0.95, P.asphalt], [-0.95, -0.91, P.asphaltLine], [-0.91, -0.015, P.asphalt],
    [-0.015, 0.015, P.asphaltLine, true], [0.015, 0.91, P.asphalt], [0.91, 0.95, P.asphaltLine], [0.95, 1, P.asphalt],
  ],
  dirt: [
    [-1, -0.62, '#a98a69'], [-0.62, -0.26, '#84643f'], [-0.26, 0.2, '#b89a76'], [0.2, 0.58, '#876847'], [0.58, 1, '#a98a69'],
  ],
  mud: [
    [-1, -0.62, '#6a5340'], [-0.62, -0.26, '#46362a'], [-0.26, 0.2, '#5f4a39'], [0.2, 0.58, '#433428'], [0.58, 1, '#6a5340'],
  ],
  wet: [
    [-1, -0.95, '#4b4b55'], [-0.95, -0.91, '#cfd3d2'], [-0.91, -0.62, '#4b4b55'], [-0.62, -0.3, '#5d626d'], [-0.3, -0.015, '#474751'],
    [-0.015, 0.015, '#cfd3d2', true], [0.015, 0.3, '#474751'], [0.3, 0.62, '#5d626d'], [0.62, 0.91, '#4b4b55'], [0.91, 0.95, '#cfd3d2'], [0.95, 1, '#4b4b55'],
  ],
  wetDirt: [
    [-1, -0.62, '#7d6450'], [-0.62, -0.26, '#5d4738'], [-0.26, 0.2, '#755c48'], [0.2, 0.58, '#5b4536'], [0.58, 1, '#7d6450'],
  ],
  snow: [
    [-1, -0.6, '#eef1f8'], [-0.6, -0.24, '#aeb9d4'], [-0.24, 0.22, '#e8ecf6'], [0.22, 0.58, '#b0bcd6'], [0.58, 1, '#eef1f8'],
  ],
}

function roadGeometry(t: Terrain, from: number, to: number) {
  const { road } = t
  const pos: number[] = []
  const col: number[] = []
  const color = new THREE.Color()
  const point = (i: number, d: number, lift: number) => {
    const x = road.x[i] + Math.cos(road.yaw[i]) * d
    const z = road.z[i] - Math.sin(road.yaw[i]) * d
    pos.push(x, t.heightAt(x, z) + lift, z)
  }
  const quad = (i: number, a0: number, b0: number, a1: number, b1: number, la: number, lb: number) => {
    point(i, a0, la)
    point(i + 1, a1, la)
    point(i, b0, lb)
    point(i, b0, lb)
    point(i + 1, a1, la)
    point(i + 1, b1, lb)
    for (let n = 0; n < 6; n++) col.push(color.r, color.g, color.b)
  }
  for (let i = from; i < to; i++) {
    const s = road.surface[i]
    const wear = 0.95 + 0.1 * (t.noise.noise(i / 3, 5) * 0.5 + 0.5)
    const [h0, h1] = [road.half[i], road.half[i + 1]]
    for (const [a, b, hex, dashed] of t.circuit && s === 'asphalt' ? track : sections[s]!) {
      // Wheel tracks wander; painted lines do not.
      const drift = (k: number, f: number) => (s === 'asphalt' || s === 'wet' || Math.abs(f) === 1 ? f : f + 0.09 * t.noise.noise(k / 7, f * 9))
      // Standing water shows the sky.
      const puddle = s === 'mud' ? 0.34 : s === 'wetDirt' ? 0.5 : s === 'wet' && b - a > 0.2 ? 0.44 : 9
      const wet = Math.abs(a + b) < 1.4 && t.noise.noise(i / 3, a * 4) > puddle
      color.set(wet ? (s === 'wet' ? '#8794a0' : '#8d9088') : dashed && i % 6 >= 3 ? (s === 'wet' ? '#474751' : P.asphalt) : hex).multiplyScalar(wear)
      quad(i, drift(i, a) * h0, drift(i, b) * h0, drift(i + 1, a) * h1, drift(i + 1, b) * h1, 0.035, 0.035)
    }
    if (t.circuit && s === 'asphalt') {
      if (!isCorner(road.curvature[i])) continue
      color.set(i % 2 ? '#d8432c' : '#f2ece0')
      quad(i, h0, h0 + KERB, h1, h1 + KERB, 0.05, 0.07)
      quad(i, -h0 - KERB, -h0, -h1 - KERB, -h1, 0.07, 0.05)
      continue
    }
    color.set(s === 'snow' ? '#f4f5fa' : s === 'dirt' ? (t.woods ? '#6f5a42' : '#927556') : s === 'wetDirt' ? '#614c3b' : t.inTown(i) ? '#c9bfae' : P.gravel).multiplyScalar(wear)
    const rim = s === 'snow' ? 0.16 : 0.035
    const out = 1.4 + 0.5 * t.noise.noise(i / 2.3, 1)
    const out1 = 1.4 + 0.5 * t.noise.noise((i + 1) / 2.3, 1)
    quad(i, h0, h0 + 0.6, h1, h1 + 0.6, 0.035, rim)
    quad(i, h0 + 0.6, h0 + out, h1 + 0.6, h1 + out1, rim, 0.0)
    quad(i, -h0 - 0.6, -h0, -h1 - 0.6, -h1, rim, 0.035)
    quad(i, -h0 - out, -h0 - 0.6, -h1 - out1, -h1 - 0.6, 0.0, rim)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}
