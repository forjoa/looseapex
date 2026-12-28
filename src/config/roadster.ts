import { crossover, type CarConfig } from './car.ts'

/**
 * The roadster: the smallest car here, light, rear-driven and honest about it. Less power than
 * the coupe and more grip at the back, so it flows where the coupe slides; the roof is cloth,
 * the lamps sleep in the nose, and every road is a rally road anyway.
 */
export const roadster: CarConfig = {
  id: 'roadster',
  name: 'the roadster',

  camera: { back: -0.15, up: -0.1 },

  body: {
    mass: 1120,
    halfExtents: [0.78, 0.25, 1.85],
    centreOfMass: [0, -0.28, -0.02],
    inertia: [1400, 1480, 540],
  },

  wheels: { radius: 0.31, halfTrack: 0.78, frontZ: 1.12, rearZ: -1.08, mountY: 0.02 },

  suspension: {
    restLength: 0.44,
    travel: 0.34,
    stiffness: 21,
    compression: 2.8,
    rebound: 4.2,
    firm: 1.8,
    bumpStop: 5,
    antiRoll: 16,
    maxForce: 60000,
    rollInfluence: 0.34,
  },

  tyres: { gripFront: 1.1, gripRear: 1.12, peak: 1, tail: 0.78, spin: 0.5, drag: 0.4, offroad: { grip: 1, rolling: 1.05 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 9000,
    power: 140_000,
    reverseForce: 3800,
    frontShare: 0.15,
    brakeForce: 12800,
    brakeFront: 0.6,
    engineBraking: 1.3,
    drag: 1.62,
    gears: [12.5, 19, 26.5, 34.5, 43, 54],
    shift: [0.14, 0.16],
    idleRpm: 1000,
    maxRpm: 7200,
  },

  steering: {
    lock: [[0, 0.62], [8, 0.6], [15, 0.47], [22, 0.3], [30, 0.19], [45, 0.09], [65, 0.05]],
    counter: 0.2,
    rateIn: 5.4,
    rateOut: 10.5,
    rateSpeedLoss: 0.42,
    keyCurve: 1.8,
  },

  help: { ...crossover.help, traction: 1.25, calm: 0.65, carry: 0.15, carryFrom: 18 },
}
