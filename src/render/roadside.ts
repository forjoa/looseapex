import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import { CELL, type Terrain } from '../sim/terrain.ts'
import { rng } from '../sim/util.ts'
import { box, merge, tint } from './geo.ts'

/** Metres between marker poles once these fill the gaps. The whoosh follows the same rhythm. */
export const POLE_SPACING = 12

const blade = (x: number, z: number, h: number, lean: number, color: string) =>
  tint(new THREE.ConeGeometry(0.09, h, 3, 1, true).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z), color)
const tuft = () => merge([blade(0, 0, 0.62, 0.1, '#8d9a4c'), blade(0.16, 0.08, 0.45, -0.4, '#a9a355'), blade(-0.15, 0.05, 0.5, 0.45, '#7a8a43'), blade(0.02, -0.16, 0.38, 0.15, '#b7a75c')])
const stub = (dry: boolean) => {
  const [a, b, c] = dry ? ['#c2a05a', '#d6b670', '#a98a4c'] : ['#8b7a5e', '#a08d6d', '#75674f']
  return merge([blade(0, 0, 0.5, 0.15, a), blade(0.12, 0.06, 0.36, -0.35, b), blade(-0.1, -0.08, 0.3, 0.4, c)])
}
const stone = () => tint(new THREE.IcosahedronGeometry(0.2, 0).scale(1.2, 0.7, 1), P.rockTop)
const pole = (height: number) => merge([
  tint(box(0.1, 0.9 * height, 0.1, 0, 0.4 * height, 0), '#f2e9d8'),
  tint(box(0.13, 0.2, 0.13, 0, 0.68 * height, 0), '#e4471f'),
])

/**
 * Grass, stones and extra poles along the verge. Purely visual: nothing here collides, and it
 * uses its own random numbers, so the stage underneath stays exactly the same.
 */
export class Roadside {
  readonly group = new THREE.Group()
  private blocks: { mesh: THREE.InstancedMesh; x: number; z: number; range: number }[] = []

  constructor(t: Terrain) {
    const r = rng(4177)
    const { road } = t
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
    const kinds = { tuft: tuft(), stub: stub(!!t.wild), stone: stone(), pole: pole(1), tall: pole(1.7) }
    const dummy = new THREE.Object3D()
    const BLOCK = 30
    for (let from = road.from; from < road.to; from += BLOCK) {
      const lists: Record<keyof typeof kinds, THREE.Matrix4[]> = { tuft: [], stub: [], stone: [], pole: [], tall: [] }
      const put = (kind: keyof typeof kinds, i: number, side: number, out: number, scale: number, yaw: number) => {
        const d = side * (road.half[i] + out)
        const x = road.x[i] + Math.cos(road.yaw[i]) * d
        const z = road.z[i] - Math.sin(road.yaw[i]) * d
        // Another leg of the road may pass here.
        if (!t.wild && t.sample(t.edge, x, z) < Math.min(out, 2) * 0.4) return
        if (t.isBeach(x, z)) return
        dummy.position.set(x, t.heightAt(x, z) - 0.03, z)
        dummy.rotation.set(0, yaw, 0)
        dummy.scale.setScalar(scale)
        dummy.updateMatrix()
        lists[kind].push(dummy.matrix.clone())
      }
      for (let i = from; i < Math.min(from + BLOCK, road.to); i++) {
        if (t.inTown(i)) continue
        const snow = road.surface[i] === 'snow'
        for (const side of [1, -1]) {
          for (let n = 0; n < 3; n++) {
            const out = t.wild ? r() * 14 - 11 : (t.circuit ? 2 : 0.9) + r() ** 1.6 * 8
            const stony = r() < (road.surface[i] === 'dirt' || road.surface[i] === 'wetDirt' ? 0.35 : 0.15)
            put(stony ? 'stone' : snow || t.wild ? 'stub' : 'tuft', i, side, out, 0.7 + r() * 0.9, r() * 6.28)
          }
          // The stage puts poles every 24 m (16 m on snow); these stand halfway.
          const every = snow ? 8 : 12
          if (!t.wild && !t.circuit && i > 4 && i < road.count - 4 && (i - 4) % every === every / 2) put(snow ? 'tall' : 'pole', i, side, 0.9, 1, road.yaw[i])
        }
      }
      for (const [kind, list] of Object.entries(lists) as [keyof typeof kinds, THREE.Matrix4[]][]) {
        if (!list.length) continue
        const mesh = new THREE.InstancedMesh(kinds[kind], material, list.length)
        list.forEach((m, i) => mesh.setMatrixAt(i, m))
        mesh.receiveShadow = false
        mesh.matrixAutoUpdate = false
        mesh.computeBoundingSphere()
        const { center } = mesh.boundingSphere!
        this.blocks.push({ mesh, x: center.x, z: center.z, range: kind === 'pole' || kind === 'tall' ? 200 : 95 })
        this.group.add(mesh)
      }
    }
  }

  cull(x: number, z: number, scale: number) {
    for (const b of this.blocks) {
      const r = b.range * scale + 15 * CELL
      b.mesh.visible = (b.x - x) ** 2 + (b.z - z) ** 2 < r * r
    }
  }
}
