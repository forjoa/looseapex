import { crossover, type CarConfig } from './car.ts'

/**
 * The drift coupe: low, light at the back, and driven by the rear wheels only. The one car whose
 * throttle steers: floor it with the wheel turned and the tail comes round, no handbrake needed.
 * Wide slides are easy to hold; launches, climbs and loose ground are where it pays.
 */
export const coupe: CarConfig = {
  id: 'coupe',
  name: 'the coupe',

  camera: { back: -0.1, up: -0.08 },

  body: {
    mass: 1190,
    halfExtents: [0.84, 0.27, 2.0],
    centreOfMass: [0, -0.24, -0.1],
    inertia: [1560, 1640, 480],
  },

  wheels: { radius: 0.32, halfTrack: 0.78, frontZ: 1.3, rearZ: -1.22, mountY: 0.02 },

  suspension: {
    restLength: 0.37,
    travel: 0.24,
    stiffness: 40,
    compression: 3.9,
    rebound: 5,
    bumpStop: 7,
    maxForce: 60000,
    rollInfluence: 0.4,
  },

  tyres: { gripFront: 1.02, gripRear: 1.03, offroad: { grip: 0.92, rolling: 1.2 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 9200,
    power: 172_000,
    reverseForce: 4300,
    frontShare: 0,
    brakeForce: 14200,
    brakeFront: 0.62,
    engineBraking: 1.4,
    drag: 1.72,
    gears: [12.5, 19, 26.5, 34.5, 43, 54],
    idleRpm: 1050,
    maxRpm: 7600,
  },

  steering: {
    lock: [[0, 0.62], [8, 0.54], [15, 0.36], [22, 0.235], [30, 0.155], [45, 0.095]],
    rateIn: 4.8,
    rateOut: 11,
    rateSpeedLoss: 0.4,
    keyCurve: 1.8,
  },

  arcade: {
    ...crossover.arcade,
    counterSteer: 0.4,
    counterSteerDrift: 0.85,
    turnMaxAccel: 6,
    // Only two wheels push, so they may use all they have: enough to pull away on any climb.
    traction: 1.25,
    slipFree: 0.1,
    slipGain: 11,
    outerBrake: 1500,
    drift: {
      ...crossover.arcade.drift,
      powerSteer: 0.95,
      powerSpeed: 14,
      holdSpeed: 4,
      angleNeutral: 0.12,
      angleFull: 0.82,
      angleGain: 3.8,
      yawGain: 7.5,
      maxAccel: 10,
      rearGrip: 0.74,
      blend: 0.2,
      sustain: 0.52,
      throttleBoost: 1.3,
    },
  },
}
