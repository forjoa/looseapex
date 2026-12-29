import * as THREE from 'three'
import type { Kind, Thing } from '../sim/things.ts'
import { beam, box, merge, tint } from './geo.ts'

const drum = (top: number, bottom: number, h: number, y: number, n = 8, x = 0, z = 0) => new THREE.CylinderGeometry(top, bottom, h, n).translate(x, y, z)
type Part = THREE.BufferGeometry
/** What it is made of: with a colour of its own, in the colour of the one thing, and what shines at night. */
interface Look { plain?: Part[]; own?: Part[]; glow?: Part[]; range: number }

const RED = '#c8391f'
const WOOD = '#6b4a36'
const looks: Record<Exclude<Kind, 'sign'>, () => Look> = {
  // A gate of a shrine: two leaning posts, a tie and a lintel with lifted ends.
  torii: () => ({ range: 420, plain: [
    tint(beam([7.9, -0.4, 0], [7.2, 6.6, 0], 0.62), RED), tint(beam([-7.9, -0.4, 0], [-7.2, 6.6, 0], 0.62), RED),
    tint(drum(0.52, 0.6, 0.9, 0.2, 8, 7.85), '#2f2a30'), tint(drum(0.52, 0.6, 0.9, 0.2, 8, -7.85), '#2f2a30'),
    tint(box(17.2, 0.5, 0.42, 0, 5.3, 0), RED), tint(box(0.6, 1.1, 0.34, 0, 6.05, 0), '#e9c65a'),
    tint(box(15.8, 0.5, 0.6, 0, 6.85, 0), RED), tint(box(16.6, 0.32, 0.86, 0, 7.24, 0), '#2f2a30'),
    ...[1, -1].flatMap((s) => [tint(beam([s * 7.6, 6.85, 0], [s * 9.3, 7.2, 0], 0.6, 0.5), RED), tint(beam([s * 7.9, 7.26, 0], [s * 9.7, 7.72, 0], 0.86, 0.3), '#2f2a30')]),
  ] }),
  lantern: () => ({ range: 200, plain: [
    tint(drum(0.38, 0.5, 0.3, 0.15, 6), '#8b8a86'), tint(drum(0.16, 0.2, 0.9, 0.7, 6), '#9a9993'), tint(drum(0.4, 0.24, 0.18, 1.2, 6), '#8b8a86'),
    tint(drum(0.12, 0.62, 0.36, 1.85, 6), '#7b7a78'),
  ], glow: [tint(drum(0.24, 0.24, 0.4, 1.48, 6), '#ffcf7d')] }),
  mirror: () => ({ range: 260, plain: [
    tint(drum(0.06, 0.06, 3, 1.3, 6), '#e8791e'),
    tint(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16).rotateX(Math.PI / 2).translate(0, 2.7, 0.1), '#e8791e'),
    tint(new THREE.CylinderGeometry(0.53, 0.53, 0.05, 16).rotateX(Math.PI / 2).translate(0, 2.7, 0.15), '#c3d6e2'),
    tint(box(1.3, 0.05, 0.5, 0, 3.36, 0.24, -0.15), '#e8791e'),
  ] }),
  teahouse: () => ({ range: 420, plain: [
    tint(box(9.6, 3, 6, 0, 1.4, 0), '#e9dfc9'),
    ...[-4.7, -2.4, 0, 2.4, 4.7].map((x) => tint(box(0.2, 3, 0.16, x, 1.4, 3.02), WOOD)),
    tint(box(9.9, 0.2, 0.2, 0, 2.8, 3.04), WOOD), tint(box(11, 0.18, 1.8, 0, 0.35, 3.9), '#8a6447'),
    tint(new THREE.CylinderGeometry(0.4, 1, 1.9, 4, 1).rotateY(Math.PI / 4).scale(8.6, 1, 5.9).translate(0, 3.8, 0), '#4b5560'),
    tint(box(7, 0.36, 0.5, 0, 4.85, 0), '#3b434c'),
    ...[-3.6, -1.2, 1.2].map((x) => tint(box(1.5, 0.9, 0.05, x, 2.25, 3.7), '#b23326')),
  ], glow: [...[-3.5, -1.2, 1.2, 3.5].map((x) => tint(box(1.9, 1.5, 0.06, x, 1.3, 3.02), '#ffdf9e')), tint(drum(0.32, 0.32, 0.7, 2.2, 8, 5, 3.9), '#ff6a3d'), tint(drum(0.32, 0.32, 0.7, 2.2, 8, -5, 3.9), '#ff6a3d')] }),
  vending: () => ({ range: 260, plain: [
    tint(box(1.05, 1.95, 0.8, -0.56, 0.97, 0), '#d8dee3'), tint(box(1.05, 1.95, 0.8, 0.56, 0.97, 0), '#b9281f'), tint(box(0.7, 0.2, 0.04, -0.56, 0.35, 0.41), '#2a2a30'), tint(box(0.7, 0.2, 0.04, 0.56, 0.35, 0.41), '#2a2a30'),
    ...[0, 1, 2].flatMap((row) => [-0.86, -0.66, -0.46, -0.26, 0.26, 0.46, 0.66, 0.86].map((x, n) => tint(box(0.1, 0.2, 0.04, x, 1.05 + row * 0.3, 0.45), ['#d9442f', '#2e7d4f', '#2b5fa8', '#e7b52c'][(n + row) % 4]))),
  ], glow: [tint(box(0.86, 0.96, 0.03, -0.56, 1.36, 0.405), '#f2fbff'), tint(box(0.86, 0.96, 0.03, 0.56, 1.36, 0.405), '#fff4e2')] }),
  lamp: () => ({ range: 330, plain: [tint(drum(0.06, 0.1, 6, 2.9, 6), '#6d7078'), tint(beam([0, 5.8, 0], [0, 6.25, 1.9], 0.09), '#6d7078'), tint(box(0.3, 0.12, 0.8, 0, 6.28, 2.1), '#565962')], glow: [tint(box(0.24, 0.05, 0.66, 0, 6.2, 2.1), '#ffdca0')] }),
  container: () => ({ range: 420, ...boxes(1) }),
  stack: () => ({ range: 420, ...boxes(2) }),
  mast: () => ({ range: 600, plain: [tint(drum(0.2, 0.42, 22, 11, 6), '#7d828a'), tint(box(4.2, 0.9, 0.3, 0, 22, 0), '#565b63'), tint(drum(1, 1.1, 1, 0.4, 8), '#e0b32c')], glow: [-1.5, -0.5, 0.5, 1.5].map((x) => tint(box(0.8, 0.66, 0.08, x, 22, 0.2, 0.35), '#f4f7ff')) }),
  barrier: () => ({ range: 300, plain: [tint(box(0.6, 0.3, 6.2, 0, 0.12, 0), '#cfcac0'), tint(box(0.3, 0.9, 6.2, 0, 0.6, 0), '#dcd8ce'), ...[-2, 0, 2].map((z) => tint(box(0.32, 0.26, 1, 0, 0.82, z), '#d9442f'))] }),
  // A ship-to-shore crane, red and white, its arm out over the water.
  crane: () => {
    const p: Part[] = []
    for (const z of [-9, 9]) for (const x of [-8, 8]) p.push(tint(beam([x, -1, z], [x * 0.86, 34, z * 0.8], 1.3), x > 0 ? '#d8412c' : '#e9e4d8'))
    for (const x of [-8, 8]) p.push(tint(beam([x * 0.93, 15, -8.2], [x * 0.93, 15, 8.2], 1.1), '#d8412c'), tint(beam([x * 0.86, 33, -7.5], [x * 0.86, 33, 7.5], 1.2), '#e9e4d8'))
    for (const z of [-7.6, 7.6]) p.push(tint(beam([-7, 33, z], [7, 33, z], 1.2), '#d8412c'), tint(beam([-7.4, 15, z * 1.1], [7.2, 32, z], 0.6), '#e9e4d8'))
    for (const z of [-2, 2]) p.push(tint(beam([-20, 36, z], [44, 36, z], 0.9, 1.5), '#d8412c'), tint(beam([-2, 50, z * 0.4], [40, 36.6, z], 0.35), '#3c3f47'), tint(beam([-2, 50, z * 0.4], [-19, 36.6, z], 0.35), '#3c3f47'), tint(beam([z * 2.5, 34, z], [-2, 50, z * 0.4], 0.8), '#e9e4d8'))
    p.push(tint(box(7, 4, 6, -12, 39, 0), '#e9e4d8'), tint(box(3, 2.6, 3, 22, 33.6, 0), '#3c4a5c'))
    return { range: 900, plain: p, glow: [tint(box(0.8, 0.8, 0.8, 43.8, 37.4, 0), '#ff4a36'), tint(box(0.8, 0.8, 0.8, -2, 50.6, 0), '#ff4a36'), tint(box(0.5, 0.3, 3, 8, 34.6, 0), '#fff1d0')] }
  },
  ship: () => {
    const p = [tint(box(24, 13, 170, 0, 5, 0), '#23384f'), tint(box(24.2, 1.6, 170.2, 0, 0.6, 0), '#a83a2c'), tint(beam([0, 5, 84], [0, 7, 98], 14, 12), '#23384f'), tint(box(20, 22, 12, 0, 22, -66), '#ebe6da'), tint(box(24, 3, 8, 0, 33, -65), '#ebe6da'), tint(box(4, 9, 5, 0, 37, -72), '#a83a2c')]
    const paint = ['#b4452f', '#2d5f8a', '#d99a2b', '#3f7a5a', '#8a8f96', '#7a3b52']
    for (let z = -50, n = 0; z < 78; z += 13.2, n++) for (let x = -9; x <= 9; x += 6) p.push(tint(box(5.6, 8 + ((n * 7 + x) % 3) * 2.7, 12.4, x, 15.4 + ((n * 7 + x) % 3) * 1.3, z), paint[Math.abs(n * 5 + x) % 6]))
    return { range: 1200, plain: p, glow: [-6, -2, 2, 6].map((x) => tint(box(2.6, 0.9, 0.2, x, 33, -60.9), '#ffe6b0')) }
  },
  shed: () => ({ range: 700, plain: [tint(box(28, 9, 18, 0, 4.5, 0), '#a9b3ba'), tint(box(29, 0.6, 19, 0, 9.2, 0), '#6b757d'), ...[-9, 0, 9].map((x) => tint(box(6, 6, 0.2, x, 3, 9.05), '#5b6d7c')), ...[-13.9, 13.9].map((x) => tint(box(0.4, 9, 0.4, x, 4.5, 9), '#6b757d'))], glow: [-9, 0, 9].map((x) => tint(box(1.8, 0.4, 0.3, x, 7, 9.15), '#ffe2a8')) }),
  // A house of the old town: lime wash, a painted skirting, tall windows with iron, tiles that hang over the pavement.
  house: () => ({ range: 420,
    own: [tint(box(8.4, 5.4, 7.6, 0, 2.5, 0), '#ffffff')],
    plain: [
      tint(box(8.44, 0.9, 7.64, 0, 0.3, 0), '#8a4a38'), tint(box(8.6, 0.24, 7.8, 0, 5.2, 0), '#f3ead8'),
      tint(new THREE.CylinderGeometry(0.02, 1, 1.7, 4, 1).rotateY(Math.PI / 4).scale(6.9, 1, 6.4).translate(0, 6.05, 0), '#b4553a'),
      tint(box(1.3, 2.6, 0.12, 0, 1.3, 3.83), '#5b3826'), tint(box(1.6, 0.2, 0.2, 0, 2.7, 3.86), '#f3ead8'),
      ...[-2.7, 2.7].flatMap((x) => [tint(box(1.7, 2.3, 0.1, x, 2.4, 3.82), '#f3ead8'), tint(box(1.3, 1.9, 0.1, x, 2.4, 3.86), '#33434c'), ...[-0.4, 0, 0.4].map((d) => tint(box(0.06, 1.9, 0.06, x + d, 2.4, 3.96), '#2c2a2e')), tint(box(1.6, 0.12, 0.3, x, 1.35, 3.94), '#8f8577')]),
      tint(box(0.7, 0.3, 0.3, -2.7, 1.55, 4.0), '#c03f66'), tint(box(0.7, 0.3, 0.3, 2.7, 1.55, 4.0), '#d96a2b'),
    ] }),
  // One tower stands. The base of the other has waited for it since the eighteenth century.
  cathedral: () => ({ range: 700, plain: [
    tint(box(15, 11, 19, 0, 5, 0), '#e8d9b4'), tint(box(5.2, 21, 5.2, -6.2, 10, 8), '#efe2c0'), tint(box(5.2, 12.4, 5.2, 6.2, 5.8, 8), '#efe2c0'),
    ...[7, 12.4, 16.4, 20.3].map((y) => tint(box(5.6, 0.4, 5.6, -6.2, y, 8), '#c9a96a')), tint(box(5.6, 0.4, 5.6, 6.2, 12, 8), '#c9a96a'), tint(box(5.6, 0.4, 5.6, 6.2, 7, 8), '#c9a96a'),
    tint(new THREE.CylinderGeometry(0.3, 3.2, 4.6, 8).translate(-6.2, 22.8, 8), '#b4553a'), tint(box(0.16, 1.8, 0.16, -6.2, 25.8, 8), '#4a4448'), tint(box(0.9, 0.16, 0.16, -6.2, 25.9, 8), '#4a4448'),
    ...[14.4, 18.4].map((y) => tint(box(1.4, 2.2, 5.4, -6.2, y, 8), '#4d4038')), ...[14.4, 18.4].map((y) => tint(box(5.4, 2.2, 1.4, -6.2, y, 8), '#4d4038')),
    tint(drum(3.4, 3.8, 3, 11.8, 10, 0, -4), '#efe2c0'), tint(new THREE.SphereGeometry(3.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 13.2, -4), '#c9803f'), tint(drum(0.4, 0.5, 1.4, 17, 6, 0, -4), '#efe2c0'),
    tint(new THREE.CylinderGeometry(4.6, 4.6, 1, 3).rotateX(Math.PI / 2).rotateZ(0).scale(1, 0.7, 1).translate(0, 11.6, 9.3), '#efe2c0'),
    tint(box(3, 5, 0.4, 0, 2.5, 9.7), '#4d3024'), tint(new THREE.CylinderGeometry(1.5, 1.5, 0.4, 12).rotateX(Math.PI / 2).translate(0, 5, 9.7), '#4d3024'), tint(new THREE.CylinderGeometry(1.1, 1.1, 0.4, 12).rotateX(Math.PI / 2).translate(0, 8.6, 9.7), '#6d5a78'),
    tint(box(18, 0.8, 4, 0, 0, 11.4), '#b8ab93'), tint(box(16, 0.8, 2.6, 0, 0.5, 11), '#c7baa2'),
  ] }),
  // An Olmec head, like those that look out of the museum's garden: helmet, broad nose, heavy lids.
  head: () => {
    const s = '#8d857a'
    const ball = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c = s) => tint(new THREE.SphereGeometry(1, 12, 9).scale(sx, sy, sz).translate(x, y, z), c)
    return { range: 260, plain: [
      tint(box(3.6, 0.5, 3.2, 0, 0, 0), '#b8ab93'), ball(1.25, 1.5, 1.15, 0, 1.55, 0), ball(1.34, 0.95, 1.24, 0, 2.35, -0.04, '#7c756c'), tint(drum(1.32, 1.34, 0.34, 2.02, 14).scale(1, 1, 0.94), '#6f685f'),
      ball(0.4, 0.3, 0.3, 0, 1.4, 1.08), ball(0.15, 0.42, 0.24, 0, 1.68, 1.08), ball(0.6, 0.13, 0.2, 0, 0.98, 1.02, '#746c62'), ball(0.56, 0.12, 0.2, 0, 0.8, 1.0, '#7c7469'),
      ball(0.32, 0.12, 0.12, 0.46, 1.74, 1.02, '#a39a8d'), ball(0.32, 0.12, 0.12, -0.46, 1.74, 1.02, '#a39a8d'), tint(box(0.8, 0.09, 0.2, 0.48, 1.88, 1.0, 0, 0, -0.12), '#6f685f'), tint(box(0.8, 0.09, 0.2, -0.48, 1.88, 1.0, 0, 0, 0.12), '#6f685f'),
      ball(0.16, 0.5, 0.3, 1.25, 1.5, 0, '#7c756c'), ball(0.16, 0.5, 0.3, -1.25, 1.5, 0, '#7c756c'),
    ] }
  },
  // Coffee in fruit.
  bush: () => ({ range: 130, plain: [
    tint(new THREE.IcosahedronGeometry(0.85, 0).scale(1, 0.95, 1).translate(0, 0.75, 0), '#2f5b2c'), tint(new THREE.IcosahedronGeometry(0.5, 0).translate(0.25, 1.45, 0.1), '#3f7336'),
    ...[[0.7, 0.8, 0.4], [-0.6, 0.6, 0.6], [0.1, 1.1, -0.78], [-0.5, 1.2, 0.35], [0.55, 1.2, -0.3]].map(([x, y, z]) => tint(new THREE.TetrahedronGeometry(0.13).translate(x, y, z), '#c2321f')),
  ] }),
  araucaria: () => ({ range: 420, plain: [
    tint(drum(0.14, 0.32, 15, 7, 6), '#5f4a3c'),
    ...Array.from({ length: 9 }, (_, i) => tint(new THREE.ConeGeometry(3.4 - i * 0.34, 0.75, 7, 1, true).rotateX(Math.PI).rotateY(i).translate(0, 4 + i * 1.32, 0), i % 2 ? '#3c6a3c' : '#2f5834')),
  ] }),
  kiosk: () => ({ range: 420, plain: [
    tint(drum(3, 3.2, 0.9, 0.3, 8), '#b8ab93'), tint(drum(0.3, 3.7, 1.5, 4.7, 8), '#8c3f34'), tint(drum(3.6, 3.6, 0.2, 3.95, 8), '#f3ead8'), tint(drum(0.12, 0.12, 0.8, 5.8, 6), '#e9c65a'),
    ...Array.from({ length: 8 }, (_, i) => tint(drum(0.09, 0.11, 3.2, 2.3, 6, Math.cos((i * Math.PI) / 4) * 2.7, Math.sin((i * Math.PI) / 4) * 2.7), '#f3ead8')),
  ] }),
  // Cut paper on a string, from one side of the street to the other.
  bunting: () => {
    const y = (x: number) => 6.1 + (x / 7.5) ** 2 * 0.8
    const colors = ['#e4357a', '#f2a81d', '#26a69a', '#7a3fb0', '#e2502b', '#2f7fd1']
    return { range: 260, plain: Array.from({ length: 12 }, (_, i) => {
      const x = -6.9 + i * 1.25
      return [tint(box(1.02, 0.78, 0.02, x, y(x) - 0.42, 0), colors[i % 6]), tint(beam([x - 0.64, y(x - 0.64), 0], [x + 0.64, y(x + 0.64), 0], 0.03), '#d9d2c4')]
    }).flat() }
  },
}

/** Containers, one or two high: ribs on the sides, doors at one end. */
function boxes(high: number): Pick<Look, 'own' | 'plain'> {
  const own: Part[] = []
  const plain: Part[] = []
  for (let n = 0; n < high; n++) {
    const y = 1.3 + n * 2.62
    // Slices in and out by turns, and no box inside them: every pixel is drawn once.
    for (let k = 0; k < 17; k++) own.push(tint(box(k % 2 ? 2.44 : 2.32, k % 2 ? 2.46 : 2.5, 12.1 / 17, 0, y, ((k - 8) * 12.1) / 17), n ? (k % 2 ? '#c2c2c2' : '#d4d4d4') : k % 2 ? '#ececec' : '#ffffff'))
    for (const z of [6.02, -6.02]) for (const x of [1.14, -1.14]) plain.push(tint(box(0.18, 2.58, 0.18, x, y, z), '#4a4d55'))
    for (const x of [-0.7, -0.25, 0.25, 0.7]) plain.push(tint(box(0.05, 2.3, 0.05, x, y, 6.09), '#c9ccd2'))
  }
  return { own, plain }
}

const paints: Partial<Record<Kind, readonly string[]>> = {
  container: ['#b4452f', '#2d5f8a', '#d99a2b', '#3f7a5a', '#8a8f96', '#7a3b52', '#c8c3b8'],
  house: ['#e9b23c', '#d9694a', '#7fb7c9', '#e8d3a2', '#c9546a', '#8fb56a', '#f0ece0', '#5f8fc0', '#e08a4a', '#b58ac2'],
}
paints.stack = paints.container

function board(text: readonly [string, string], japan: boolean) {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [512, 224]
  const g = c.getContext('2d')!
  g.fillStyle = japan ? '#1d4f9c' : '#0f6b43'
  g.fillRect(0, 0, 512, 224)
  g.strokeStyle = '#f6f3ea'
  g.lineWidth = 8
  g.strokeRect(12, 12, 488, 200)
  g.fillStyle = '#f6f3ea'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '800 76px system-ui, sans-serif'
  g.fillText(text[0], 256, 88, 452)
  g.font = '500 42px system-ui, sans-serif'
  g.fillText(text[1], 256, 164, 452)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const BLOCK = 110

/** Whatever belongs to one place in the world, a draw call per kind and block, and the light of the lamps at night. */
export class ThingsMesh {
  readonly group = new THREE.Group()
  private blocks: { mesh: THREE.Object3D; x: number; z: number; range: number }[] = []

  constructor(things: Thing[], night: boolean, japan: boolean) {
    const lambert = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    // Open cones show their inside; nothing else has one.
    const open = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
    const lit = night ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : lambert
    const cells = new Map<string, Thing[]>()
    for (const p of things) {
      const key = `${p.kind},${Math.floor(p.x / BLOCK)},${Math.floor(p.z / BLOCK)}`
      const list = cells.get(key)
      if (list) list.push(p)
      else cells.set(key, [p])
    }
    const made = new Map<Kind, Look & { geos: [THREE.BufferGeometry, THREE.Material, boolean][] }>()
    const [dummy, color] = [new THREE.Object3D(), new THREE.Color()]
    const pools: Thing[] = []
    for (const list of cells.values()) {
      const { kind } = list[0]
      if (kind === 'sign') {
        for (const p of list) this.sign(p, lambert, japan)
        continue
      }
      let look = made.get(kind)
      if (!look) {
        const l = looks[kind]()
        look = { ...l, geos: [] }
        if (l.plain) look.geos.push([merge(l.plain), kind === 'araucaria' ? open : lambert, false])
        if (l.own) look.geos.push([merge(l.own), lambert, true])
        if (l.glow) look.geos.push([merge(l.glow), lit, false])
        made.set(kind, look)
      }
      for (const [geo, material, own] of look.geos) {
        const mesh = new THREE.InstancedMesh(geo, material, list.length)
        list.forEach((p, i) => {
          dummy.position.set(p.x, p.y, p.z)
          dummy.rotation.set(0, p.yaw, 0)
          dummy.scale.setScalar(p.scale)
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
          const paint = paints[kind]
          if (own && paint) mesh.setColorAt(i, color.set(paint[Math.floor(p.tone * paint.length) % paint.length]))
        })
        mesh.castShadow = !(night && material === lit) && kind !== 'ship'
        this.add(mesh, look.range)
      }
      if (kind === 'lamp' || kind === 'mast' || kind === 'vending' || kind === 'lantern') pools.push(...list)
    }
    if (night && pools.length) this.pour(pools)
  }

  private add(mesh: THREE.InstancedMesh, range: number) {
    mesh.matrixAutoUpdate = false
    mesh.computeBoundingSphere()
    const { center, radius } = mesh.boundingSphere!
    this.blocks.push({ mesh, x: center.x, z: center.z, range: range + radius })
    this.group.add(mesh)
  }

  /** Light on the ground under every lamp: a soft disc each, and not one real light. */
  private pour(lamps: Thing[]) {
    const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)
    const n = disc.attributes.position.count
    const fade = new Float32Array(n * 4).fill(1)
    for (let i = 1; i < n; i++) fade[i * 4 + 3] = 0
    disc.setAttribute('color', new THREE.BufferAttribute(fade, 4))
    const material = new THREE.MeshBasicMaterial({ color: '#ffcf8a', vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })
    const dummy = new THREE.Object3D()
    const cells = new Map<string, Thing[]>()
    for (const p of lamps) {
      const key = `${Math.floor(p.x / BLOCK)},${Math.floor(p.z / BLOCK)}`
      cells.set(key, [...(cells.get(key) ?? []), p])
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(disc, material, list.length)
      list.forEach((p, i) => {
        const [out, size] = p.kind === 'mast' ? [17, 24] : p.kind === 'lamp' ? [3.4, 8.5] : [1, 2.6]
        dummy.position.set(p.x + Math.sin(p.yaw) * out, p.y + 0.09, p.z + Math.cos(p.yaw) * out)
        dummy.scale.setScalar(size)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.renderOrder = 1
      this.add(mesh, 330)
    }
  }

  private sign(p: Thing, lambert: THREE.Material, japan: boolean) {
    const root = new THREE.Group()
    const posts = new THREE.Mesh(merge([tint(box(0.1, 3.6, 0.1, -1.1, 1.6, 0), '#8b8f96'), tint(box(0.1, 3.6, 0.1, 1.1, 1.6, 0), '#8b8f96'), tint(box(3.3, 1.46, 0.06, 0, 2.7, 0), '#8b8f96')]), lambert)
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), new THREE.MeshBasicMaterial({ map: board(p.text!, japan), color: '#d8dcd8' }))
    face.position.set(0, 2.7, 0.04)
    root.add(posts, face)
    root.position.set(p.x, p.y, p.z)
    root.rotation.y = p.yaw
    this.blocks.push({ mesh: root, x: p.x, z: p.z, range: 300 })
    this.group.add(root)
  }

  cull(x: number, z: number, scale: number) {
    for (const b of this.blocks) {
      const r = b.range * Math.max(scale, 0.6) + 60
      b.mesh.visible = (b.x - x) ** 2 + (b.z - z) ** 2 < r * r
    }
  }
}
