import { crossover, type CarConfig } from './car.ts'

/**
 * The baja truck: half a metre of suspension, big soft tyres and a lazy V8. Sand and rock
 * hardly slow it down. On a road it leans, takes its time to turn and longer to stop.
 */
export const truck: CarConfig = {
  id: 'truck',
  name: 'the truck',

  camera: { back: 1.5, up: 0.55 },

  body: {
    mass: 1950,
    halfExtents: [0.96, 0.34, 2.2],
    centreOfMass: [0, -0.4, 0.1],
    inertia: [3300, 3500, 1050],
  },

  wheels: { radius: 0.46, halfTrack: 0.96, frontZ: 1.55, rearZ: -1.5, mountY: 0.05 },

  suspension: {
    // Two thirds of a metre, on the softest springs there are. Barely any bars: it wallows on asphalt by design.
    restLength: 0.74,
    travel: 0.66,
    stiffness: 12,
    compression: 1.9,
    rebound: 2.9,
    firm: 1.8,
    bumpStop: 5,
    antiRoll: 2.5,
    maxForce: 90000,
    rollInfluence: 0.85,
  },

  tyres: { gripFront: 0.89, gripRear: 0.95, offroad: { grip: 1.27, rolling: 0.32 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 14200,
    power: 250_000,
    reverseForce: 7200,
    frontShare: 0.36,
    brakeForce: 19500,
    brakeFront: 0.6,
    engineBraking: 1.2,
    drag: 3.1,
    gears: [12, 18.5, 25, 32, 39, 47],
    idleRpm: 750,
    maxRpm: 5400,
  },

  steering: {
    lock: [[0, 0.58], [8, 0.46], [15, 0.29], [22, 0.19], [30, 0.13], [45, 0.09]],
    rateIn: 3.6,
    rateOut: 8,
    rateSpeedLoss: 0.45,
    keyCurve: 1.6,
  },

  arcade: {
    ...crossover.arcade,
    turnGain: 5.5,
    turnMaxAccel: 5.2,
    airUpright: 6,
    airDamping: 1.9,
    drift: { ...crossover.arcade.drift, angleFull: 0.62, blend: 0.28 },
  },
}
