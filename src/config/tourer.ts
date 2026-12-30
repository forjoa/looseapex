import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The tourer: a long bonnet with a straight six and two turbos under it, a tall wing, and only the
 * back wheels to put it down. The hit comes in the middle of the revs, and with the wheel turned
 * the tail goes with it: long, wide, smoky slides are what it does best.
 */
export const tourer: CarConfig = {
  ...coupe,
  id: 'tourer',
  name: 'the tourer',

  camera: { back: 0, up: -0.05 },

  body: {
    mass: 1500,
    halfExtents: [0.86, 0.27, 2.1],
    centreOfMass: [0, -0.25, -0.02],
    inertia: [2020, 2130, 600],
  },

  wheels: { radius: 0.318, halfTrack: 0.78, frontZ: 1.25, rearZ: -1.23, mountY: 0.02 },

  suspension: { ...coupe.suspension, stiffness: 22, compression: 2.75, rebound: 4.1, antiRoll: 11, rollInfluence: 0.44 },

  tyres: { gripFront: 1.1, gripRear: 1.19, peak: 1, tail: 0.8, spin: 0.42, drag: 0.4, offroad: { grip: 0.92, rolling: 1.2 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 11500,
    power: 234_000,
    reverseForce: 4600,
    frontShare: 0.21,
    brakeForce: 17600,
    brakeFront: 0.62,
    engineBraking: 1.4,
    drag: 1.68,
    gears: [14.5, 22, 30.5, 40, 50, 62],
    shift: [0.13, 0.15],
    idleRpm: 850,
    maxRpm: 7200,
    /** Two turbos: they arrive together in the middle, with a thump. */
    breath: [[0, 0.8], [0.38, 0.82], [0.52, 1.08], [0.75, 1.08], [1, 0.95]],
  },

  steering: { ...coupe.steering, rateIn: 5.4 },

  help: { ...crossover.help, traction: 1.12, calm: 0.62 },
}
