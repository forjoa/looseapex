import { type CarConfig } from './car.ts'
import { hatch } from './hatch.ts'

/**
 * The pocket rocket: three doors, three cylinders and a big turbo, on a track far too wide for its
 * length. It turns the moment it is asked to, digs itself out of a bend with all four wheels, and
 * is over before a bigger car has made up its mind.
 */
export const pocket: CarConfig = {
  ...hatch,
  id: 'pocket',
  name: 'the pocket rocket',

  camera: { back: -0.05, up: 0 },

  body: {
    mass: 1240,
    halfExtents: [0.86, 0.29, 1.9],
    centreOfMass: [0, -0.2, 0.08],
    inertia: [1480, 1600, 500],
  },

  wheels: { radius: 0.325, halfTrack: 0.8, frontZ: 1.25, rearZ: -1.23, mountY: 0.02 },

  suspension: { ...hatch.suspension, stiffness: 23, compression: 2.8, rebound: 3.8, antiRoll: 13, rollInfluence: 0.44 },

  tyres: { gripFront: 1.13, gripRear: 1.17, peak: 1, tail: 0.81, spin: 0.44, drag: 0.34, offroad: { grip: 1, rolling: 1 } },

  drivetrain: {
    ...hatch.drivetrain,
    maxForce: 9900,
    power: 196_000,
    reverseForce: 4400,
    frontShare: 0.45,
    brakeForce: 15200,
    drag: 1.62,
    gears: [12.5, 19, 26.5, 35, 44, 55],
    shift: [0.14, 0.16],
    maxRpm: 7000,
    /** One large turbo on a small engine: not much, and then all of it. */
    breath: [[0, 0.9], [0.3, 0.98], [0.5, 1.07], [0.8, 1.05], [1, 0.95]],
  },

  steering: { ...hatch.steering, rateIn: 6 },
}
