// The crossover. Every number that defines how the car feels lives here.
// Units: kg, m, s, N, rad unless noted. +Z is forward, +X is left, +Y is up.

export const crossover = {
  id: 'crossover',
  name: 'the crossover',

  /** Chase camera, metres further back and up. */
  camera: { back: 0, up: 0 },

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

  /** A gravel setup: soft springs with room to move, and dampers that do the work. */
  suspension: {
    restLength: 0.49,
    travel: 0.4,
    /** Per unit of chassis mass. Static sag = g / (4 * stiffness), 14 cm: as far as a wheel can drop into a hole. */
    stiffness: 17.5,
    /** Damping near ride height. Critical is sqrt(stiffness), 4.2: small bumps go under it unnoticed. */
    compression: 2.2,
    /** More than compression, so the body comes back up in one slow movement. */
    rebound: 3.4,
    /** Second stage: both grow by this factor towards full travel. */
    firm: 1.6,
    /** Extra stiffness over the last 40 % of the travel: progressive, never a wall. */
    bumpStop: 5,
    /** Bars between left and right, in the units of stiffness: they hold the roll so the springs stay soft. */
    antiRoll: 14,
    maxForce: 60000,
    /** Share of the tyre side force that rolls the body. 1 = full physical moment. */
    rollInfluence: 0.55,
  },

  tyres: {
    /** Rear slightly above front: planted until the player asks to slide. */
    gripFront: 1.0,
    gripRear: 1.07,
    /** Multipliers on surfaces that are not a road. */
    offroad: { grip: 1, rolling: 1 },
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
    rateIn: 4,
    rateOut: 10,
    /** Steering gets this much slower at 45 m/s. */
    rateSpeedLoss: 0.45,
    /** Key response curve: above 1, a tap is a nudge and a hold is still full lock. */
    keyCurve: 1.8,
  },

  /**
   * The arcade layer: invisible help on top of the tyres. See docs/physics.md, section 3.
   * If a first-time player spins in the first corner, this block is too weak.
   */
  arcade: {
    /** Wheels steer into a slide by this share of the slip angle. */
    counterSteer: 0.45,
    counterSteerDrift: 0.85,

    /** Turn assist: chase the yaw rate the steering asks for. 1/s, then a cap in rad/s^2. */
    turnGain: 6,
    turnMaxAccel: 5.5,
    /** Never ask for more cornering than this share of the available grip. */
    turnGripShare: 1.0,

    /**
     * The turn assist would cancel the pull of one side running on a draggier surface, so
     * it is told to allow it: yaw rate (rad/s) per unit of rolling resistance difference.
     */
    surfacePull: 1.6,

    /**
     * Understeer scrub: asking for more turn than the tyres have sheds speed (share of grip),
     * so holding the key eventually brings the car round. The engine is never cut: that felt
     * like the car braking on its own.
     */
    /** Starts at this multiple of the grip-limited turn rate, and only above this speed (m/s). */
    scrubFrom: 1.0,
    scrubSpeed: 11,
    scrub: 0.25,

    /** Stability: pull the nose back to the direction of travel once slip passes the free angle (rad). */
    slipFree: 0.07,
    slipGain: 14,
    /** Brake force on the outer front wheel per rad/s of excess yaw, N. */
    outerBrake: 2600,

    /** Extra braking on top of the tyres, as a share of surface grip. */
    brakeAssist: 0.35,

    /** Traction control: share of the grip limit the engine may use. */
    traction: 0.92,

    drift: {
      /** Minimum speed to start and to keep a drift, m/s. */
      enterSpeed: 7,
      holdSpeed: 4.5,
      /** Steering needed together with the handbrake to start one. */
      enterSteer: 0.2,
      /**
       * Power slides: this much steering at full throttle starts one without the handbrake,
       * below powerSpeed (m/s). Only for cars whose back wheels do all the work: 9 is never.
       */
      powerSteer: 9,
      powerSpeed: 0,
      /** And only where the wheels do not sink in: sand and mud swallow the power instead. */
      powerSoft: 0.1,
      /** Target drift angles (rad): countersteering, neutral, steering into it. */
      angleCounter: 0.0,
      angleNeutral: 0.08,
      angleFull: 0.68,
      /** Heading controller: angle error to yaw rate (1/s), then yaw error to torque (1/s). */
      angleGain: 3.4,
      yawGain: 7,
      maxAccel: 9,
      /** Rear tyre while drifting / while the handbrake is pulled. */
      rearGrip: 0.8,
      rearStiffness: 0.5,
      handbrakeGrip: 0.42,
      handbrakeStiffness: 0.35,
      /** Drive multiplier while sliding, so throttle sustains speed. */
      throttleBoost: 1.25,
      /** Push along the direction of travel at full throttle, as a share of surface grip. */
      sustain: 0.3,
      /** Below this angle (rad) without handbrake the drift ends and grip returns. */
      exitAngle: 0.13,
      /** Seconds to blend rear grip in and out. */
      blend: 0.22,
    },

    /** Upright help in the air, 1/s^2, and air spin damping, 1/s. */
    airUpright: 5,
    airDamping: 1.6,
  },
} as const

/** The shape of a car config: the crossover's, with the exact numbers forgotten. */
type Loose<T> = T extends number ? number : T extends string ? string : { readonly [K in keyof T]: Loose<T[K]> }
export type CarConfig = Loose<typeof crossover> & {
  /** Two wheels: how far it leans into a corner at most, rad. */
  readonly leans?: number
  /** And the rider who keeps it up while a wheel touches the ground, 1/s^2. */
  readonly balance?: number
  /** What the rider does with it: see src/sim/rider.ts, and bike.ts for what each number feels like. */
  readonly rider?: {
    /** Steered from outside, as on the highway: the lean is only for show. */
    readonly levelled?: boolean
    readonly weight: number
    /** Slides the back tyre out under power on loose ground, and holds the bike in a bank. */
    readonly slide: number
    readonly bank: number
    readonly rut: number
    readonly lean: { readonly from: number; readonly full: number; readonly quick: number; readonly calm: number; readonly nerve: number; readonly wide: number; readonly counter: number }
    readonly wheelie: { readonly from: number; readonly until: number; readonly straight: number; readonly start: number; readonly pull: number; readonly gas: number; readonly top: number; readonly over: number; readonly calm: number; readonly catch: number }
    readonly stoppie: { readonly grip: number; readonly delay: number; readonly lift: number; readonly top: number; readonly calm: number }
    readonly air: { readonly gas: number; readonly brake: number; readonly pitch: number; readonly calm: number; readonly whip: number; readonly flat: number; readonly late: number; readonly yaw: number; readonly yawCalm: number; readonly most: number }
    readonly landing: { readonly after: number; readonly best: number; readonly pitch: number; readonly yaw: number; readonly cost: number; readonly settle: number }
  }
  /** The back axle, where it is not sprung like the front. Same length at rest, or it stands crooked. */
  readonly rearSuspension?: Springs
}
export type Springs = Pick<CarConfig['suspension'], 'restLength' | 'travel' | 'stiffness' | 'compression' | 'rebound' | 'firm' | 'bumpStop'>

/** Length of the front suspension with the car standing on it, m. */
export const standing = ({ suspension: s }: CarConfig) => s.restLength - 9.81 / (4 * s.stiffness)
/** Height of the body origin above flat ground at rest, m. */
export const rideHeight = (cfg: CarConfig) => standing(cfg) + cfg.wheels.radius - cfg.wheels.mountY
