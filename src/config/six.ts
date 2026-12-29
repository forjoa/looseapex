import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The six: a square-shouldered coupe from the end of the nineties with a straight six, two turbos
 * and four driven wheels. Quiet until the turbos wake up at half revs, then a long shove; it
 * begins a corner like a rear-driven car, and the front pulls it out.
 */
export const six: CarConfig = {
  ...coupe,
  id: 'six',
  name: 'the six',

  camera: { back: 0, up: -0.05 },

  body: {
    mass: 1540,
    halfExtents: [0.86, 0.27, 2.15],
    centreOfMass: [0, -0.25, 0.06],
    inertia: [2150, 2320, 640],
  },

  wheels: { radius: 0.325, halfTrack: 0.79, frontZ: 1.32, rearZ: -1.28, mountY: 0.02 },

  suspension: { ...coupe.suspension, stiffness: 22, compression: 2.8, rebound: 4.2, antiRoll: 13, rollInfluence: 0.42 },

  tyres: { gripFront: 1.09, gripRear: 1.17, peak: 1, tail: 0.79, spin: 0.46, drag: 0.4, offroad: { grip: 0.98, rolling: 1.05 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 11800,
    power: 236_000,
    reverseForce: 4600,
    frontShare: 0.36,
    brakeForce: 18200,
    brakeFront: 0.62,
    engineBraking: 1.3,
    drag: 1.72,
    gears: [14, 22, 30.5, 39.5, 49, 61],
    shift: [0.12, 0.15],
    idleRpm: 950,
    maxRpm: 8000,
    /** Two turbos: little below them, all of it from half revs on. */
    breath: [[0, 0.8], [0.35, 0.84], [0.55, 1.05], [0.8, 1.06], [1, 0.97]],
  },

  steering: { ...coupe.steering, rateIn: 5.4 },

  help: { ...crossover.help, traction: 0.98, calm: 0.58 },
}
