import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The old family car: long, soft, driven from the back, with a carburettor and a gearbox that takes
 * its time. It is the slowest of all in a straight line and does not mind. It leans, it floats, and
 * once it is sideways it stays there like an armchair.
 */
export const sedan: CarConfig = {
  ...coupe,
  id: 'sedan',
  name: 'the family saloon',

  camera: { back: 0.12, up: 0 },

  body: {
    mass: 1250,
    halfExtents: [0.8, 0.28, 2.2],
    centreOfMass: [0, -0.23, 0.03],
    inertia: [1900, 2050, 520],
  },

  wheels: { radius: 0.315, halfTrack: 0.76, frontZ: 1.34, rearZ: -1.32, mountY: 0.02 },

  suspension: { ...coupe.suspension, restLength: 0.4425, stiffness: 17, compression: 2.1, rebound: 3.1, antiRoll: 7, rollInfluence: 0.52 },

  tyres: { gripFront: 1.06, gripRear: 1.12, peak: 1, tail: 0.82, spin: 0.42, drag: 0.36, offroad: { grip: 1, rolling: 0.95 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 7900,
    power: 138_000,
    reverseForce: 4000,
    frontShare: 0.21,
    brakeForce: 13200,
    brakeFront: 0.62,
    engineBraking: 1.4,
    drag: 1.62,
    gears: [11.5, 17.5, 24.5, 32, 40, 48],
    shift: [0.2, 0.24],
    idleRpm: 960,
    maxRpm: 6400,
    /** Four large cylinders in no hurry. */
    breath: [[0, 1.03], [0.4, 1.05], [0.7, 1.02], [1, 0.92]],
  },

  steering: { ...coupe.steering, rateIn: 4.6 },

  help: { ...crossover.help, traction: 1.1, calm: 0.66 },
}
