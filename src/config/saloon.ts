import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The saloon: four doors, five seats, and a big V8 that breathes by itself. The heaviest of the fast
 * ones and the calmest: it leans on its long wheelbase, pulls from nothing, and slides like a
 * large animal, slowly and on purpose.
 */
export const saloon: CarConfig = {
  ...coupe,
  id: 'saloon',
  name: 'the saloon',

  camera: { back: 0.12, up: -0.05 },

  body: {
    mass: 1720,
    halfExtents: [0.86, 0.27, 2.25],
    centreOfMass: [0, -0.25, 0.03],
    inertia: [2600, 2800, 720],
  },

  wheels: { radius: 0.325, halfTrack: 0.79, frontZ: 1.38, rearZ: -1.36, mountY: 0.02 },

  suspension: { ...coupe.suspension, stiffness: 22, compression: 2.7, rebound: 4.1, antiRoll: 11, rollInfluence: 0.46 },

  tyres: { gripFront: 1.09, gripRear: 1.16, peak: 1, tail: 0.79, spin: 0.455, drag: 0.4, offroad: { grip: 0.95, rolling: 1.1 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 12600,
    power: 252_000,
    reverseForce: 4600,
    frontShare: 0.21,
    brakeForce: 20000,
    brakeFront: 0.62,
    engineBraking: 1.4,
    drag: 1.8,
    gears: [14.5, 22.5, 31, 41, 51, 63],
    shift: [0.14, 0.16],
    idleRpm: 700,
    maxRpm: 7000,
    /** Eight cylinders: strong from nothing, strongest in the middle. */
    breath: [[0, 1.02], [0.3, 1.04], [0.6, 1.06], [0.85, 1.02], [1, 0.94]],
  },

  steering: { ...coupe.steering, rateIn: 5 },

  help: { ...crossover.help, traction: 1.2, calm: 0.64 },
}
