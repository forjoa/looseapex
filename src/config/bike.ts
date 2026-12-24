import { crossover, type CarConfig } from './car.ts'

/**
 * The bike: a rally motorcycle with its rider, 260 kg between them. The physics still stand on
 * four rays, two very close pairs, so it cannot fall over sideways on its own; the lean is
 * drawn from the corner it is taking (see CarView). It pulls hard, stops late and has the
 * least rubber of all.
 */
export const bike: CarConfig = {
  id: 'bike',
  name: 'the bike',
  leans: 0.85,
  balance: 70,

  camera: { back: -0.7, up: 0 },

  body: {
    mass: 260,
    halfExtents: [0.34, 0.36, 1.02],
    centreOfMass: [0, -0.34, 0],
    inertia: [95, 105, 34],
  },

  wheels: { radius: 0.34, halfTrack: 0.27, frontZ: 0.76, rearZ: -0.74, mountY: 0.02 },

  suspension: {
    restLength: 0.5,
    travel: 0.38,
    stiffness: 24,
    compression: 3,
    rebound: 4,
    bumpStop: 6,
    maxForce: 14000,
    rollInfluence: 0.1,
  },

  tyres: { gripFront: 1.17, gripRear: 1.17, offroad: { grip: 1.06, rolling: 0.7 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 2100,
    power: 38_500,
    reverseForce: 700,
    reverseTopSpeed: 3,
    frontShare: 0,
    brakeForce: 2700,
    brakeFront: 0.6,
    engineBraking: 1.3,
    drag: 0.42,
    gears: [15, 22, 29, 36, 43, 52],
    idleRpm: 1500,
    maxRpm: 9800,
  },

  steering: {
    lock: [[0, 0.6], [8, 0.48], [15, 0.3], [22, 0.2], [30, 0.135], [45, 0.085]],
    rateIn: 4.2,
    rateOut: 9,
    rateSpeedLoss: 0.4,
    keyCurve: 1.7,
  },

  arcade: {
    ...crossover.arcade,
    outerBrake: 420,
    traction: 1.2,
    airUpright: 7,
    airDamping: 2,
    drift: { ...crossover.arcade.drift, angleFull: 0.6, sustain: 0.34 },
  },
}
