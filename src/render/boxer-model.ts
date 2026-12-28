import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import { bar, disc, GAP, pair, patch, sides, solid } from './bodywork.ts'
import type { CarShape } from './car-model.ts'
import { beam, blob, box, loft, roundedBar, tint } from './geo.ts'

// Prototype: one car modelled properly, as a proof. The boxer is a GC8 rally saloon, so it is
// built the way the real one is shaped: a lofted hull through many stations with a pressed-panel
// cross-section (tucked sill, low bulge, shoulder, crowned deck), a separate lofted glasshouse
// with thin pillars and frameless glass, and details that sit in the surfaces instead of on them.
// Long flat bonnet, big scoop, slim lamps, plate-sized fogs, short high boot, wing on stilts,
// gold wheels. Blue. The ground is about 0.66 m below the body origin.

const WHEEL_Y = -0.327
const [NOSE, TAIL] = [2.18, -2.17]
const BLUE = '#2f66e8'
const DEEP = '#152c78'
const GLASS = '#10151f'
const RED = '#b3141c'
const { lerp, clamp } = THREE.MathUtils
type P3 = THREE.Vector3Tuple

/** A closed ring from a half profile that starts and ends on the centreline. */
const ringOf = (half: [number, number][], z: number): P3[] => [
  ...half.map(([x, y]): P3 => [x, y, z]),
  ...half.slice(1, -1).reverse().map(([x, y]): P3 => [-x, y, z]),
]

/** Smooth interpolation through keyframes [z, ...values], nose to tail. */
function keys(frames: number[][]) {
  return (z: number): number[] => {
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1], frames[i]]
      if (z >= b[0]) {
        const t = clamp((a[0] - z) / (a[0] - b[0] || 1), 0, 1)
        const s = t * t * (3 - 2 * t)
        return a.slice(1).map((v, k) => lerp(v, b[k + 1], s))
      }
    }
    return frames[frames.length - 1].slice(1)
  }
}

// Hull keyframes: z, deck height, deck half width, flank half width, shoulder height, floor.
const hullAt = keys([
  [2.18, 0.035, 0.52, 0.71, -0.03, -0.29],
  [2.08, 0.075, 0.61, 0.8, 0.015, -0.345],
  [1.92, 0.115, 0.66, 0.84, 0.05, -0.365],
  [1.62, 0.16, 0.685, 0.855, 0.085, -0.375],
  [1.28, 0.2, 0.685, 0.87, 0.115, -0.38],
  [0.9, 0.235, 0.67, 0.85, 0.15, -0.385],
  [0.4, 0.255, 0.66, 0.845, 0.17, -0.385],
  [-0.4, 0.265, 0.66, 0.845, 0.18, -0.385],
  [-1.0, 0.278, 0.67, 0.86, 0.195, -0.38],
  [-1.24, 0.288, 0.67, 0.875, 0.2, -0.375],
  [-1.6, 0.292, 0.66, 0.86, 0.2, -0.37],
  [-1.95, 0.285, 0.635, 0.84, 0.185, -0.355],
  [-2.17, 0.255, 0.58, 0.795, 0.15, -0.29],
])

function hullRing(z: number, centres: number[]): P3[] {
  const [top, deck, w, shoulder, floor] = hullAt(z)
  let bottom = floor
  for (const cz of centres) {
    const dz = z - cz
    if (Math.abs(dz) < 0.375) bottom = Math.max(bottom, WHEEL_Y + Math.sqrt(0.375 ** 2 - dz * dz) - 0.012)
  }
  const rise = (t: number) => lerp(bottom, shoulder, t)
  const half: [number, number][] = [
    [0, bottom],
    [w * 0.42, bottom + 0.008],
    [w * 0.74, bottom + 0.035],
    [w * 0.93, rise(0.3)],
    [w, rise(0.62)],
    [w * 0.995, shoulder],
    [lerp(w, deck, 0.45), lerp(shoulder, top, 0.55)],
    [deck + 0.045, top - 0.028],
    [deck * 0.62, top + 0.008],
    [0, top + 0.022],
  ]
  for (let i = 1; i < half.length; i++) half[i][1] = Math.max(half[i][1], half[i - 1][1])
  return ringOf(half, z)
}

// Glasshouse keyframes: z, roof height, waist half width, roof half width.
const cabinAt = keys([
  [1.04, 0.265, 0.695, 0.675],
  [0.8, 0.43, 0.71, 0.64],
  [0.5, 0.585, 0.71, 0.6],
  [0.24, 0.665, 0.7, 0.575],
  [-0.2, 0.688, 0.7, 0.57],
  [-0.58, 0.678, 0.7, 0.575],
  [-0.92, 0.565, 0.71, 0.61],
  [-1.22, 0.385, 0.72, 0.66],
  [-1.44, 0.29, 0.72, 0.7],
])

function cabinRing(z: number): P3[] {
  const [top, waist, roof] = cabinAt(z)
  const half: [number, number][] = [
    [0, 0.19],
    [waist * 0.55, 0.19],
    [waist * 0.94, 0.232],
    [waist, 0.3],
    [lerp(waist, roof, 0.45), lerp(0.3, top, 0.5)],
    [roof + 0.02, top - 0.045],
    [roof * 0.6, top + 0.006],
    [0, top + 0.018],
  ]
  for (let i = 1; i < half.length; i++) half[i][1] = Math.max(half[i][1], half[i - 1][1])
  return ringOf(half, z)
}

/** Roof skin: an arched sheet with thickness, following the glasshouse crown. */
function roofSkin() {
  const rings: P3[][] = []
  for (let z = 0.34; z >= -0.68; z -= 0.085) {
    const [top, , roof] = cabinAt(z)
    const w = roof + 0.035
    const across = [1, 0.8, 0.55, 0.28, 0, -0.28, -0.55, -0.8, -1]
    const upper = across.map((k): P3 => [k * w, top + 0.02 - k * k * 0.045, z])
    const under = across.slice().reverse().map((k): P3 => [k * w, top - 0.012 - k * k * 0.045, z])
    rings.push([...upper, ...under])
  }
  return loft(rings)
}

/** The bonnet scoop: a tapered tunnel lofted along the bonnet, open at the front. */
function scoop() {
  const frames = keys([
    [1.62, 0.185, 0.345, 0.3],
    [1.45, 0.2, 0.35, 0.315],
    [1.2, 0.22, 0.335, 0.305],
    [1.0, 0.238, 0.3, 0.27],
    [0.92, 0.245, 0.275, 0.24],
  ])
  const rings: P3[][] = []
  for (let z = 1.62; z >= 0.92; z -= 0.07) {
    const [base, top, w] = frames(z)
    rings.push(ringOf([
      [0, base - 0.03],
      [w, base - 0.03],
      [w * 1.02, lerp(base, top, 0.45)],
      [w * 0.88, top - 0.02],
      [w * 0.5, top + 0.008],
      [0, top + 0.014],
    ], z))
  }
  return loft(rings)
}

/** Wing blade: an airfoil section lofted across the car, tips swept and tapered. */
function wingBlade() {
  const section = (x: number, chord: number, y: number, zc: number): P3[] => {
    const pts: [number, number][] = []
    for (let i = 0; i <= 6; i++) {
      const t = i / 6
      pts.push([zc + (0.5 - t) * chord, y + Math.sin(t * Math.PI) * 0.028 - t * 0.035])
    }
    for (let i = 5; i >= 1; i--) {
      const t = i / 6
      pts.push([zc + (0.5 - t) * chord, y + Math.sin(t * Math.PI) * 0.028 - t * 0.035 - 0.03])
    }
    return pts.map(([z, yy]): P3 => [x, yy, z])
  }
  return loft([
    section(-0.84, 0.3, 0.735, -2.02),
    section(-0.6, 0.36, 0.745, -2.0),
    section(0, 0.38, 0.75, -1.99),
    section(0.6, 0.36, 0.745, -2.0),
    section(0.84, 0.3, 0.735, -2.02),
  ])
}

/** A flat plate with a shaped outline, given thickness across x. */
const plate = (s: number, x: number, outline: [number, number][], thick = 0.035) =>
  solid(
    outline.map(([z, y]): P3 => [s * (x + thick / 2), y, z]),
    outline.map(([z, y]): P3 => [s * (x - thick / 2), y, z]),
  )

export const boxerShape: CarShape = {
  coat: [BLUE, DEEP],
  wheelY: WHEEL_Y,
  wheel: 'gold',
  flaps: false,
  nose: { x: 0.52, y: 0.0, z: NOSE },
  tail: { x: 0.58, y: 0.15, z: TAIL - 0.01, w: 0.36, h: 0.11 },
  plate: null,
  lamps: () => [
    ...pair(NOSE + 0.012, [[0.3, 0.045], [0.66, 0.055], [0.7, -0.005], [0.32, -0.02]], 0.012).map((g) => tint(g, '#dfe6ee')),
    ...sides.map((s) => tint(disc(0.105, 0.025, s * 0.52, -0.175, NOSE + 0.02, 20), '#fff0c0')),
  ],
  body(add, cfg) {
    const { frontZ, rearZ } = cfg.wheels
    const centres = [frontZ, rearZ]
    const zs = new Set<number>()
    for (let z = NOSE; z >= TAIL; z -= 0.12) zs.add(Math.round(z * 100) / 100)
    zs.add(TAIL)
    for (const cz of centres) for (const k of [1, 0.8, 0.55, 0.28, 0, -0.28, -0.55, -0.8, -1]) zs.add(Math.round((cz + k * 0.375) * 1000) / 1000)
    // Tail to nose: that way round the loft faces look outwards.
    add(BLUE, loft([...zs].sort((a, b) => a - b).map((z) => hullRing(z, centres))))
    const czs: number[] = []
    for (let z = 1.04; z >= -1.44; z -= 0.11) czs.push(Math.round(z * 100) / 100)
    czs.push(-1.44)
    add(GLASS, loft(czs.slice().reverse().map(cabinRing)))
    add(BLUE, roofSkin())
    add(BLUE, scoop(), wingBlade())
    add('#05060a', box(0.5, 0.1, 0.01, 0, 0.255, 1.626))
    for (const s of sides) {
      add(BLUE,
        beam([s * 0.685, 0.27, 1.0], [s * 0.575, 0.65, 0.26], 0.05, 0.035),
        plate(s, 0.665, [[-0.78, 0.63], [-0.6, 0.655], [-1.18, 0.36], [-1.44, 0.285], [-1.3, 0.27], [-0.92, 0.42]], 0.05))
      add(GAP,
        beam([s * 0.705, 0.28, -0.16], [s * 0.585, 0.66, -0.18], 0.028, 0.02),
        beam([s * 0.715, 0.272, 0.98], [s * 0.72, 0.272, -1.36], 0.02, 0.018))
      add(BLUE, beam([s * 0.72, 0.3, 0.82], [s * 0.86, 0.335, 0.8], 0.03), blob(0.17, 0.105, 0.1, s * 0.9, 0.345, 0.79))
      add(GAP, box(0.15, 0.016, 0.24, s * 0.5, 0.2, 1.32, 0.1))
      for (const z of [0.68, -0.14, -0.88]) add(DEEP, beam([s * 0.848, -0.28, z], [s * 0.838, 0.24, z], 0.012, 0.01))
      for (const z of [-0.02, -0.74]) add(DEEP, box(0.02, 0.028, 0.14, s * 0.845, 0.185, z))
      add(DEEP, beam([s * 0.856, 0.045, 0.92], [s * 0.862, 0.06, -0.95], 0.014, 0.026))
      add(DEEP, roundedBar(0.09, 0.15, 1.62, s * 0.825, -0.4, 0.02))
      for (const cz of centres) {
        const lip = new THREE.TorusGeometry(0.382, 0.03, 6, 18, Math.PI).rotateY(Math.PI / 2)
        lip.scale(0.55, 1, 1)
        add(BLUE, lip.translate(s * 0.85, WHEEL_Y, cz))
        add('#101014', box(0.24, 0.3, 0.025, s * 0.79, -0.5, cz - 0.41, -0.08))
      }
      add('#e88a1c', patch(s, NOSE + 0.008, [[0.68, 0.05], [0.76, 0.045], [0.755, -0.01], [0.685, -0.015]], 0.01))
      add(RED, patch(s, TAIL - 0.008, [[0.72, 0.21], [0.79, 0.2], [0.785, 0.08], [0.72, 0.075]], 0.01))
      add(BLUE,
        plate(s, 0.55, [[-1.86, 0.29], [-2.08, 0.29], [-2.1, 0.72], [-1.9, 0.73]], 0.045),
        plate(s, 0.845, [[-1.84, 0.64], [-2.2, 0.63], [-2.2, 0.82], [-1.86, 0.84]], 0.028))
    }
    add(BLUE, patch(1, NOSE - 0.012, [[-0.74, -0.055], [0.74, -0.055], [0.7, -0.32], [-0.7, -0.32]], 0.014))
    add(GAP,
      ...pair(NOSE + 0.004, [[0.285, 0.065], [0.68, 0.075], [0.72, -0.03], [0.3, -0.045]], 0.01),
      patch(1, NOSE + 0.004, [[-0.27, 0.055], [0.27, 0.055], [0.24, -0.04], [-0.24, -0.04]], 0.01),
      patch(1, NOSE + 0.002, [[-0.33, -0.13], [0.33, -0.13], [0.36, -0.255], [-0.36, -0.255]], 0.012),
      ...sides.map((s) => disc(0.132, 0.03, s * 0.52, -0.175, NOSE + 0.008, 20)))
    add('#c8ccd4', bar(NOSE + 0.01, 0.24, 0.005, 0.022, 0.008))
    add(DEEP, beam([-0.74, -0.075, NOSE - 0.01], [0.74, -0.075, NOSE - 0.01], 0.018, 0.014))
    add('#101014', box(1.34, 0.05, 0.3, 0, -0.385, NOSE - 0.08))
    add(RED, ...pair(TAIL - 0.006, [[0.38, 0.215], [0.73, 0.21], [0.73, 0.085], [0.39, 0.08]], 0.012))
    add('#e88a1c', ...pair(TAIL - 0.01, [[0.39, 0.105], [0.55, 0.105], [0.55, 0.082], [0.39, 0.082]], 0.012))
    add('#e8ecf2', ...pair(TAIL - 0.01, [[0.57, 0.105], [0.72, 0.105], [0.72, 0.082], [0.57, 0.082]], 0.012))
    add(GAP, bar(TAIL - 0.004, 0.34, 0.045, 0.19, 0.008))
    add('#eceff6', bar(TAIL - 0.01, 0.23, 0.07, 0.165, 0.01))
    add(DEEP, beam([-0.76, -0.02, TAIL + 0.01], [0.76, -0.02, TAIL + 0.01], 0.018, 0.014))
    add(P.metal, disc(0.06, 0.16, -0.52, -0.3, TAIL - 0.03, 14))
    add(GAP, disc(0.045, 0.02, -0.52, -0.3, TAIL - 0.105, 14))
    add(GAP, box(1.3, 0.34, 3.6, 0, -0.2, 0), box(1.44, 0.08, 0.5, 0, -0.34, TAIL + 0.18))
  },
}
