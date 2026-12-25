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

  tyres: { gripFront: 1.05, gripRear: 1.07, offroad: { grip: 1, rolling: 1 } },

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
    idleRpm: 1100,
    maxRpm: 7900,
  },

  steering: {
    lock: [[0, 0.62], [8, 0.5], [15, 0.33], [22, 0.225], [30, 0.155], [45, 0.1]],
    rateIn: 4.8,
    rateOut: 11,
    rateSpeedLoss: 0.4,
    keyCurve: 1.8,
  },

  arcade: {
    ...crossover.arcade,
    counterSteer: 0.4,
    counterSteerDrift: 0.8,
    turnGain: 6,
    turnMaxAccel: 6.5,
    slipFree: 0.1,
    slipGain: 11,
    outerBrake: 1500,
    drift: {
      ...crossover.arcade.drift,
      angleNeutral: 0.12,
      angleFull: 0.8,
      angleGain: 3.7,
      rearGrip: 0.76,
      blend: 0.18,
      // Wider slides scrub more speed; the throttle has to win it back.
      sustain: 0.46,
      throttleBoost: 1.35,
    },
  },
}
