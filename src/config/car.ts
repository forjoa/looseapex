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
    gripFront: 1.06,
    gripRear: 1.16,
    /** Slip angles of the surfaces, times this. Small = sharp. */
    peak: 1,
    /** Share of its grip the back keeps once it slides. Low = the tail stays out until somebody catches it. */
    tail: 0.78,
    /** And how much of that full power takes away: wheels that spin steer the car with the gas. */
    spin: 0.40,
    /** Share of the grip a wheel keeps while the handbrake drags it. */
    drag: 0.4,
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
    frontShare: 0.35,
    brakeForce: 15500,
    brakeFront: 0.62,
    /** Deceleration when lifting off, m/s^2. */
    engineBraking: 1.1,
    /** Aerodynamic drag, N per (m/s)^2. Sets top speed around 165 km/h. */
    drag: 1.75,
    /** Speed at full revs in every gear, m/s. */
    gears: [13, 20, 27.5, 35, 42, 52],
    /** Seconds without drive when shifting by hand, up and down. The automatic does not use them. */
    shift: [0.16, 0.2],
    idleRpm: 750,
    maxRpm: 6500,
  },

  steering: {
    /**
     * Speed (m/s) to maximum wheel angle (rad). The wheels point where the hand says and nowhere
     * else, so there has to be enough here to catch a slide by hand at any speed.
     */
    lock: [
      [0, 0.6],
      [8, 0.56],
      [15, 0.4],
      [22, 0.27],
      [30, 0.18],
      [45, 0.095],
      [65, 0.05],
    ],
    /** Wheel angle to spare beyond the angle of a slide, rad, when steering into it. */
    counter: 0.2,
    /** How fast the steering follows a digital key, full-lock units per second. */
    rateIn: 6,
    rateOut: 10,
    /** Steering gets this much slower at 45 m/s. */
    rateSpeedLoss: 0.45,
    /** Key response curve: above 1, a tap is a nudge and a hold is still full lock. */
    keyCurve: 1.5,
  },

  /** What the driver gets for free. None of it turns the car: see docs/no-steering-assist.md. */
  help: {
    /** Extra braking on top of the tyres, as a share of surface grip. */
    brake: 0.35,
    /** Share of the grip the brake pedal may use up: the rest is left to steer with. */
    pedal: 0.8,
    /** Traction control: share of the grip the engine may ask for. */
    traction: 0.92,
    /**
     * Side grip on top while a tyre rolls instead of sliding: what makes a car turn without a drift.
     * The back loses it between these two slip angles, rad, so throwing the tail out is as easy as ever.
     */
    corner: 0.36,
    cornerFrom: 0.16,
    cornerTo: 0.34,
    /** Share of it that goes with the slide, and share of it there is on ground that gives way. */
    cornerLost: 0.4,
    cornerLoose: 0.3,
    /** Share of the speed a slide costs that it keeps with the gas down. 0 = a slide is a brake, 1 = it is free. */
    carry: 0.6,
    /**
     * From this speed on, m/s, on tarmac and on loose ground, and how much more until it is complete.
     * On tarmac that is a circle on the spot that lives as long as the gas is down. On dirt and snow a
     * slow slide has to scrub: that is what gets it round a hairpin.
     */
    carryFrom: 3,
    carryLoose: 10,
    carryOver: 4,
    /** And it fades out again between these two speeds, m/s: fast slides hold their speed, they do not make any. */
    carryFade: 14,
    carryNone: 24,
    /** Slip angle, rad, where it starts. Less than this is a corner taken too fast, and that has to cost. */
    carryAngle: 0.24,
    /** The same with the handbrake pulled: throwing the car in costs less than stopping it. */
    carryLever: 1,
    /** Extra drag of front tyres that are turned too far, as a share of their grip. In a slide they point where they must, and this share of it is let off. */
    plough: 0.9,
    ploughFree: 0.5,
    /** Where it starts and how much further it is complete, in peaks. */
    ploughFrom: 1.3,
    ploughOver: 1,
    /** How fast a spin dies out by itself on the ground, 1/s. It slows a rotation, whichever way, and never starts one. */
    calm: 0.5,
    /** More of that from 45 km/h up, 1/s at 115: fast cars are heavy to turn, not nervous. */
    steady: 0.35,
    /** And how much harder a fast spin is resisted, 1/s per (rad/s)^2: a drift turns at 1, a spin at 3. */
    whirl: 0.35,
    /** Past this slip angle (rad) the car resists turning further out, 1/s per rad: time to catch it. */
    deep: 0.6,
    deepCalm: 16,
    /** Upright in the air, 1/s^2, and air spin damping, 1/s. */
    airUpright: 5,
    airDamping: 1.6,
  },
} as const

/** The shape of a car config: the crossover's, with the exact numbers forgotten. */
type Loose<T> = T extends number ? number : T extends string ? string : { readonly [K in keyof T]: Loose<T[K]> }
export type CarConfig = Loose<typeof crossover> & {
  /** How the engine breathes: share of its pull over the share of its revs. Without one, the same everywhere. */
  readonly drivetrain: { readonly breath?: readonly (readonly [number, number])[] }
  /** What was done to it in the workshop: five digits, and maybe an engine. Without it, it is the standard car: see tuned() in cars.ts. */
  readonly tune?: string
  /** More than everybody has for nothing. It has boards of its own. */
  readonly open?: boolean
  /** Two wheels: how far it leans into a corner at most, rad. */
  readonly leans?: number
  /** And the rider who keeps it up while a wheel touches the ground, 1/s^2. */
  readonly balance?: number
  /** What the rider does with it: see src/sim/rider.ts, and bike.ts for what each number feels like. */
  readonly rider?: {
    readonly weight: number
    /** Slides the back tyre out under power on loose ground, and holds the bike in a bank. */
    readonly slide: number
    readonly bank: number
    readonly rut: number
    readonly lean: { readonly from: number; readonly full: number; readonly quick: number; readonly heavy: number; readonly calm: number; readonly nerve: number; readonly wide: number; readonly firm: number; readonly counter: number }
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
