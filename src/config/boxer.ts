import { crossover, type CarConfig } from './car.ts'

/**
 * The boxer: a road car on all-season tyres that happens to be at home on a forest track.
 * The flat engine sits low and the drive is split evenly, so it leans less and stays level
 * headed; it has less power than the others and has to carry its speed.
 */
export const boxer: CarConfig = {
  ...crossover,
  id: 'boxer',
  name: 'the boxer',

  body: {
    mass: 1420,
    halfExtents: [0.86, 0.32, 2.05],
    centreOfMass: [0, -0.27, 0.06],
    inertia: [2020, 2220, 640],
  },

  wheels: { radius: 0.335, halfTrack: 0.79, frontZ: 1.28, rearZ: -1.24, mountY: 0.02 },

  // Low engine, long legs: the calmest of the set, with a little more bar than the crossover.
  suspension: { ...crossover.suspension, restLength: 0.476, travel: 0.38, stiffness: 19, compression: 2.4, rebound: 3.7, antiRoll: 9, rollInfluence: 0.5 },

  tyres: { gripFront: 1.08, gripRear: 1.19, peak: 1, tail: 0.8, spin: 0.46, drag: 0.4, offroad: { grip: 1.1, rolling: 0.75 } },

  drivetrain: { ...crossover.drivetrain, maxForce: 9900, power: 178_000, frontShare: 0.5, brakeForce: 16300, maxRpm: 6400, shift: [0.07, 0.1] },
}
