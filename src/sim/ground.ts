import type RAPIER from '@dimforge/rapier3d-compat'
import type { SurfaceId } from '../config/surfaces.ts'

export type Rapier = typeof RAPIER

/** Collision groups: wheels only ever see the ground, the chassis sees everything. */
export const GROUP_GROUND = 0x0001
export const GROUP_PROP = 0x0002
export const GROUP_CAR = 0x0004
export const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0

export interface Pose {
  x: number
  y: number
  z: number
  /** Heading, radians about +Y. 0 looks along +Z. */
  yaw: number
}

/** What the vehicle needs to know about the world it drives on. */
export interface Ground {
  surfaceAt(x: number, z: number): SurfaceId
  heightAt(x: number, z: number): number
  addColliders(rapier: Rapier, world: RAPIER.World): void
  start: Pose
}

/** Flat tuning pad with one strip per surface along +Z. Used by the lab and the tests. */
export const flatGround: Ground = {
  surfaceAt: (x) => (x > 60 ? 'dirt' : x < -60 ? 'snow' : 'asphalt'),
  heightAt: () => 0,
  addColliders(rapier, world) {
    world.createCollider(
      rapier.ColliderDesc.cuboid(2000, 1, 2000)
        .setTranslation(0, -1, 0)
        .setCollisionGroups(groups(GROUP_GROUND, 0xffff)),
    )
  },
  start: { x: 0, y: 0, z: 0, yaw: 0 },
}
