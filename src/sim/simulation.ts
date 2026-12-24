import type RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../config/car.ts'
import type { Controls } from '../input/controls.ts'
import type { Ground, Pose, Rapier } from './ground.ts'
import { Vehicle } from './vehicle.ts'

export const STEP = 1 / 60

/** Physics world. Knows nothing about rendering, so it also runs headless in node. */
export class Simulation {
  readonly world: RAPIER.World
  vehicle: Vehicle
  private rapier: Rapier
  private ground: Ground
  private car: CarConfig

  constructor(rapier: Rapier, ground: Ground, car: CarConfig) {
    this.rapier = rapier
    this.ground = ground
    this.car = car
    this.world = new rapier.World({ x: 0, y: -9.81, z: 0 })
    this.world.timestep = STEP
    ground.addColliders(rapier, this.world)
    this.vehicle = new Vehicle(rapier, this.world, ground, car, ground.start)
    // Scene queries only see colliders after a step; do it before the first wheel ray.
    this.world.step()
  }

  /** Put a brand new car at a pose. Cheaper to reason about than resetting a used one. */
  place(pose: Pose) {
    this.vehicle.dispose()
    this.vehicle = new Vehicle(this.rapier, this.world, this.ground, this.car, pose)
    // A fresh body has no world-space inertia until the world steps once; driving it
    // before that yields NaN tyre impulses.
    this.world.step()
  }

  step(controls: Controls) {
    this.vehicle.step(controls, STEP)
    this.world.step()
  }
}
