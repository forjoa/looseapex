import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { beam, box, merge, tint } from './geo.ts'

/** Where the driver's head is and the shape of the opening they look through, body coordinates. */
interface Seat {
  eye: THREE.Vector3Tuple
  /** Foot and head of the windscreen: height, distance forward, half width. */
  foot: [number, number, number]
  head: [number, number, number]
  /** Glass of the left door mirror. */
  mirror: THREE.Vector3Tuple
  trim: string
}
const seats: Record<string, Seat> = {
  crossover: { eye: [0.34, 0.69, 0.21], foot: [0.41, 1.06, 0.76], head: [0.85, 0.32, 0.6], mirror: [0.94, 0.41, 0.59], trim: '#8d9099' },
  boxer: { eye: [0.32, 0.555, 0.06], foot: [0.28, 0.98, 0.72], head: [0.69, 0.25, 0.545], mirror: [0.868, 0.306, 0.568], trim: '#c79a35' },
  hatch: { eye: [0.33, 0.69, 0.22], foot: [0.39, 1.12, 0.765], head: [0.87, 0.36, 0.615], mirror: [0.91, 0.445, 0.581], trim: '#5d5a6a' },
  coupe: { eye: [0.3, 0.54, 0.0], foot: [0.262, 0.86, 0.7], head: [0.7, 0.2, 0.56], mirror: [0.8, 0.335, 0.552], trim: '#b0161c' },
  roadster: { eye: [0.3, 0.495, -0.05], foot: [0.27, 0.72, 0.62], head: [0.675, 0.16, 0.5], mirror: [0.777, 0.266, 0.292], trim: '#c01824' },
  truck: { eye: [0.32, 0.78, 0.2], foot: [0.43, 0.94, 0.785], head: [0.955, 0.36, 0.64], mirror: [0.99, 0.49, 0.718], trim: '#8f939c' },
  six: { eye: [0.32, 0.545, 0.03], foot: [0.31, 0.92, 0.71], head: [0.69, 0.2, 0.545], mirror: [0.92, 0.38, 0.5], trim: '#5b6fb0' },
  rotary: { eye: [0.31, 0.44, -0.06], foot: [0.21, 0.78, 0.68], head: [0.585, 0.09, 0.49], mirror: [0.9, 0.3, 0.45], trim: '#b0161c' },
  fastback: { eye: [0.31, 0.5, -0.05], foot: [0.27, 0.82, 0.7], head: [0.6, 0.08, 0.52], mirror: [0.92, 0.36, 0.45], trim: '#c4622a' },
  tourer: { eye: [0.31, 0.49, -0.06], foot: [0.26, 0.82, 0.7], head: [0.6, 0.08, 0.52], mirror: [0.92, 0.34, 0.42], trim: '#8f939c' },
  saloon: { eye: [0.33, 0.57, 0.1], foot: [0.32, 0.98, 0.72], head: [0.72, 0.26, 0.55], mirror: [0.92, 0.39, 0.62], trim: '#5b87c4' },
  pocket: { eye: [0.33, 0.62, 0.08], foot: [0.37, 0.98, 0.72], head: [0.76, 0.28, 0.56], mirror: [0.9, 0.44, 0.52], trim: '#b0161c' },
  sedan: { eye: [0.32, 0.6, 0.05], foot: [0.31, 0.88, 0.7], head: [0.72, 0.24, 0.53], mirror: [0.83, 0.36, 0.55], trim: '#8b7355' },
  hyper: { eye: [0.32, 0.4, 0.02], foot: [0.2, 0.95, 0.78], head: [0.52, 0.18, 0.54], mirror: [1.0, 0.25, 0.62], trim: '#2f6fb0' },
}
const BIKE_EYE: THREE.Vector3Tuple = [0, 0.92, -0.26]

export interface Cockpit {
  root: THREE.Group
  eye: THREE.Vector3
  /** steer: radians at the rim, positive to the left. */
  update(steer: number, revs: number, boost: number): void
}

/** The body without what a driver is sitting in: the lid under the glass, and all of it behind them. */
export function openUp(shell: THREE.BufferGeometry, cfg: CarConfig): THREE.BufferGeometry {
  const seat = seats[cfg.id]
  if (!seat) return shell
  const { eye, foot, head } = seat
  const [p, c] = [shell.attributes.position.array, shell.attributes.color.array]
  const [pos, col]: number[][] = [[], []]
  for (let i = 0; i < p.length; i += 9) {
    const mid = (k: number) => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3
    // Steep or flat, by the triangle's own normal.
    const [ax, ay, az, bx, by, bz] = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2], p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]]
    const [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
    const lid = ny > 0.6 * Math.sqrt(nx * nx + ny * ny + nz * nz) && Math.abs(mid(0)) < foot[2] + 0.05 && mid(1) > foot[0] - 0.2 && mid(1) < foot[0] + 0.12 && mid(2) < foot[1] + 0.08
    // The glass itself: the shell's glasshouse is opaque, so the whole windscreen
    // opening (foot to head of the screen, within its width) comes out, or the
    // driver stares at a black panel. The cockpit's own pillars frame what is left.
    const glass = Math.abs(mid(0)) < foot[2] + 0.03 && mid(1) > foot[0] + 0.01 && mid(1) < head[0] + 0.04 && mid(2) > head[1] - 0.18 && mid(2) < foot[1] + 0.14
    if (lid || glass || mid(2) < eye[2] - 0.5) continue
    for (let k = 0; k < 9; k++) pos.push(p[i + k]), col.push(c[i + k])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/** What a driver sees of their own car. Pillars, bonnet and mirrors are the car's own. */
export function buildCockpit(cfg: CarConfig): Cockpit {
  const root = new THREE.Group()
  const seat = seats[cfg.id]
  if (!seat) return { root, eye: new THREE.Vector3(...BIKE_EYE), update() {} }

  const { eye, foot, head, mirror, trim } = seat
  const [fy, fz, fw] = foot
  const [hy, hz, hw] = head
  const [dark, mid, soft] = ['#33313c', '#484653', '#5d5a6a']
  const parts: THREE.BufferGeometry[] = []
  const add = (color: string, ...g: THREE.BufferGeometry[]) => g.forEach((x) => parts.push(tint(x, color)))
  const reach = eye[2] + 0.6
  const depth = fz - reach + 0.06
  // Dashboard, its padded lip, a line of colour, the binnacle.
  add(mid, box(fw * 2, 0.05, depth, 0, fy - 0.02, reach + depth / 2 - 0.02, 0.03))
  add(dark, box(fw * 2, 0.24, 0.08, 0, fy - 0.135, reach - 0.01, -0.25))
  add(trim, box(fw * 2 - 0.1, 0.012, 0.012, 0, fy - 0.07, reach - 0.055))
  add(dark, box(0.36, 0.085, 0.2, eye[0], fy + 0.03, reach + 0.07, 0.12))
  add('#0c0c10', box(0.2, 0.12, 0.02, 0, fy - 0.02, reach - 0.045, -0.2))
  add(soft, box(0.13, 0.05, 0.02, eye[0] - 0.24, fy - 0.03, reach - 0.05), box(0.13, 0.05, 0.02, -0.4, fy - 0.03, reach - 0.05))
  // Doors, the tops of the front seats, the roof lining and the frame of the windscreen.
  for (const s of [1, -1]) {
    add(dark, box(0.1, 0.05, 1.5, s * (fw + 0.005), fy + 0.022, fz - 0.85), box(0.05, 0.6, 1.5, s * (fw + 0.02), fy - 0.28, fz - 0.85))
    add(mid, beam([s * (fw - 0.03), fy, fz - 0.05], [s * (hw - 0.03), hy - 0.02, hz - 0.03], 0.03, 0.05))
    add('#8f9bb0', box(0.135, 0.085, 0.006, s * mirror[0], mirror[1], mirror[2]))
  }
  add(dark, box(fw * 2 + 0.05, 0.02, 2, 0, fy - 0.3, fz - 0.9), box(fw * 2, 0.4, 0.03, 0, fy - 0.15, fz - 0.02))
  add(mid, box(hw * 2 + 0.06, 0.03, 0.98, 0, hy - 0.012, hz - 0.5), box(hw * 2 + 0.04, 0.06, 0.09, 0, hy - 0.025, hz - 0.02, -0.5))
  // The mirror.
  add(dark, box(0.19, 0.055, 0.025, 0, hy - 0.075, hz - 0.02, 0.12, -0.25), box(0.02, 0.09, 0.02, 0, hy - 0.05, hz))
  add('#7d8796', box(0.175, 0.042, 0.004, -0.003, hy - 0.075, hz - 0.035, 0.12, -0.25))
  const shell = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  shell.renderOrder = -6

  // Gauges light up on their own, which is most of the mood at night.
  const dial = new THREE.Group()
  dial.position.set(eye[0], fy + 0.034, reach - 0.036)
  dial.rotation.x = 0.12
  const lit = (g: THREE.BufferGeometry, color: string) => {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color }))
    m.renderOrder = -6
    dial.add(m)
    return m
  }
  lit(new THREE.RingGeometry(0.036, 0.041, 24, 1, -0.6, 4.3).rotateY(Math.PI).translate(0.055, 0, 0), '#ffe9c4')
  lit(new THREE.RingGeometry(0.036, 0.042, 8, 1, 3.0, 0.7).rotateY(Math.PI).translate(0.055, 0, -0.001), '#ff4a26')
  const needle = lit(new THREE.PlaneGeometry(0.036, 0.004).translate(0.018, 0, 0).rotateY(Math.PI), '#ff5a24')
  needle.position.set(0.055, 0, -0.002)
  lit(new THREE.PlaneGeometry(0.094, 0.01).rotateY(Math.PI).translate(-0.06, -0.012, 0), '#3b3a44')
  const tank = lit(new THREE.PlaneGeometry(0.094, 0.01).rotateY(Math.PI).translate(-0.047, 0, 0), '#58d6ff')
  tank.position.set(-0.013, -0.012, -0.001)

  const wheel = new THREE.Group()
  const rim = 0.172
  const grip: THREE.BufferGeometry[] = [tint(new THREE.TorusGeometry(rim, 0.0145, 6, 28), '#4b4857')]
  for (const a of [Math.PI, 0, -Math.PI / 2]) grip.push(tint(box(rim, 0.026, 0.012, rim / 2, 0, 0).rotateZ(a), '#6b6877'))
  grip.push(tint(new THREE.CylinderGeometry(0.046, 0.05, 0.03, 10).rotateX(Math.PI / 2), '#26252c'))
  grip.push(tint(box(0.03, 0.034, 0.034, 0, rim, 0), trim))
  // Gloves at ten to two.
  for (const s of [1, -1]) {
    const a = Math.PI / 2 - s * 1.12
    const [x, y] = [Math.cos(a) * rim, Math.sin(a) * rim]
    grip.push(tint(box(0.052, 0.086, 0.06, x, y, -0.004, 0, 0, a), '#e9e2d2'), tint(box(0.05, 0.075, 0.075, x * 1.05, y - 0.055, -0.05, 0.7, 0, a), '#2a2f3f'), tint(box(0.022, 0.06, 0.024, x * 0.84, y + 0.012, -0.03, 0, 0, a + s * 0.3), '#cfc7b6'))
  }
  const hoop = new THREE.Mesh(merge(grip), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  hoop.renderOrder = -6
  wheel.add(hoop)
  wheel.position.set(eye[0], fy - 0.05, eye[2] + 0.45)
  wheel.rotation.x = 0.36
  root.add(shell, dial, wheel)

  return {
    root,
    eye: new THREE.Vector3(...eye),
    update(steer, revs, boost) {
      // Seen from behind, where the driver sits, a positive turn goes clockwise.
      hoop.rotation.z = -steer
      needle.rotation.z = 0.6 - Math.min(1.05, revs) * 4.1
      tank.scale.x = Math.max(0.001, boost)
    },
  }
}
