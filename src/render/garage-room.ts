import * as THREE from 'three'
import { beam, box, merge, tint } from './geo.ts'

/** The walls, metres from the car: behind it, past it, and the two the camera comes in through. */
const BACK = -5.6
const FAR = 5.2
const FRONT = 10
const NEAR = -11
const HIGH = 3.7
/** From the lamps over the bonnet, which is the side the camera stands on. */
const lampsAt = new THREE.Vector3(-0.42, 1, 0.5).normalize()

type Part = THREE.BufferGeometry
const tube = (r: number, h: number, x: number, y: number, z: number, n = 12) => new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z)
/** A disc on the back wall. */
const round = (r: number, d: number, x: number, y: number, z: number, n = 16) => new THREE.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2).translate(x, y, z)
/** A flat piece that is only there from one side: whoever stands behind a wall looks through it. */
const sheet = (w: number, h: number, x: number, y: number, z: number, ry = 0, rx = 0) => new THREE.PlaneGeometry(w, h).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ'))).translate(x, y, z)

function shell(): Part {
  const parts: Part[] = []
  const wide = FAR - NEAR
  const deep = FRONT - BACK
  const [cx, cz] = [(FAR + NEAR) / 2, (FRONT + BACK) / 2]
  // Slabs of concrete, no two quite the same grey, and a mat in the middle for the car.
  for (let x = NEAR; x < FAR; x += 2.7) for (let z = BACK; z < FRONT; z += 2.6) {
    const shade = 0.2 + 0.018 * Math.sin(x * 12.9 + z * 78.2)
    parts.push(tint(sheet(Math.min(2.68, FAR - x), Math.min(2.58, FRONT - z), x + Math.min(1.35, (FAR - x) / 2), 0, z + Math.min(1.3, (FRONT - z) / 2), 0, -Math.PI / 2), new THREE.Color(shade, shade * 0.86, shade * 0.9)))
  }
  parts.push(tint(sheet(wide, deep, cx, -0.012, cz, 0, -Math.PI / 2), '#3a3238'))
  for (const s of [-1, 1]) {
    parts.push(tint(sheet(0.1, 6, s * 1.55, 0.006, 0, 0, -Math.PI / 2), '#f2b632'))
    parts.push(tint(sheet(3.2, 0.1, 0, 0.006, s * 2.95, 0, -Math.PI / 2), '#f2b632'))
  }
  // Teal to the waist, a line, and cream above it.
  const wall = (length: number, x: number, z: number, ry: number) => {
    const [nx, nz] = [Math.sin(ry) * 0.01, Math.cos(ry) * 0.01]
    parts.push(tint(sheet(length, 1.25, x, 0.625, z, ry), '#286264'), tint(sheet(length, HIGH - 1.25, x, (HIGH + 1.25) / 2, z, ry), '#c79a72'), tint(sheet(length, 0.08, x + nx, 1.25, z + nz, ry), '#e8633a'), tint(sheet(length, 0.14, x + nx, 0.07, z + nz, ry), '#2a2530'))
  }
  wall(wide, cx, BACK, 0)
  wall(deep, FAR, cz, -Math.PI / 2)
  wall(wide, cx, FRONT, Math.PI)
  wall(deep, NEAR, cz, Math.PI / 2)
  parts.push(tint(sheet(wide, deep, cx, HIGH, cz, 0, Math.PI / 2), '#6b5148'))
  return merge(parts)
}

function furniture(): Part {
  const parts: Part[] = []
  const add = (color: string, ...g: Part[]) => parts.push(...g.map((x) => tint(x, color)))
  for (let x = NEAR + 1; x < FAR; x += 2.4) add('#4a3733', box(0.16, 0.24, FRONT - BACK, x, HIGH - 0.12, (FRONT + BACK) / 2))

  // The bench along the back, and the tools over it, each in its place.
  add('#a8693c', box(3.6, 0.1, 0.8, -1.2, 0.95, BACK + 0.45))
  add('#3a3540', ...[-2.85, -1.2, 0.45].map((x) => box(0.1, 0.9, 0.7, x, 0.45, BACK + 0.45)), box(3.4, 0.05, 0.6, -1.2, 0.28, BACK + 0.45))
  add('#8a5a38', box(3.3, 1.15, 0.05, -1.2, 1.95, BACK + 0.04))
  for (let i = 0; i < 6; i++) add(i % 2 ? '#c9ced6' : '#9aa1ad', box(0.06, 0.34 + i * 0.06, 0.04, -2.6 + i * 0.26, 2.05, BACK + 0.1), round(0.07, 0.04, -2.6 + i * 0.26, 2.23 + i * 0.03, BACK + 0.1, 8))
  for (let i = 0; i < 4; i++) add(['#e8633a', '#f2b632', '#3f9aa0', '#d8434e'][i], box(0.07, 0.2, 0.06, -0.85 + i * 0.22, 1.72, BACK + 0.1))
  add('#c9ced6', ...[0, 1, 2, 3].map((i) => box(0.03, 0.28, 0.03, -0.85 + i * 0.22, 1.96, BACK + 0.1)))
  add('#d8434e', box(0.5, 0.24, 0.3, -2.3, 1.12, BACK + 0.4))
  add('#8d94a1', box(0.34, 0.2, 0.3, 0.2, 1.1, BACK + 0.55), box(0.08, 0.22, 0.34, 0.2, 1.22, BACK + 0.62))
  add('#f2e6cf', tube(0.06, 0.13, -0.6, 1.065, BACK + 0.5))

  // The chest of drawers, red as they all are.
  const [tx, tz] = [1.75, BACK + 0.5]
  add('#c22f2c', box(1.2, 1.15, 0.7, tx, 0.72, tz), box(1.1, 0.34, 0.6, tx, 1.49, tz))
  for (let i = 0; i < 5; i++) add('#e9dccb', box(0.9, 0.035, 0.05, tx, 0.36 + i * 0.2, tz + 0.37))
  add('#26222c', ...[-0.5, 0.5].map((x) => round(0.09, 0.08, tx + x, 0.09, tz + 0.2, 10)))

  // Wheels, standing in a pile and hanging on the wall.
  for (const [px, pz, n] of [[3.6, BACK + 0.75, 4], [4.35, BACK + 1.5, 3]] as const) for (let i = 0; i < n; i++) {
    add('#25222a', new THREE.TorusGeometry(0.26, 0.115, 8, 18).rotateX(Math.PI / 2).translate(px, 0.12 + i * 0.23, pz))
    if (i === n - 1) add('#b9bec8', tube(0.17, 0.05, px, 0.13 + i * 0.23, pz))
  }
  ;['#d9a520', '#e9e6df', '#8a5a2b', '#62d6b0'].forEach((c, i) => {
    const z = -3.4 + i * 1.05
    add('#25222a', new THREE.TorusGeometry(0.33, 0.07, 8, 22).rotateY(Math.PI / 2).translate(FAR - 0.14, 2.55, z))
    add(c, new THREE.TorusGeometry(0.27, 0.035, 6, 22).rotateY(Math.PI / 2).translate(FAR - 0.18, 2.55, z), ...[0, 1, 2, 3, 4].map((k) => beam([FAR - 0.18, 2.55, z], [FAR - 0.18, 2.55 + 0.27 * Math.cos(k * 1.2566), z + 0.27 * Math.sin(k * 1.2566)], 0.05)))
  })

  // Shelves of tins along the far wall.
  for (const y of [0.35, 0.95, 1.55]) {
    add('#a8693c', box(0.5, 0.06, 3.4, FAR - 0.3, y, -1.6))
    for (let i = 0; i < 8; i++) {
      const k = (i * 7 + Math.round(y * 10)) % 6
      if (k === 5) continue
      const color = ['#e8633a', '#f2b632', '#3f9aa0', '#d8434e', '#f2e6cf'][k]
      add(color, k % 2 ? box(0.3, 0.3, 0.32, FAR - 0.3, y + 0.18, -3.05 + i * 0.41) : tube(0.13, 0.32, FAR - 0.3, y + 0.19, -3.05 + i * 0.41))
    }
  }
  add('#3a3540', ...[-3.3, 0.1].flatMap((z) => [FAR - 0.52, FAR - 0.08].map((x) => box(0.06, 1.75, 0.06, x, 0.87, z))))

  // An engine on its stand, waiting for a car.
  const [ex, ez] = [3.9, 2.1]
  add('#f2b632', beam([ex - 0.5, 0.1, ez - 0.45], [ex + 0.5, 0.1, ez - 0.45], 0.09), beam([ex - 0.5, 0.1, ez + 0.45], [ex + 0.5, 0.1, ez + 0.45], 0.09), beam([ex, 0.1, ez - 0.45], [ex, 0.1, ez + 0.45], 0.09), beam([ex, 0.1, ez + 0.4], [ex, 0.85, ez + 0.4], 0.1))
  add('#8d94a1', box(0.5, 0.42, 0.8, ex, 0.78, ez - 0.1))
  for (const s of [-1, 1]) {
    add('#c22f2c', box(0.2, 0.34, 0.78, ex + s * 0.24, 1.06, ez - 0.1, 0, 0, -s * 0.6))
    for (let i = 0; i < 4; i++) add('#d5d9e0', new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8).rotateZ(s * 1.1).translate(ex + s * 0.42, 0.78, ez - 0.38 + i * 0.19))
  }
  add('#3a3540', round(0.17, 0.1, ex, 0.74, ez - 0.55), box(0.3, 0.12, 0.6, ex, 1.18, ez - 0.1))

  // Two drums, a jack, and something green.
  add('#3f9aa0', tube(0.3, 0.9, 4.6, 0.45, 3.7, 16))
  add('#e8633a', tube(0.3, 0.9, 4.5, 0.45, 4.5, 16))
  add('#2a2530', ...[0.25, 0.65].flatMap((y) => [tube(0.31, 0.04, 4.6, y, 3.7, 16), tube(0.31, 0.04, 4.5, y, 4.5, 16)]))
  add('#c22f2c', box(0.28, 0.14, 0.8, -3.3, 0.12, BACK + 1.5, 0, 0.5), beam([-3.1, 0.15, BACK + 1.85], [-2.75, 0.95, BACK + 2.5], 0.05))
  add('#b0653f', new THREE.CylinderGeometry(0.24, 0.17, 0.4, 10).translate(-4.1, 0.2, BACK + 0.6))
  for (let i = 0; i < 7; i++) add(i % 2 ? '#4f8f4a' : '#6aa850', new THREE.ConeGeometry(0.1, 0.9, 4).rotateZ(0.5).rotateY(i * 0.9).translate(-4.1 - Math.cos(i * 0.9) * 0.2, 0.8, BACK + 0.6 + Math.sin(i * 0.9) * 0.2))
  return merge(parts)
}

/** What shines by itself: tubes on the ceiling, a string of bulbs, and the evening behind the window. */
function lights(): Part {
  const parts: Part[] = []
  for (const x of [-2.6, 0, 2.6]) parts.push(tint(box(0.16, 0.07, 3.4, x, HIGH - 0.3, 0.4), '#fff3dc'))
  const bulbs = ['#ffd98a', '#ff9d6b', '#ffe9b8', '#8fe0d0']
  for (let i = 0; i < 17; i++) parts.push(tint(new THREE.IcosahedronGeometry(0.055, 1).translate(NEAR + 2 + i * 0.85, HIGH - 0.5 - 0.16 * Math.abs(Math.sin((i * Math.PI) / 4)), BACK + 0.16), bulbs[i % 4]))
  const bands = ['#ffcf7a', '#ffb060', '#f98a5c', '#d96a72', '#9a5a86']
  bands.forEach((c, i) => parts.push(tint(sheet(2.6, 0.27, -5.6, 1.58 + i * 0.27, BACK + 0.02), c)))
  return merge(parts)
}

function frame(): Part {
  const w = '#f4ead8'
  return merge([box(2.8, 0.1, 0.1, -5.6, 1.4, BACK + 0.05), box(2.8, 0.1, 0.1, -5.6, 2.84, BACK + 0.05), ...[-6.95, -5.6, -4.25].map((x) => box(0.09, 1.5, 0.1, x, 2.12, BACK + 0.05))].map((g) => tint(g, w)))
}

function sign() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 192
  const g = c.getContext('2d')!
  g.font = 'italic 900 150px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = '#ff6a2b'
  for (const [blur, color] of [[46, '#ff7a3a'], [22, '#ffb27a'], [0, '#fff1de']] as const) {
    g.shadowBlur = blur
    g.fillStyle = color
    g.fillText('looseapex', 512, 100, 940)
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.64).translate(2.6, 2.75, BACK + 0.06), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }))
  m.renderOrder = 1
  return m
}

/** Somewhere to look at a car: five draw calls, no light of its own, and no wall between it and the camera. */
export class GarageRoom {
  readonly group = new THREE.Group()
  readonly lamps = lampsAt
  private baked: THREE.WebGLRenderTarget
  /** What the paint mirrors in here. */
  get mirror() {
    return this.baked.texture
  }

  constructor(renderer: THREE.WebGLRenderer) {
    const matte = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false })
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
    const walls = new THREE.Mesh(shell(), matte)
    const things = new THREE.Mesh(merge([furniture(), frame()]), matte)
    const shine = new THREE.Mesh(lights(), glow)
    walls.receiveShadow = things.receiveShadow = things.castShadow = true
    this.group.add(walls, things, shine, sign())

    const seen = new THREE.Scene()
    const plain = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: new THREE.Color(0.5, 0.5, 0.5) })
    const bright = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(9, 9, 9) })
    seen.add(new THREE.Mesh(walls.geometry, plain), new THREE.Mesh(shine.geometry, bright))
    const maker = new THREE.PMREMGenerator(renderer)
    this.baked = maker.fromScene(seen, 0.02, 0.1, 60, { position: new THREE.Vector3(0, 0.9, 0) })
    maker.dispose()
    plain.dispose()
    bright.dispose()
  }
}
