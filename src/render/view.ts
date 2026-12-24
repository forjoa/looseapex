import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { moods, type MoodId } from '../config/moods.ts'
import { palette as P } from '../config/palette.ts'
import type { Race } from '../sim/race.ts'
import { CarView } from './car-view.ts'
import { ChaseCamera } from './chase-camera.ts'
import { Particles } from './particles.ts'
import { GhostView } from './ghost-view.ts'
import { PropsMesh } from './props-mesh.ts'
import { Roadside } from './roadside.ts'
import { SpeedLines } from './speed-lines.ts'
import { Sea } from './sea.ts'
import { buildSky } from './sky.ts'
import { SkidMarks } from './skid-marks.ts'
import { TerrainMesh } from './terrain-mesh.ts'
import { Falling } from './weather.ts'
import { WheelEffects } from './wheel-effects.ts'
import { ZoneMarker } from './zone-marker.ts'

/** Soft contact shadow: solid under the car, vertex alpha fading to nothing at the rim. */
function blobGeometry() {
  const g = new THREE.RingGeometry(0, 1, 24, 3).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  const color = new Float32Array(p.count * 4).fill(1)
  for (let i = 0; i < p.count; i++) color[i * 4 + 3] = 1 - THREE.MathUtils.smoothstep(Math.hypot(p.getX(i), p.getZ(i)), 0.4, 1)
  g.setAttribute('color', new THREE.BufferAttribute(color, 4))
  return g.scale(1.45, 1, 2.8)
}

/** Everything on screen that is not UI. Reads the race, never writes to it. */
export class View {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly chase = new ChaseCamera()
  readonly car: CarView
  readonly particles = new Particles()
  readonly effects = new WheelEffects(this.particles)
  readonly sun = new THREE.DirectionalLight(P.sun, 3.4)
  readonly props: PropsMesh
  readonly ghost: GhostView
  /** The run from a challenge link, in its own colour. */
  rival: GhostView | null = null
  private zones: ZoneMarker | null = null
  readonly marks = new SkidMarks()
  showGhost = true
  private blob: THREE.Mesh
  private roadside: Roadside
  private lines = new SpeedLines()
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private terrain: TerrainMesh
  private sky: THREE.Group
  private sea: Sea | null = null
  private falling: Falling | null = null
  /** Towards the sun. */
  private sunDir: THREE.Vector3
  private race: Race
  /** Fog end, metres. The main lever on how much world gets drawn. */
  drawDistance = 480

  constructor(canvas: HTMLCanvasElement, race: Race, cfg: CarConfig, stage: { name: string; title?: string; mood: MoodId }, antialias = true) {
    this.race = race
    this.sunDir = new THREE.Vector3(...moods[stage.mood].sunDir).normalize()
    this.sky = buildSky(this.sunDir, !!race.terrain.sea, !race.terrain.woods && race.terrain.weather === 'dry')
    this.sun.intensity = moods[stage.mood].sunPower
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance', stencil: false })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    const { scene } = this
    scene.fog = new THREE.Fog(P.fog, 60, this.drawDistance)
    scene.add(new THREE.HemisphereLight(P.hemiSky, P.hemiGround, 2.1), this.sun, this.sun.target, this.sky)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    const s = this.sun.shadow.camera
    s.left = s.bottom = -26
    s.right = s.top = 26
    s.near = 1
    s.far = 160
    this.sun.shadow.normalBias = 0.05

    this.terrain = new TerrainMesh(race.terrain)
    this.props = new PropsMesh(race.props, stage.title ?? stage.name, race.terrain.wild ? 'desert' : race.terrain.sea ? 'coast' : race.terrain.woods ? 'forest' : 'mountain')
    this.roadside = new Roadside(race.terrain)
    this.car = new CarView(cfg)
    this.chase.calm = this.calm
    scene.add(this.roadside.group, this.lines.mesh)
    this.ghost = new GhostView(cfg)
    if (race.drift) scene.add((this.zones = new ZoneMarker(race.terrain, race.drift)).group)
    this.blob = new THREE.Mesh(
      blobGeometry(),
      new THREE.MeshBasicMaterial({ color: '#1b1826', vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    )
    this.blob.renderOrder = 2
    scene.add(this.blob, this.marks.mesh, this.ghost.model.root)
    scene.add(this.terrain.group, this.props.group, this.car.model.root, this.particles.points)
    // Near things first: what they cover is then skipped, not painted over.
    for (const [o, order] of [[this.car.model.root, -4], [this.props.group, -3], [this.roadside.group, -2]] as const)
      o.traverse((m) => { if (m instanceof THREE.Mesh && !(m.material as THREE.Material).transparent) m.renderOrder = order })
    const { sea } = race.terrain
    const { weather } = race.terrain
    if (weather !== 'dry') scene.add((this.falling = new Falling(weather, this.calm)).mesh)
    if (sea) scene.add((this.sea = new Sea(race.terrain, this.sunDir)).group)
    // Placed once and never moved: no need to walk through all of it every frame.
    for (const g of [this.terrain.group, this.props.group, this.roadside.group]) {
      g.updateMatrixWorld(true)
      g.updateMatrixWorld = () => {}
    }
    this.chase.heightAt = (x, z) => Math.max(race.terrain.heightAt(x, z), sea?.level ?? -Infinity)
  }

  /** The challenger may have driven another car. */
  addRival(cfg: CarConfig) {
    this.rival = new GhostView(cfg, '#ffc24a')
    this.scene.add(this.rival.model.root)
  }

  snap() {
    this.car.snap(this.race.vehicle)
    this.marks.break()
    this.car.update(1, false)
    const { x, z } = new THREE.Vector3(0, 0, 1).applyQuaternion(this.car.model.root.quaternion)
    this.chase.snap(this.car.model.root.position, Math.atan2(x, z))
  }

  /** 0 turns the shadow map off; a blob under the car takes over. */
  setShadows(size: number) {
    const on = size > 0
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on
      this.sun.castShadow = on
    }
    this.blob.visible = !on
    if (on && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
  }

  resize(width: number, height: number, pixelRatio: number) {
    this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)
    this.chase.camera.aspect = width / height
    this.chase.camera.updateProjectionMatrix()
  }

  render(dt: number, alpha: number, roughness: number) {
    const { race, chase, sun } = this
    this.car.update(alpha, race.vehicle.braking)
    const { position, quaternion } = this.car.model.root
    chase.update(dt, position, quaternion, race.vehicle, roughness)
    const cam = chase.camera

    const racing = race.phase === 'racing' || race.phase === 'countdown'
    this.ghost.update(this.showGhost && racing ? race.best : null, race.clock, alpha, position)
    this.rival?.update(racing ? race.rival : null, race.clock, alpha, position)
    this.zones?.update(dt, position)

    if (this.blob.visible) {
      const ground = race.terrain.heightAt(position.x, position.z)
      this.blob.position.set(position.x, ground + 0.06, position.z)
      this.blob.quaternion.copy(quaternion)
      ;(this.blob.material as THREE.MeshBasicMaterial).opacity = 0.6 * THREE.MathUtils.clamp(1.6 - (position.y - ground), 0.15, 1)
    }

    // Keep the one small shadow map centred just ahead of the car, snapped to its texels.
    const texel = 52 / this.sun.shadow.mapSize.x
    const [x, y, z] = [position.x, position.y, position.z].map((v) => Math.round(v / texel) * texel)
    sun.target.position.set(x, y, z)
    sun.position.set(x, y, z).addScaledVector(this.sunDir, 70)

    this.sky.position.copy(cam.position)
    this.sea?.update(dt, cam.position)
    this.falling?.update(dt, cam.position, race.vehicle.velocity)
    const fog = this.scene.fog as THREE.Fog
    // Mist hides, but never so much that a slow machine sees less than a driver needs.
    const { woods, weather } = race.terrain
    const clear = Math.min(woods?.mist ?? 1, weather === 'rain' ? 0.6 : weather === 'snow' ? 0.5 : 1)
    const reach = clear < 1 ? Math.max(130, this.drawDistance * clear) : this.drawDistance
    fog.far = reach
    fog.near = reach * (clear < 1 ? 0 : 0.12)
    this.terrain.cull(cam.position.x, cam.position.z, reach)
    this.props.cull(cam.position.x, cam.position.z, reach / 480)

    this.roadside.cull(cam.position.x, cam.position.z, reach / 480)
    if (!this.calm) this.lines.update(cam, race.vehicle.velocity)
    else this.lines.mesh.visible = false

    this.particles.update(dt, this.renderer.domElement.height, Math.tan((cam.fov * Math.PI) / 360))
    this.renderer.render(this.scene, cam)
  }
}
