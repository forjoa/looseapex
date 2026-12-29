import { crossover, type CarConfig } from './car.ts'
import { coupe } from './coupe.ts'

/**
 * The rotary: low, round, and light, with an engine that has no pistons and no wish to stop
 * revving. Nothing much happens low down; it lives between six and nine thousand, turns quicker
 * than it looks, and wants a hand on the wheel when it lets go.
 */
export const rotary: CarConfig = {
  ...coupe,
  id: 'rotary',
  name: 'the rotary',

  camera: { back: -0.05, up: -0.05 },

  body: {
    mass: 1260,
    halfExtents: [0.85, 0.27, 2.0],
    centreOfMass: [0, -0.27, 0.04],
    inertia: [1600, 1700, 500],
  },

  wheels: { radius: 0.32, halfTrack: 0.77, frontZ: 1.2, rearZ: -1.18, mountY: 0.02 },

  suspension: { ...coupe.suspension, stiffness: 22, compression: 2.8, rebound: 4.2, antiRoll: 14, rollInfluence: 0.38 },

  tyres: { gripFront: 1.09, gripRear: 1.18, peak: 1, tail: 0.79, spin: 0.46, drag: 0.4, offroad: { grip: 0.92, rolling: 1.2 } },

  drivetrain: {
    ...crossover.drivetrain,
    maxForce: 9700,
    power: 198_000,
    reverseForce: 4600,
    frontShare: 0.22,
    brakeForce: 15200,
    brakeFront: 0.62,
    engineBraking: 1.2,
    drag: 1.6,
    gears: [13.5, 20.5, 28.5, 37, 46.5, 58],
    shift: [0.12, 0.14],
    idleRpm: 1100,
    maxRpm: 8800,
    /** An engine that wants revs: thin below, and still climbing where others stop. */
    breath: [[0, 0.78], [0.4, 0.86], [0.6, 0.98], [0.8, 1.08], [1, 1.08]],
  },

  steering: { ...coupe.steering, rateIn: 5.8 },

  help: { ...crossover.help, traction: 1.12, calm: 0.62 },
}
