import * as THREE from 'three'
import type { CarShape, WheelStyle } from './car-model.ts'
import { bar, disc, GAP, pair, sides } from './bodywork.ts'
import { beam, blob, box, loft, tint } from './geo.ts'

// The five fast road cars, as they are for the moment before their model has come: a hull, a glasshouse
// and a wing through a handful of stations. What they really look like is in tools/models-src.

type P3 = THREE.Vector3Tuple
/** z, height of the top, half width there, half width of the flank. */
type Station = readonly [number, number, number, number]
interface Sketch {
  coat: string
  wheel: WheelStyle
  floor: number
  wheelY: number
  hull: readonly Station[]
  cabin: readonly Station[]
  /** The roof runs from one height of z to another in the colour of the car. */
  roof: readonly [number, number, number]
  lamps: { x: number; y: number; w: number; h: number }
  tail: { x: number; y: number; w: number; h: number }
  /** Height, z and half width of its blade. */
  wing?: readonly [number, number, number]
  round?: boolean
}

const section = (floor: number, [z, top, deck, flank]: Station): P3[] => {
  const half: [number, number][] = [[flank * 0.8, floor], [flank * 0.97, floor + 0.1], [flank, top - 0.22], [(flank + deck) / 2, top - 0.06], [deck, top - 0.015]]
  for (let i = 1; i < half.length; i++) half[i][1] = Math.max(half[i][1], half[i - 1][1] + 0.002)
  return [...half.map(([x, y]): P3 => [x, y, z]), [0, top + 0.012, z], ...half.slice().reverse().map(([x, y]): P3 => [-x, y, z])]
}

export function sketch(s: Sketch): CarShape {
  const [front, back] = [s.hull[0][0], s.hull[s.hull.length - 1][0]]
  return {
    coat: [s.coat],
    wheelY: s.wheelY,
    wheel: s.wheel,
    plate: null,
    nose: { x: s.lamps.x, y: s.lamps.y, z: front },
    tail: { ...s.tail, z: back - 0.01 },
    lamps: () => pair(front - 0.05, [[s.lamps.x - s.lamps.w / 2, s.lamps.y + s.lamps.h / 2], [s.lamps.x + s.lamps.w / 2, s.lamps.y + s.lamps.h / 2], [s.lamps.x + s.lamps.w / 2, s.lamps.y - s.lamps.h / 2], [s.lamps.x - s.lamps.w / 2, s.lamps.y - s.lamps.h / 2]], 0.07).map((g) => tint(g, '#dfe6ee')),
    body(add, cfg) {
      add(s.coat, loft(s.hull.slice().reverse().map((q) => section(s.floor, q))))
      add('#10151f', loft(s.cabin.slice().reverse().map((q) => section(s.cabin[0][1] - 0.1, q))))
      const [from, to, up] = s.roof
      const wide = Math.min(...s.cabin.map((q) => q[2]))
      add(s.coat, box(wide * 2 + 0.03, 0.03, from - to, 0, up + 0.012, (from + to) / 2))
      for (const k of sides) {
        const [foot, head] = [s.cabin[0], s.cabin.find((q) => q[1] > up - 0.05)!]
        add(s.coat, beam([k * foot[3], foot[1], foot[0]], [k * (head[2] + 0.02), head[1], head[0]], 0.05), blob(0.17, 0.1, 0.1, k * 0.9, foot[1] + 0.08, foot[0] - 0.35))
        for (const z of [cfg.wheels.frontZ, cfg.wheels.rearZ]) add(GAP, disc(cfg.wheels.radius + 0.035, 0.02, 0, 0, 0, 20).rotateY(Math.PI / 2).translate(k * 0.855, s.wheelY, z))
      }
      add(GAP, bar(front - 0.02, 0.34, s.floor + 0.12, s.floor + 0.26, 0.05))
      if (s.wing) {
        const [y, z, w] = s.wing
        add(s.coat, box(w * 2, 0.03, 0.2, 0, y, z, 0.1), ...sides.map((k) => box(0.04, y - 0.3, 0.16, k * w * 0.8, 0.3 + (y - 0.3) / 2, z + 0.04)))
      }
      if (s.round) add('#8c0a0e', ...sides.flatMap((k) => [0.62, 0.38].map((x) => disc(0.075, 0.03, k * x, s.tail.y, back - 0.005, 16))))
    },
  }
}

export const sixShape = sketch({
  coat: '#1c47b8', wheel: 'silver', floor: -0.42, wheelY: -0.309,
  hull: [[2.22, 0.12, 0.62, 0.74], [2.05, 0.17, 0.72, 0.83], [1.32, 0.29, 0.74, 0.86], [0.4, 0.33, 0.74, 0.85], [-1.28, 0.34, 0.74, 0.88], [-2.05, 0.33, 0.7, 0.82], [-2.18, 0.28, 0.66, 0.78]],
  cabin: [[0.95, 0.34, 0.68, 0.74], [0.2, 0.67, 0.52, 0.7], [-0.7, 0.68, 0.52, 0.7], [-1.55, 0.36, 0.6, 0.72]],
  roof: [0.15, -0.72, 0.69], lamps: { x: 0.55, y: 0.06, w: 0.32, h: 0.12 }, tail: { x: 0.6, y: 0.16, w: 0.18, h: 0.18 }, wing: [0.53, -1.97, 0.66], round: true,
})
export const rotaryShape = sketch({
  coat: '#e8b407', wheel: 'silver', floor: -0.42, wheelY: -0.303,
  hull: [[1.9, -0.02, 0.5, 0.66], [1.6, 0.08, 0.62, 0.8], [1.2, 0.15, 0.68, 0.87], [0.4, 0.2, 0.7, 0.85], [-1.18, 0.28, 0.68, 0.86], [-1.85, 0.25, 0.58, 0.76], [-2.08, 0.12, 0.5, 0.7]],
  cabin: [[0.8, 0.22, 0.62, 0.7], [0.05, 0.56, 0.46, 0.64], [-0.5, 0.58, 0.46, 0.64], [-1.6, 0.27, 0.52, 0.62]],
  roof: [0.0, -0.6, 0.58], lamps: { x: 0.55, y: -0.08, w: 0.26, h: 0.09 }, tail: { x: 0.52, y: 0.08, w: 0.36, h: 0.1 }, wing: [0.38, -1.85, 0.68], round: true,
})
export const fastbackShape = sketch({
  coat: '#f1f2f2', wheel: 'black', floor: -0.42, wheelY: -0.318,
  hull: [[2.0, 0.02, 0.56, 0.72], [1.8, 0.1, 0.68, 0.84], [1.25, 0.24, 0.72, 0.9], [0.5, 0.29, 0.7, 0.87], [-1.23, 0.3, 0.7, 0.9], [-1.8, 0.28, 0.6, 0.8], [-1.95, 0.2, 0.55, 0.74]],
  cabin: [[0.85, 0.28, 0.66, 0.74], [0.05, 0.6, 0.5, 0.68], [-0.5, 0.58, 0.5, 0.68], [-1.65, 0.31, 0.52, 0.62]],
  roof: [0.02, -0.6, 0.61], lamps: { x: 0.68, y: 0.08, w: 0.16, h: 0.2 }, tail: { x: 0.66, y: 0.18, w: 0.18, h: 0.16 },
})
export const tourerShape = sketch({
  coat: '#d14a0a', wheel: 'silver', floor: -0.42, wheelY: -0.297,
  hull: [[2.08, 0.0, 0.52, 0.7], [1.85, 0.08, 0.66, 0.82], [1.25, 0.22, 0.7, 0.87], [0.4, 0.28, 0.7, 0.86], [-1.23, 0.32, 0.7, 0.88], [-1.9, 0.27, 0.6, 0.78], [-2.12, 0.18, 0.54, 0.72]],
  cabin: [[0.85, 0.28, 0.66, 0.74], [0.02, 0.6, 0.5, 0.68], [-0.55, 0.6, 0.5, 0.68], [-1.7, 0.31, 0.52, 0.62]],
  roof: [0.0, -0.65, 0.61], lamps: { x: 0.58, y: 0.03, w: 0.3, h: 0.12 }, tail: { x: 0.5, y: 0.12, w: 0.36, h: 0.11 }, wing: [0.56, -1.95, 0.62], round: true,
})
export const saloonShape = sketch({
  coat: '#a3a8ad', wheel: 'silver', floor: -0.42, wheelY: -0.303,
  hull: [[2.16, 0.1, 0.58, 0.72], [1.95, 0.17, 0.7, 0.82], [1.38, 0.27, 0.74, 0.87], [0.5, 0.33, 0.74, 0.86], [-1.36, 0.37, 0.72, 0.85], [-2.2, 0.37, 0.64, 0.76], [-2.42, 0.28, 0.6, 0.72]],
  cabin: [[0.98, 0.34, 0.68, 0.74], [0.2, 0.7, 0.54, 0.7], [-0.95, 0.72, 0.54, 0.7], [-1.8, 0.38, 0.6, 0.7]],
  roof: [0.1, -0.95, 0.72], lamps: { x: 0.52, y: 0.02, w: 0.36, h: 0.12 }, tail: { x: 0.58, y: 0.08, w: 0.26, h: 0.16 },
})
export const pocketShape = sketch({
  coat: '#c3151b', wheel: 'black', floor: -0.42, wheelY: -0.303,
  hull: [[1.98, 0.02, 0.6, 0.78], [1.8, 0.14, 0.7, 0.84], [1.25, 0.32, 0.72, 0.88], [0.5, 0.36, 0.72, 0.84], [-1.23, 0.4, 0.7, 0.88], [-1.65, 0.36, 0.62, 0.8]],
  cabin: [[0.95, 0.38, 0.68, 0.74], [0.25, 0.74, 0.55, 0.7], [-0.8, 0.72, 0.54, 0.68], [-1.55, 0.42, 0.58, 0.68]],
  roof: [0.2, -0.95, 0.76], lamps: { x: 0.56, y: 0.12, w: 0.34, h: 0.12 }, tail: { x: 0.62, y: 0.28, w: 0.24, h: 0.14 },
})
export const sedanShape = sketch({
  coat: '#8fa9b8', wheel: 'silver', floor: -0.42, wheelY: -0.293,
  hull: [[2.04, 0.06, 0.62, 0.74], [1.9, 0.14, 0.68, 0.78], [1.34, 0.24, 0.72, 0.81], [0.5, 0.31, 0.72, 0.8], [-1.32, 0.34, 0.7, 0.8], [-2.2, 0.3, 0.66, 0.77], [-2.3, 0.22, 0.64, 0.75]],
  cabin: [[0.85, 0.32, 0.66, 0.72], [0.15, 0.72, 0.52, 0.68], [-1.05, 0.72, 0.52, 0.68], [-1.55, 0.36, 0.6, 0.7]],
  roof: [0.12, -1.02, 0.74], lamps: { x: 0.56, y: 0.0, w: 0.32, h: 0.14 }, tail: { x: 0.58, y: 0.08, w: 0.32, h: 0.14 },
})
export const hyperShape = sketch({
  coat: '#1673c9', wheel: 'silver', floor: -0.46, wheelY: -0.323,
  hull: [[2.1, -0.06, 0.5, 0.78], [1.9, 0.02, 0.7, 0.9], [1.31, 0.19, 0.8, 0.95], [0.5, 0.21, 0.76, 0.91], [-1.31, 0.29, 0.78, 0.97], [-2.0, 0.2, 0.74, 0.9]],
  cabin: [[0.9, 0.24, 0.66, 0.76], [0.1, 0.5, 0.5, 0.7], [-0.7, 0.5, 0.46, 0.68], [-1.9, 0.26, 0.4, 0.6]],
  roof: [0.05, -0.75, 0.52], lamps: { x: 0.62, y: 0.0, w: 0.4, h: 0.08 }, tail: { x: 0.45, y: 0.02, w: 0.8, h: 0.04 },
})
