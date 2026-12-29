import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The fastback: short, wide, and simple. A big V6 without a turbo, so the pull is there the moment
 * the pedal is, at any revs, and never surprises. The short wheelbase makes it quick to turn in;
 * the wide back tyres keep it honest.
 */
export const fastback: CarConfig = {
  ...coupe,
  id: 'fastback',
  name: 'the fastback',

  camera: { back: -0.03, up: -0.05 },

  body: {
    mass: 1480,
    halfExtents: [0.88, 0.27, 2.0],
    centreOfMass: [0, -0.25, 0.02],
    inertia: [1880, 1900, 610],
  },

  wheels: { radius: 0.335, halfTrack: 0.79, frontZ: 1.25, rearZ: -1.23, mountY: 0.02 },

  suspension: { ...coupe.suspension, stiffness: 22, compression: 2.8, rebound: 4.2, antiRoll: 14, rollInfluence: 0.4 },

  tyres: { gripFront: 1.1, gripRear: 1.17, peak: 1, tail: 0.78, spin: 0.455, drag: 0.4, offroad: { grip: 0.95, rolling: 1.1 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 11200,
    power: 212_000,
    reverseForce: 4600,
    frontShare: 0.21,
    brakeForce: 17500,
    brakeFront: 0.62,
    engineBraking: 1.6,
    drag: 1.72,
    gears: [14, 21, 29, 38, 48, 60],
    shift: [0.12, 0.13],
    idleRpm: 800,
    maxRpm: 7500,
    /** No turbo to wait for: the same at any revs, and full from low down. */
    breath: [[0, 1.04], [0.4, 1.04], [0.7, 1.02], [1, 0.95]],
  },

  steering: { ...coupe.steering, rateIn: 5.6 },

  help: { ...crossover.help, traction: 1.2, calm: 0.62 },
}
