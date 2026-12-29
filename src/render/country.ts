import * as THREE from 'three'
import type { LandConfig } from '../config/stage.ts'
import type { CarConfig } from '../config/car.ts'
import type { Race } from '../sim/race.ts'
import { GhostView } from './ghost-view.ts'
import { Giant } from './giant.ts'
import { PropsMesh } from './props-mesh.ts'
import { Roadside } from './roadside.ts'
import { Sea } from './sea.ts'
import { buildSky, type Landmark } from './sky.ts'
import { ThingsMesh } from './things-mesh.ts'
import { TerrainMesh } from './terrain-mesh.ts'
import { Falling } from './weather.ts'
import { ZoneMarker } from './zone-marker.ts'

/** Mountains that people know by their shape: where they stand, how wide and high, and how far down the snow comes. */
const landmarks: Record<LandConfig['kind'], Landmark[]> = {
  japan: [{ towards: 0.35, width: 1250, height: 400, snow: 0.36, top: 0.075 }],
  port: [{ towards: -0.5, width: 1000, height: 320, snow: 0.38, top: 0.075 }],
  // The Pico de Orizaba, and the Cofre de Perote with the square rock it is named after.
  xalapa: [{ towards: 0.55, width: 1050, height: 380, snow: 0.32, top: 0.05 }, { towards: -0.75, width: 900, height: 250, snow: 0, top: 0.1, chest: true }],
}
/** Still water, with the sky in it. */
function pond({ x, z, radius, level }: { x: number; z: number; radius: number; level: number }) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius + 9, 36).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#5f8f92', emissive: '#7fa9ab', emissiveIntensity: 0.35, transparent: true, opacity: 0.9 }))
  mesh.position.set(x, level, z)
  return mesh
}

/** Everything that stands around a stage with an end: land, sky, trees, gates, sea, rain and ghosts. */
export class Country {
  readonly group = new THREE.Group()
  readonly props: PropsMesh
  readonly ghost: GhostView
  /** The run from a challenge link, in its own colour. */
  rival: GhostView | null = null
  private zones: ZoneMarker | null = null
  private roadside: Roadside | null
  private things: ThingsMesh | null = null
  private terrain: TerrainMesh
  private sky: THREE.Group
  private sea: Sea | null = null
  private falling: Falling | null = null
  private race: Race
  private giant: Giant | null = null
  private sunDir: THREE.Vector3
  private night: boolean

  constructor(race: Race, cfg: CarConfig, title: string, sunDir: THREE.Vector3, calm: boolean, night = false) {
    this.race = race
    this.sunDir = sunDir
    this.night = night
    const { sea, woods, weather, wild, land } = race.terrain
    const port = land?.kind === 'port'
    this.sky = buildSky(sunDir, !!sea, !woods && weather === 'dry' && !(race.cruise && sea), night, land ? landmarks[land.kind] : undefined)
    this.terrain = new TerrainMesh(race.terrain)
    this.props = new PropsMesh(race.props, title, land && !port ? (land.kind === 'japan' ? 'japan' : 'cloud') : wild ? 'desert' : sea ? 'coast' : woods || (race.terrain.circuit?.trees ?? 0) >= 2 ? 'forest' : 'mountain')
    if (race.props.things.length) this.group.add((this.things = new ThingsMesh(race.props.things, night, land?.kind !== 'xalapa')).group)
    this.roadside = port ? null : new Roadside(race.terrain)
    this.ghost = new GhostView(cfg)
    this.group.add(this.sky, this.terrain.group, this.props.group, this.ghost.model.root)
    if (this.roadside) this.group.add(this.roadside.group)
    if (race.terrain.lake) this.group.add(pond(race.terrain.lake))
    if (race.drift) this.group.add((this.zones = new ZoneMarker(race.terrain, race.drift)).group)
    // Near things first: what they cover is then skipped, not painted over.
    for (const [o, order] of [[this.props.group, -3], [this.things?.group, -3], [this.roadside?.group, -2]] as const)
      o?.traverse((m) => { if (m instanceof THREE.Mesh && !(m.material as THREE.Material).transparent) m.renderOrder = order })
    if (weather !== 'dry') this.group.add((this.falling = new Falling(weather, calm)).mesh)
    else if (land?.drizzle) this.group.add((this.falling = new Falling('rain', calm, land.drizzle)).mesh)
    else if (race.cruise) this.group.add((this.falling = new Falling('rain', calm, 0.6)).mesh)
    if (sea) this.group.add((this.sea = new Sea(race.terrain, sunDir, night)).group)
    // Placed once and never moved: no need to walk through all of it every frame.
    for (const g of [this.terrain.group, this.props.group, this.roadside?.group, this.things?.group]) {
      if (!g) continue
      g.updateMatrixWorld(true)
      g.updateMatrixWorld = () => {}
    }
  }

  /** On a cruise it rains when the driver likes it to. Only to look at: the road stays as it is. */
  raining = false

  heightAt(x: number, z: number) {
    return this.race.terrain.heightAt(x, z)
  }
  /** Ground or water, whichever a camera would touch first. */
  surfaceAt(x: number, z: number) {
    return Math.max(this.heightAt(x, z), this.race.terrain.sea?.level ?? -Infinity)
  }

  /** Somebody held a slide long enough: see giant.ts. Says whether there was anyone to wake. */
  wake(towards: number, onBeat: (beat: number) => void) {
    if (!this.giant) this.sky.add((this.giant = new Giant(this.sunDir, this.night)).group)
    if (this.giant.awake) return false
    this.giant.onBeat = onBeat
    this.giant.wake(towards)
    return true
  }
  /** Metres one can look in a direction before the land rises in the way. */
  private room = (towards: number) => {
    const { x, y, z } = this.sky.position
    let d = 70
    while (d < 700 && this.heightAt(x + Math.sin(towards) * d, z + Math.cos(towards) * d) - y < d * 0.07) d += 30
    return d < 700 ? d : Infinity
  }
  sleep() {
    this.giant?.sleep()
  }

  /** The challenger may have driven another car. */
  addRival(cfg: CarConfig) {
    this.rival = new GhostView(cfg, '#ffc24a')
    this.group.add(this.rival.model.root)
  }

  /** Returns how far there is anything to see, metres. */
  update(dt: number, alpha: number, player: THREE.Vector3, cam: THREE.Vector3, drawDistance: number, showGhost: boolean, fog: THREE.Fog, look: number) {
    const { race } = this
    const racing = race.phase === 'racing' || race.phase === 'countdown'
    this.ghost.update(showGhost && racing ? race.best : null, race.clock, alpha, player)
    this.rival?.update(racing ? race.rival : null, race.clock, alpha, player)
    this.zones?.update(dt, player)
    this.sky.position.copy(cam)
    this.sea?.update(dt, cam)
    this.giant?.update(dt, look, this.room)
    if (this.falling && race.cruise) this.falling.mesh.visible = this.raining
    if (this.falling?.mesh.visible) this.falling.update(dt, cam, race.vehicle.velocity)
    // Mist hides, but never so much that a slow machine sees less than a driver needs.
    const { woods, weather, land } = race.terrain
    const clear = Math.min(woods?.mist ?? land?.mist ?? 1, weather === 'rain' ? 0.6 : this.raining ? 0.7 : weather === 'snow' ? 0.5 : 1)
    const reach = clear < 1 ? Math.max(130, drawDistance * clear) : drawDistance
    fog.far = reach
    fog.near = reach * (clear < 1 ? 0 : 0.12)
    this.terrain.cull(cam.x, cam.z, reach)
    this.props.cull(cam.x, cam.z, reach / 480)
    this.roadside?.cull(cam.x, cam.z, reach / 480)
    this.things?.cull(cam.x, cam.z, reach / 480)
  }
}
