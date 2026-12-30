import { crossover, type CarConfig } from './car.ts'

/**
 * The rally hatch: light, short and eager. Same vehicle code and the same helpers as the
 * crossover, only weaker ones: it turns in sooner, slides wider and expects you to catch it.
 */
export const hatch: CarConfig = {
  id: 'hatch',
  name: 'the hatch',

  camera: { back: 0, up: 0 },

  body: {
    mass: 1080,
    halfExtents: [0.82, 0.3, 1.78],
    centreOfMass: [0, -0.18, 0.12],
    inertia: [1320, 1430, 440],
  },

  wheels: { radius: 0.325, halfTrack: 0.79, frontZ: 1.29, rearZ: -1.23, mountY: 0.02 },

  suspension: {
    // The shortest travel of the set and the quickest rebound: busy, never hard.
    restLength: 0.418,
    travel: 0.32,
    stiffness: 21,
    compression: 2.6,
    rebound: 3.5,
    firm: 1.8,
    bumpStop: 5,
    antiRoll: 11,
    maxForce: 60000,
    rollInfluence: 0.5,
  },

  tyres: { gripFront: 1.11, gripRear: 1.16, peak: 1, tail: 0.82, spin: 0.44, drag: 0.33, offroad: { grip: 1, rolling: 1 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 8300,
    power: 172_000,
    reverseForce: 4300,
    frontShare: 0.5,
    brakeForce: 12800,
    brakeFront: 0.6,
    engineBraking: 1.5,
    drag: 1.5,
    gears: [11.5, 17.5, 24.5, 32, 40, 50],
    shift: [0.19, 0.22],
    idleRpm: 900,
    maxRpm: 6700,
  },

  steering: {
    lock: [[0, 0.62], [8, 0.58], [15, 0.42], [22, 0.29], [30, 0.195], [45, 0.1], [65, 0.05]],
    counter: 0.2,
    rateIn: 5.8,
    rateOut: 11,
    rateSpeedLoss: 0.4,
    keyCurve: 1.8,
  },

  help: { ...crossover.help, calm: 0.55, steady: 0.35, deepCalm: 13 },
}
