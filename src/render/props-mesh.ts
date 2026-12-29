import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { Prop, Props } from '../sim/props.ts'
import { rng } from '../sim/util.ts'
import { beam, box, merge, tint } from './geo.ts'

const BLOCK = 96

const pine = (frosted: boolean) => {
  const [a, b, c] = frosted ? ['#8fa39c', '#c9d4da', '#f1f3f8'] : ['#4c6239', '#5b7341', '#6f854a']
  const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 6, 1, true).rotateY(y).translate(0, y, 0)
  return merge([
    tint(new THREE.CylinderGeometry(0.13, 0.2, 1.4, 5, 1, true).translate(0, 0.6, 0), '#6b4c3a'),
    tint(cone(1.5, 2.3, 2.1), a),
    tint(cone(1.15, 2.0, 3.4), b),
    tint(cone(0.75, 1.8, 4.6), c),
  ])
}

/** Forest tree: tall, bare at eye level, so one looks between the trunks and not over the tops. */
const fir = (frosted: boolean) => {
  const [a, b, c] = frosted ? ['#75877f', '#b9c6ca', '#edf0f6'] : ['#34482f', '#3f5636', '#4d6740']
  const cone = (r: number, h: number, y: number, c: string) => tint(new THREE.ConeGeometry(r, h, 6, 1, true).rotateY(y).translate(0, y, 0), c)
  return merge([
    tint(new THREE.CylinderGeometry(0.12, 0.27, 6, 5, 1, true).translate(0, 2.8, 0), '#5f4a3a'),
    tint(beam([0, 2.3, 0], [0.7, 2.1, 0.3], 0.06), '#5f4a3a'),
    cone(2.0, 4.2, 5.6, a), cone(1.55, 3.8, 8.0, b), cone(0.95, 3.2, 10.4, c),
  ])
}

/** Saguaro: a trunk and two arms that never match. */
const cactus = () => {
  const g = '#5f7d4a'
  const limb = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, w: number, c = g) => tint(beam(a, b, w), c)
  return merge([
    tint(new THREE.CylinderGeometry(0.24, 0.28, 3.6, 7).translate(0, 1.7, 0), g),
    tint(new THREE.ConeGeometry(0.24, 0.3, 7).translate(0, 3.65, 0), '#7d9a5c'),
    limb([0.1, 1.5, 0], [0.85, 1.6, 0.05], 0.24), limb([0.8, 1.5, 0.05], [0.86, 2.7, 0.05], 0.26, '#6a8a52'),
    limb([-0.1, 1.9, 0], [-0.7, 2.0, -0.1], 0.22), limb([-0.66, 1.9, -0.1], [-0.7, 2.75, -0.1], 0.23, '#6a8a52'),
  ])
}

/** Umbrella pine: a bare trunk leaning from the wind, a flat crown. */
const stonePine = () => merge([
  tint(beam([0, -0.2, 0], [0.35, 4.4, 0], 0.3), '#7b553d'),
  tint(new THREE.CylinderGeometry(2.1, 2.5, 0.75, 8).translate(0.4, 4.5, 0), '#4d6a3a'),
  tint(new THREE.CylinderGeometry(0.9, 2.1, 0.7, 8).translate(0.4, 5.2, 0), '#678546'),
])

/** Cherry in flower, and the tall dark cedars behind it. */
const cherry = () => merge([
  tint(beam([0, -0.2, 0], [0.15, 2.1, 0], 0.3), '#5b4238'), tint(beam([0.1, 1.6, 0], [1.1, 3, 0.4], 0.16), '#5b4238'), tint(beam([0.1, 1.6, 0], [-0.9, 3.1, -0.4], 0.16), '#5b4238'),
  tint(new THREE.IcosahedronGeometry(1.7, 0).scale(1.15, 0.72, 1.1).translate(1, 3.7, 0.4), '#f2b6c6'), tint(new THREE.IcosahedronGeometry(1.6, 0).scale(1.1, 0.75, 1.15).translate(-1, 3.9, -0.4), '#f7cdd8'), tint(new THREE.IcosahedronGeometry(1.35, 0).scale(1.1, 0.7, 1.1).translate(0.1, 4.8, 0.1), '#fbe0e6'),
])
const cedar = () => {
  const cone = (r: number, h: number, y: number, c: string) => tint(new THREE.ConeGeometry(r, h, 6, 1, true).rotateY(y).translate(0, y, 0), c)
  return merge([tint(new THREE.CylinderGeometry(0.12, 0.26, 4, 5, 1, true).translate(0, 1.8, 0), '#6b4637'), cone(1.35, 3.6, 4.2, '#2f5141'), cone(1.1, 3.2, 6.3, '#386049'), cone(0.75, 2.9, 8.3, '#437052')])
}
/** The trees that shade the coffee: a high round crown, some of them in orange flower. */
const canopy = (flower: boolean) => merge([
  tint(beam([0, -0.2, 0], [0.3, 4.6, 0], 0.32), '#6e5a48'), tint(beam([0.2, 3, 0], [1.5, 5.2, 0.5], 0.17), '#6e5a48'),
  ...([[0, 6.2, 0, 2.3], [1.7, 5.5, 0.7, 1.7], [-1.6, 5.4, -0.6, 1.8]] as const).map(([x, y, z, s], i) => tint(new THREE.IcosahedronGeometry(s, 0).scale(1.15, 0.72, 1.15).translate(x, y, z), flower ? ['#d9662b', '#4f7f3a', '#e07a35'][i] : ['#4a7d38', '#3f6e33', '#578a40'][i])),
])

const boulder = (snowy: boolean) => {
  const g = new THREE.IcosahedronGeometry(1, 0)
  const r = rng(5)
  const p = g.attributes.position
  const moved = new Map<string, number>()
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join()
    if (!moved.has(key)) moved.set(key, 0.78 + r() * 0.4)
    const k = moved.get(key)!
    p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.85, p.getZ(i) * k)
  }
  const out = tint(g, P.rock)
  const n = out.attributes.normal
  const col = out.attributes.color as THREE.BufferAttribute
  const top = new THREE.Color(snowy ? P.snow : P.rockTop)
  const low = new THREE.Color(P.rockDark)
  for (let i = 0; i < n.count; i++) {
    if (n.getY(i) > 0.45) col.setXYZ(i, top.r, top.g, top.b)
    else if (n.getY(i) < -0.1) col.setXYZ(i, low.r, low.g, low.b)
  }
  return out
}

const rail = () => merge([
  tint(box(0.12, 1.0, 0.14 / 4, 0, 0.35, 0), '#6d5546'),
  tint(box(0.08, 0.2, 1.04, -0.02, 0.78, 0), '#c9b294'),
  tint(box(0.08, 0.16, 1.04, -0.02, 0.45, 0), '#b39b7d'),
])

/** White steel on white posts, as on every mountain road over there. */
const guard = () => merge([tint(box(0.1, 1.0, 0.03, 0.02, 0.35, 0), '#c9ccd0'), tint(box(0.07, 0.34, 1.04, -0.02, 0.72, 0), '#eceef0'), tint(box(0.09, 0.07, 1.04, -0.03, 0.72, 0), '#aeb4bb')])

/** Low whitewashed wall. Same length as a rail, so the collider fits. */
const parapet = () => merge([tint(box(0.3, 0.95, 1.02, 0, 0.35, 0), '#efe6d4'), tint(box(0.38, 0.1, 1.02, 0, 0.86, 0), '#cbb698')])

/** Stacked oil drums in rally colours. Unit radius at the base, so the collider fits. */
const barrels = () => {
  const parts: THREE.BufferGeometry[] = []
  const drum = (x: number, y: number, z: number, color: string) => {
    parts.push(tint(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 9).translate(x, y, z), color))
    parts.push(tint(new THREE.CylinderGeometry(0.375, 0.375, 0.12, 9, 1, true).translate(x, y, z), '#f4ead8'))
  }
  for (let i = 0; i < 6; i++) drum(Math.cos((i / 6) * 6.283) * 0.62, 0.3, Math.sin((i / 6) * 6.283) * 0.62, i % 2 ? P.paint : P.cladding)
  for (let i = 0; i < 3; i++) drum(Math.cos((i / 3) * 6.283) * 0.36, 1.02, Math.sin((i / 3) * 6.283) * 0.36, i % 2 ? P.cladding : P.paint)
  drum(0, 1.74, 0, P.paint)
  return merge(parts)
}

const pole = () => merge([
  tint(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 5).translate(0, 0.4, 0), '#f2e9d8'),
  tint(new THREE.CylinderGeometry(0.066, 0.066, 0.2, 5).translate(0, 0.68, 0), P.paint),
])

/** Dark board with two pale arrowheads pointing to +X (left when seen by the driver). */
const chevron = () => {
  const parts = [
    tint(box(1.5, 0.75, 0.05, 0, 1.45, 0), P.cladding),
    tint(box(0.08, 1.3, 0.08, 0.5, 0.5, 0.05), '#6d5546'),
    tint(box(0.08, 1.3, 0.08, -0.5, 0.5, 0.05), '#6d5546'),
  ]
  for (const x of [-0.32, 0.34])
    parts.push(
      tint(beam([x + 0.18, 1.45, -0.04], [x - 0.14, 1.74, -0.04], 0.03, 0.17), '#ffd75e'),
      tint(beam([x + 0.18, 1.45, -0.04], [x - 0.14, 1.16, -0.04], 0.03, 0.17), '#ffd75e'),
    )
  return merge(parts)
}

const hut = (wall = '#b3a38f', roof = '#5a5263') => {
  const g = new THREE.BufferGeometry()
  const [w, d, y0, y1] = [3.1, 4.1, 2.9, 5.0]
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -w, y0, -d, 0, y1, -d, 0, y1, d, -w, y0, -d, 0, y1, d, -w, y0, d,
    w, y0, -d, w, y0, d, 0, y1, d, w, y0, -d, 0, y1, d, 0, y1, -d,
    -w, y0, d, 0, y1, d, w, y0, d, -w, y0, -d, w, y0, -d, 0, y1, -d,
  ], 3))
  return merge([
    tint(box(5.2, 4, 7.2, 0, 1, 0), wall),
    tint(g, roof),
    tint(box(0.1, 1.9, 1.1, 2.6, 1.0, 0.6), '#5e4334'),
    tint(box(0.1, 0.8, 0.9, 2.6, 1.8, -1.9), '#ffcf7a'),
    tint(box(0.1, 0.8, 0.9, -2.6, 1.8, -1.4), '#ffcf7a'),
    tint(box(0.7, 1.4, 0.7, 1.2, 4.6, -2.4), '#8d7f72'),
  ])
}

function banner(text: string, bg: string, fg: string) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = bg
  g.fillRect(0, 0, 1024, 96)
  g.fillStyle = fg
  g.font = 'italic 900 70px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, 512, 52, 980)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export type Country = 'mountain' | 'desert' | 'coast' | 'forest' | 'japan' | 'cloud'

export class PropsMesh {
  readonly group = new THREE.Group()
  private blocks: { mesh: THREE.InstancedMesh; x: number; z: number; range: number }[] = []
  private flags: THREE.MeshBasicMaterial[] = []

  constructor(props: Props, stageName: string, country: Country) {
    const lambert = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    const both = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })

    const place = (m: THREE.Object3D, p: Prop) => {
      m.position.set(p.x, p.y, p.z)
      m.rotation.set(0, p.yaw, 0)
      m.scale.setScalar(p.scale)
    }
    const shade = (p: Prop, c: THREE.Color) => c.setScalar(0.84 + p.tone * 0.3)
    const green = props.trees.filter((t) => t.frost < 0.5)
    // Two kinds stand among each other, sorted by a number every tree has anyway.
    const mixed = country === 'japan' ? ([[cherry(), 0.3], [cedar(), 1]] as const) : country === 'cloud' ? ([[canopy(true), 0.12], [canopy(false), 1]] as const) : null
    if (mixed) for (const [n, [geo, to]] of mixed.entries()) this.instance(green.filter((t) => t.tone < to && t.tone >= (n ? mixed[n - 1][1] : 0)), geo, lambert, 420, place, (p, c) => c.setScalar(0.86 + (p.yaw / 6.28) * 0.28), true)
    else this.instance(green, { mountain: () => pine(false), desert: cactus, coast: stonePine, forest: () => fir(false) }[country as 'mountain'](), lambert, 420, place, shade, true)
    this.instance(props.trees.filter((t) => t.frost >= 0.5), country === 'forest' ? fir(true) : pine(true), lambert, 420, place, shade, true)
    this.instance(props.rocks.filter((t) => !t.snowy), boulder(false), lambert, 260, place, shade, true)
    this.instance(props.rocks.filter((t) => t.snowy), boulder(true), lambert, 260, place, shade, true)
    this.instance(props.barrels, barrels(), lambert, 400, place, undefined, true)
    this.instance(props.huts, country === 'coast' ? hut('#f8f1e3', '#c4603c') : hut(), lambert, 500, place, undefined, true)
    this.instance(props.poles, pole(), lambert, 230, (m, p) => {
      place(m, p)
      m.scale.set(1, p.scale, 1)
    })
    this.instance(props.rails, country === 'coast' ? parapet() : country === 'japan' ? guard() : rail(), lambert, 300, (m, p) => {
      m.position.set(p.x, p.y, p.z)
      m.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
      m.scale.set(1, 1, p.length)
    }, undefined, true)
    this.instance(props.chevrons, chevron(), both, 320, (m, p) => {
      place(m, p)
      m.scale.x = p.left ? 1 : -1
    })

    for (const g of props.gates) {
      const root = new THREE.Group()
      const [cos, sin] = [Math.cos(g.yaw), Math.sin(g.yaw)]
      const side = (s: number) => ({ x: g.x + cos * s * g.half, z: g.z - sin * s * g.half, y: s > 0 ? g.leftY : g.rightY })
      const cloth = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
      this.flags.push(cloth)
      if (g.kind === 'check') {
        for (const s of [1, -1]) {
          const p = side(s)
          const mast = new THREE.Mesh(merge([tint(box(0.09, 4.4, 0.09, 0, 2.0, 0), '#3b3742')]), lambert)
          mast.position.set(p.x, p.y, p.z)
          const shape = new THREE.Shape([[0, 1.1], [0.95, 1.5], [1.05, 3.5], [0.7, 4.15], [0, 4.2]].map(([x, y]) => new THREE.Vector2(x * s, y)))
          const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape), cloth)
          flag.position.copy(mast.position)
          flag.rotation.y = mast.rotation.y = g.yaw
          mast.castShadow = flag.castShadow = true
          root.add(mast, flag)
        }
      } else {
        const [l, r] = [side(1), side(-1)]
        const top = Math.max(l.y, r.y) + 5.2
        const posts = merge([
          tint(beam([l.x, l.y - 0.5, l.z], [l.x, top + 0.7, l.z], 0.34), P.cladding),
          tint(beam([r.x, r.y - 0.5, r.z], [r.x, top + 0.7, r.z], 0.34), P.cladding),
        ])
        const frame = new THREE.Mesh(posts, lambert)
        frame.castShadow = true
        const start = g.kind === 'start'
        cloth.map = banner(start ? `LOOSEAPEX   ${stageName.toUpperCase()}` : 'FINISH   FINISH   FINISH', start ? P.paint : '#f4ead8', start ? '#fff3dc' : '#2a2831')
        cloth.side = THREE.FrontSide
        const w = g.half * 2
        for (const flip of [0, Math.PI]) {
          const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.3), cloth)
          sheet.position.set((l.x + r.x) / 2, top, (l.z + r.z) / 2)
          sheet.rotation.y = g.yaw + flip
          sheet.translateZ(0.02)
          sheet.castShadow = flip === 0
          root.add(sheet)
        }
        root.add(frame)
      }
      this.group.add(root)
    }
    this.setNextGate(1)
  }

  /** The next gate burns bright, passed ones go quiet. */
  setNextGate(next: number) {
    this.flags.forEach((m, i) => {
      if (m.map) return
      m.color.set(i === next ? '#ff5a1f' : i < next ? '#8b8794' : '#f6d9b0')
    })
  }

  private instance<T extends Prop>(items: T[], geo: THREE.BufferGeometry, mat: THREE.Material, range: number, place: (m: THREE.Object3D, p: T) => void, color?: (p: T, c: THREE.Color) => THREE.Color, shadow = false) {
    const cells = new Map<string, T[]>()
    for (const p of items) {
      const key = `${Math.floor(p.x / BLOCK)},${Math.floor(p.z / BLOCK)}`
      const list = cells.get(key)
      if (list) list.push(p)
      else cells.set(key, [p])
    }
    const dummy = new THREE.Object3D()
    const c = new THREE.Color()
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length)
      list.forEach((p, i) => {
        place(dummy, p)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        if (color) mesh.setColorAt(i, color(p, c))
      })
      mesh.castShadow = shadow
      mesh.matrixAutoUpdate = false
      mesh.computeBoundingSphere()
      const { center } = mesh.boundingSphere!
      this.blocks.push({ mesh, x: center.x, z: center.z, range })
      this.group.add(mesh)
    }
  }

  cull(x: number, z: number, scale: number) {
    for (const b of this.blocks) {
      const r = b.range * scale + 60
      b.mesh.visible = (b.x - x) ** 2 + (b.z - z) ** 2 < r * r
    }
  }
}
