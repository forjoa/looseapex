import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The hypercar: two seats, sixteen cylinders and four turbos behind them, and nearly two tonnes to
 * move. Nothing pulls like it above a hundred. In a bend every one of those kilos is still there:
 * brake early, turn once, and let four driven wheels do the rest.
 */
export const hyper: CarConfig = {
  ...coupe,
  id: 'hyper',
  name: 'the hypercar',

  camera: { back: 0.1, up: -0.04 },

  body: {
    mass: 1880,
    halfExtents: [0.95, 0.26, 2.15],
    centreOfMass: [0, -0.27, -0.04],
    inertia: [2700, 2950, 860],
  },

  wheels: { radius: 0.345, halfTrack: 0.84, frontZ: 1.31, rearZ: -1.31, mountY: 0.02 },

  suspension: { ...coupe.suspension, stiffness: 22, compression: 2.7, rebound: 4.1, antiRoll: 12, rollInfluence: 0.36 },

  tyres: { gripFront: 1.12, gripRear: 1.2, peak: 1, tail: 0.78, spin: 0.42, drag: 0.4, offroad: { grip: 0.9, rolling: 1.5 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 13900,
    power: 335_000,
    reverseForce: 5200,
    frontShare: 0.34,
    brakeForce: 24500,
    brakeFront: 0.6,
    engineBraking: 1.5,
    drag: 1.72,
    gears: [17, 26, 36, 47, 59, 74],
    shift: [0.09, 0.1],
    idleRpm: 750,
    maxRpm: 6700,
    /** Four turbos, two at a time: strong early, and stronger once all of them blow. */
    breath: [[0, 0.98], [0.3, 1], [0.5, 1.05], [0.85, 1.04], [1, 0.97]],
  },

  steering: { ...coupe.steering, rateIn: 5 },

  help: { ...crossover.help, traction: 1.25, calm: 0.64 },
}
