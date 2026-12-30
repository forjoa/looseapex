import { crossover, type CarConfig } from './car.ts'

/**
 * The bike: a supermoto on long legs with its rider, 260 kg between them. The physics stand on
 * four rays, two very close pairs, so it cannot fall over sideways on its own. Everything that
 * makes it a bike is in `rider`: it turns because it leans, the wheels come up one at a time, and
 * in the air it goes where the rider swings it. It pulls hard, stops late and has the least
 * rubber of all.
 */
export const bike: CarConfig = {
  id: 'bike',
  name: 'the bike',
  // 57 degrees, where the tyres give up on asphalt. Lean is cornering now: any less here and it runs wide.
  leans: 1,
  balance: 70,

  camera: { back: -0.7, up: 0 },

  body: {
    mass: 260,
    halfExtents: [0.34, 0.36, 1.02],
    centreOfMass: [0, -0.34, 0],
    inertia: [95, 105, 34],
  },

  wheels: { radius: 0.34, halfTrack: 0.27, frontZ: 0.76, rearZ: -0.74, mountY: 0.02 },

  // The most travel for its size of anything here. Fork: dives on the brakes, 48 cm.
  suspension: {
    restLength: 0.561,
    travel: 0.48,
    stiffness: 15,
    compression: 1.9,
    rebound: 2.9,
    firm: 1.7,
    bumpStop: 5,
    antiRoll: 0,
    maxForce: 14000,
    rollInfluence: 0.1,
  },
  // Swingarm: softer still, and quicker back down, so the wheel follows the ground on its own.
  rearSuspension: { restLength: 0.58, travel: 0.5, stiffness: 13.5, compression: 1.6, rebound: 2.5, firm: 1.9, bumpStop: 5 },

  rider: {
    /** Moving about on the pegs, rad/s^2 of pitch at full stretch. */
    weight: 1.6,
    /** Rear grip given up under full power, leaned over on loose ground. It hooks up when the gas closes. */
    slide: 0.16,
    /** Extra grip per unit of slope towards the inside: berms carry it round. */
    bank: 1.2,
    /** And per share of full lean where the tyres dig a rut: dirt, sand, mud, snow. */
    rut: 0.12,
    lean: {
      /** m/s: bars alone below, lean alone above. */
      from: 3.5,
      full: 9,
      /** How fast it falls into a corner (rad/s) and how little it overshoots. At 21 it snapped over, at 10 the lag had keys weaving down the road. */
      quick: 16,
      /** The same at 50 m/s and up, coming in from 30: wheels spinning that fast do not like to be tipped over. */
      heavy: 11,
      calm: 0.9,
      /** Share of the grip it dares to lean on. */
      nerve: 1.03,
      /** More bar when it runs wide of its lean, rad per rad/s: soft ground needs it, asphalt hardly. */
      wide: 0.3,
      /** Share of that on asphalt and rock. */
      firm: 0.9,
      /** Bars pushed the other way to start a lean, rad per rad/s. Seen, not felt. */
      counter: 0.05,
    },
    wheelie: {
      from: 2,
      until: 27,
      /** Leaned further than this, neither wheel comes up. */
      straight: 0.3,
      /** Tug on the bars, rad/s^2, for this many seconds at most. */
      start: 11,
      pull: 0.2,
      /** Full gas holds the front up; it runs out at `top`, just past the point of balance. */
      gas: 10,
      top: 1.15,
      /** Too far (rad): the rider lets go of the gas and it drops. */
      over: 0.8,
      calm: 2.6,
      catch: 14,
    },
    stoppie: {
      /** Needs a surface that grips: never on dirt or snow. */
      grip: 0.95,
      delay: 0.3,
      lift: 44,
      top: 0.55,
      calm: 3,
    },
    air: {
      /** Nose up on the gas, down on either brake, rad. */
      gas: 0.14,
      brake: 0.42,
      pitch: 26,
      calm: 8,
      /** Widest whip, how flat it lies in one, and how much is left at the ground when still held. */
      whip: 0.75,
      flat: 0.95,
      late: 0.2,
      yaw: 42,
      yawCalm: 11,
      most: 11,
    },
    landing: {
      /** Seconds in the air before it counts. */
      after: 0.3,
      /** Best with the back wheel a touch lower, and how far off is still clean, rad. */
      best: 0.06,
      pitch: 0.24,
      yaw: 0.2,
      /** Speed lost in the worst one, and seconds of wobble. */
      cost: 0.3,
      settle: 0.9,
    },
  },

  tyres: { gripFront: 1.2, gripRear: 1.3, peak: 0.45, tail: 1, spin: 0, drag: 0.45, offroad: { grip: 1.09, rolling: 0.7 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 2100,
    power: 32_500,
    reverseForce: 700,
    reverseTopSpeed: 3,
    frontShare: 0,
    brakeForce: 2700,
    brakeFront: 0.6,
    engineBraking: 1.3,
    drag: 0.42,
    gears: [15, 22, 29, 36, 43, 52],
    shift: [0.05, 0.09],
    idleRpm: 1500,
    maxRpm: 8600,
  },

  steering: {
    lock: [[0, 0.6], [8, 0.48], [15, 0.3], [22, 0.2], [30, 0.135], [45, 0.085], [65, 0.05]],
    counter: 0.2,
    // Quicker hands than any car: the lean that follows is what takes time.
    rateIn: 7,
    rateOut: 12,
    rateSpeedLoss: 0.4,
    keyCurve: 1.7,
  },

  help: { ...crossover.help, corner: 0, steady: 0.6, traction: 1, calm: 6, deep: 0.1, deepCalm: 40, airUpright: 7, airDamping: 2 },
}
