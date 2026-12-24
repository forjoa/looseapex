// The crossover. Every number that defines how the car feels lives here.
// Units: kg, m, s, N, rad unless noted. +Z is forward, +X is left, +Y is up.

export const crossover = {
  name: 'the crossover',

  body: {
    mass: 1350,
    /** Collider half extents (x, y, z). */
    halfExtents: [0.86, 0.32, 2.0],
    /** Centre of mass relative to the body origin. Low = forgiving. */
    centreOfMass: [0, -0.22, 0.05],
    /** Principal inertia: pitch, yaw, roll. */
    inertia: [1900, 2100, 620],
  },

  wheels: {
    radius: 0.37,
    halfTrack: 0.8,
    frontZ: 1.32,
    rearZ: -1.3,
    /** Height of the suspension mount relative to the body origin. */
    mountY: 0.02,
  },

  suspension: {
    restLength: 0.44,
    travel: 0.3,
    /** Per unit of chassis mass. Static sag = g / (4 * stiffness), about 9 cm. */
    stiffness: 27,
    /** A little under critical (critical is about 5.2): one soft wobble, then settle. */
    compression: 3.0,
    rebound: 3.9,
    /** Extra stiffness over the last third of the travel, so landings do not slam. */
    bumpStop: 5,
    maxForce: 60000,
    /** Share of the tyre side force that rolls the body. 1 = full physical moment. */
    rollInfluence: 0.55,
  },

  tyres: {
    /** Rear slightly above front: planted until the player asks to slide. */
    gripFront: 1.0,
    gripRear: 1.07,
  },

  drivetrain: {
    /** Launch force limit and power limit; force = min(maxForce, power / speed). */
    maxForce: 9800,
    power: 190_000,
    reverseForce: 5200,
    reverseTopSpeed: 9,
    /** Share of drive on the front axle. */
    frontShare: 0.45,
    brakeForce: 15500,
    brakeFront: 0.62,
    /** Deceleration when lifting off, m/s^2. */
    engineBraking: 1.1,
    /** Aerodynamic drag, N per (m/s)^2. Sets top speed around 165 km/h. */
    drag: 1.75,
    gears: [13, 20, 27.5, 35, 42, 52],
    idleRpm: 950,
    maxRpm: 6900,
  },

  steering: {
    /** Speed (m/s) to maximum wheel angle (rad). */
    lock: [
      [0, 0.6],
      [8, 0.47],
      [15, 0.3],
      [22, 0.2],
      [30, 0.135],
      [45, 0.09],
    ],
    /** How fast the steering follows a digital key, full-lock units per second. */
    rateIn: 4.6,
    rateOut: 7.5,
    /** Steering gets this much slower at 45 m/s. */
    rateSpeedLoss: 0.45,
  },
} as const

export type CarConfig = typeof crossover
