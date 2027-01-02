import * as THREE from 'three'
import { rideHeight, standing, type CarConfig } from '../config/car.ts'
import { lightOf, type MoodId } from '../config/moods.ts'
import { palette as P } from '../config/palette.ts'
import type { LookChoice } from '../settings.ts'
import type { Run } from '../sim/run.ts'
import { STEP } from '../sim/simulation.ts'
import { lift } from './highway-land.ts'
import { Glint } from './glint.ts'
import { HighwayWorld } from './highway-world.ts'
import { bakeSky, layGrade, lit, warmthOf } from './look.ts'
import { buildCar, unseen } from './car-model.ts'
import { CarView } from './car-view.ts'
import { ChaseCamera } from './chase-camera.ts'
import { Country } from './country.ts'
import { Particles } from './particles.ts'
import { seated } from './rider-model.ts'
import { onKerb } from './shake.ts'
import type { GarageRoom } from './garage-room.ts'
import { SpeedLines } from './speed-lines.ts'
import { sameRims, type Rims } from '../rims.ts'
import { SkidMarks } from './skid-marks.ts'
import { WheelEffects } from './wheel-effects.ts'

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
  readonly marks = new SkidMarks()
  /** One of the two is there: a stage with an end, or the road without one. */
  readonly country: Country | null = null
  readonly highway: HighwayWorld | null = null
  showGhost = true
  private ambient = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, 2.1)
  private blob: THREE.Mesh
  private lines = new SpeedLines()
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  /** Towards the sun. */
  private sunDir: THREE.Vector3
  private race: Run
  private look = new THREE.Vector3()
  private first = false
  private outside = false
  private stand = false
  /** Another car on show in place of the loaded one, and how much higher it stands. */
  private guest: { root: THREE.Group; up: number } | null = null
  /** Somebody else's camera, for a clip. null: the one that follows the car. */
  other: THREE.PerspectiveCamera | null = null
  /** Streaks of air belong to a camera that travels. */
  streaks = true
  /** Fog end, metres. The main lever on how much world gets drawn. */
  drawDistance = 480

  private paint: string | null
  private rims: Rims
  /** Weak or low sun: people put their lamps on. */
  private dim: boolean

  constructor(canvas: HTMLCanvasElement, race: Run, cfg: CarConfig, stage: { name: string; title?: string; mood: MoodId; night?: boolean }, antialias = true, paint: string | null = null, look: LookChoice = 'cozy', rims: Rims = {}) {
    this.race = race
    this.paint = paint
    this.rims = rims
    const light = lightOf(stage.mood, stage.night)
    this.warm = warmthOf(stage.mood, stage.night)
    // Before the first shader is put together.
    layGrade(this.warm)
    this.sunDir = new THREE.Vector3(...light.sunDir).normalize()
    this.power = { sun: light.sunPower, sky: light.skyPower ?? 2.1 }
    this.dim = light.sunPower < 2 || light.sunDir[1] < 0.28
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance', stencil: false })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    // Colour grade per mood: warm sunset, cold snow, night teal, one aces curve under all.
    this.renderer.toneMappingExposure = stage.night ? 1.02 : stage.mood === 'snowfall' ? 1.14 : stage.mood === 'coast' || stage.mood === 'golden' || stage.mood === 'dusk' ? 1.1 : stage.mood === 'rain' || stage.mood === 'overcast' ? 1.0 : 1.06

    const { scene } = this
    scene.fog = new THREE.Fog(P.fog, 60, this.drawDistance)
    scene.add(this.ambient, this.sun, this.sun.target)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    const s = this.sun.shadow.camera
    s.left = s.bottom = -26
    s.right = s.top = 26
    s.near = 1
    s.far = 160
    this.sun.shadow.normalBias = 0.05
    this.sun.shadow.bias = -0.0002
    this.sun.shadow.radius = 4

    lit.sun.value = this.sunDir
    lit.wet.value = race.terrain?.weather === 'rain' ? 1 : race.terrain?.land?.drizzle ? 0.6 : 0
    this.setLook(look)
    this.car = new CarView(cfg, paint, rims)
    this.glint.wear(this.car.model.root)
    void this.car.model.ready.then(() => this.glint.wear(this.car.model.root))
    scene.add(this.glint.mesh)
    this.chase.calm = this.calm
    this.blob = new THREE.Mesh(
      blobGeometry(),
      new THREE.MeshBasicMaterial({ color: '#1b1826', vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    )
    this.blob.renderOrder = 2
    // Near things first: what they cover is then skipped, not painted over.
    this.car.model.root.traverse((m) => { if (m instanceof THREE.Mesh && !(m.material as THREE.Material).transparent) m.renderOrder = -4 })
    this.car.model.root.add(this.cones)
    scene.add(this.car.model.root, this.blob, this.marks.mesh, this.lines.mesh, this.particles.points)
    if (race.terrain) {
      const country = (this.country = new Country(race, cfg, stage.title ?? stage.name, this.sunDir, this.calm, stage.night))
      scene.add(country.group)
      this.chase.easy = this.chase.smooth = race.cruise
      // A cruise borrows the drawn line of a circuit and none of its kerbs.
      if (race.terrain.circuit && !race.cruise) this.chase.kerb = (x, z) => onKerb(race.terrain.road, race.roadIndex, x, z)
      if (stage.night) this.lightUp()
      this.chase.heightAt = (x, z) => country.surfaceAt(x, z)
    } else {
      const world = (this.highway = new HighwayWorld(race))
      scene.add(world.group, world.sky.dome)
      world.exhaust.position.set(cfg.leans ? -0.18 : 0.45, cfg.leans ? 0.14 : -0.24, -cfg.body.halfExtents[2] - 0.1)
      this.car.model.body.add(world.exhaust)
      this.chase.heightAt = () => lift(race.spot.s - 6)
      this.chase.smooth = true
    }
  }

  private glint = new Glint()
  /** Light before the look has its say. */
  private power: { sun: number; sky: number }
  private warm: number
  private cozy = true
  private baked: THREE.WebGLRenderTarget | null = null
  /** Way the sun stood when the reflections were painted. */
  private bakedYaw = 0
  /** At once, in the middle of a drive if need be. */
  setLook(look: LookChoice) {
    // The settings open over the garage too: out for a moment, so that it is the sky that changes.
    const room = this.room?.at ?? null
    this.indoors(null)
    this.cozy = look === 'cozy'
    this.renderer.toneMapping = this.cozy ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping
    lit.glint.value = this.cozy ? 1 : 0
    this.sun.color.set(P.sun)
    if (this.cozy) this.sun.color.lerp(new THREE.Color('#ffa64d'), 0.16 * this.warm)
    this.baked?.dispose()
    this.baked = bakeSky(this.renderer, this.sunDir, this.power.sun, this.warm, this.cozy)
    this.bakedYaw = Math.atan2(this.sunDir.x, this.sunDir.z)
    this.scene.environment = this.baked.texture
    this.scene.environmentIntensity = this.cozy ? 0.38 + 0.14 * this.warm : 0.38
    this.light()
    this.indoors(room)
  }
  /** More sun and less of the light that comes from everywhere: that is where the depth is. */
  private light(sun = this.power.sun, sky = this.power.sky) {
    this.sun.intensity = sun * (this.cozy ? 1.16 : 1)
    this.ambient.intensity = sky * (this.cozy ? 0.86 - 0.06 * this.warm : 1)
  }

  /** Real lamps sit so low that a flat road hardly answers them. These hang above the nose. */
  private lightUp() {
    const beam = (this.beam = new THREE.SpotLight('#ffe3b0', 1, 120, 0.5, 0.9, 1))
    beam.position.set(0, 5.2, 1.5)
    beam.target.position.set(0, -1, 25)
    this.car.model.root.add(beam, beam.target)
  }
  private beam: THREE.SpotLight | null = null
  /** Two additive cones from the lamps: cheap volumetrics for dusk, night and snow. */
  private cones = (() => {
    const group = new THREE.Group()
    const geo = new THREE.CylinderGeometry(0.12, 1.45, 13, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 6.5)
    const mat = new THREE.MeshBasicMaterial({ color: '#ffe3b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    for (const x of [-0.62, 0.62]) {
      const cone = new THREE.Mesh(geo, mat)
      cone.position.set(x, 0.55, 1.6)
      cone.rotation.x = 0.045
      cone.renderOrder = 7
      group.add(cone)
    }
    group.visible = false
    return group
  })()
  /** The switch, where there is a night to use it in. */
  lamps = true

  addRival(cfg: CarConfig) {
    this.country?.addRival(cfg)
  }
  get rival() {
    return this.country?.rival ?? null
  }

  /** From the driver's seat. */
  get inside() {
    return this.first
  }
  set inside(on: boolean) {
    this.first = on
    this.seat()
  }
  /** After a crash there is more to see from outside. */
  set wreck(on: boolean) {
    this.outside = on
    this.seat()
  }
  /** From beside the car on show: for its wheels. */
  set beside(on: boolean) {
    this.chase.beside = on
  }
  /** The garage round the car on show, and what was in sight before it. */
  private room: { at: GarageRoom; hidden: THREE.Object3D[]; sun: THREE.Vector3; mirror: THREE.Texture | null; turned: number; strength: number } | null = null
  indoors(at: GarageRoom | null) {
    const { scene } = this
    if (!!at === !!this.room) return
    if (at) {
      this.outdoors.sun.copy(this.sun.color)
      this.outdoors.sky.copy(this.ambient.color)
      this.outdoors.ground.copy(this.ambient.groundColor)
      const stays: THREE.Object3D[] = [this.car.model.root, this.blob, this.ambient, this.sun, this.sun.target]
      if (this.guest) stays.push(this.guest.root)
      const hidden = scene.children.filter((o) => o.visible && !stays.includes(o))
      for (const o of hidden) o.visible = false
      this.room = { at, hidden, sun: this.sunDir.clone(), mirror: scene.environment, turned: scene.environmentRotation.y, strength: scene.environmentIntensity }
      scene.environment = at.mirror
      scene.environmentIntensity = 0.55
      scene.add(at.group)
    } else {
      const { at: old, hidden, sun, mirror, turned, strength } = this.room!
      scene.remove(old.group)
      for (const o of hidden) o.visible = true
      this.sunDir.copy(sun)
      scene.environment = mirror
      scene.environmentRotation.y = turned
      scene.environmentIntensity = strength
      this.room = null
      this.sun.color.copy(this.outdoors.sun)
      this.ambient.color.copy(this.outdoors.sky)
      this.ambient.groundColor.copy(this.outdoors.ground)
      this.light()
    }
    this.chase.indoors = !!at
  }
  private outdoors = { sun: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color() }
  /** In the garage nothing else is worked out or drawn: no road, no traffic, no sky. */
  private stay(dt: number, alpha: number) {
    const { race, sun, ambient, chase } = this
    const { root } = this.car.model
    this.car.lit = false
    this.car.update(alpha, false)
    // A flat floor, whatever the road outside does.
    const yaw = Math.atan2(this.look.set(0, 0, 1).applyQuaternion(root.quaternion).x, this.look.z)
    root.quaternion.setFromAxisAngle(root.up, yaw)
    const floor = root.position.y - rideHeight(race.vehicle.cfg)
    if (this.guest) {
      this.guest.root.position.copy(root.position)
      this.guest.root.position.y += this.guest.up
      this.guest.root.quaternion.copy(root.quaternion)
    }
    const { group } = this.room!.at
    group.position.set(root.position.x, floor, root.position.z)
    group.quaternion.copy(root.quaternion)
    this.scene.environmentRotation.y = yaw
    this.cones.visible = false
    if (this.beam) this.beam.intensity = 0
    this.blob.position.set(root.position.x, floor + 0.01, root.position.z)
    this.blob.quaternion.copy(root.quaternion)
    this.sunDir.copy(this.room!.at.lamps).applyQuaternion(root.quaternion)
    sun.color.set('#ffe2b8')
    sun.intensity = 2.1
    ambient.color.set('#ffe9cf')
    ambient.groundColor.set('#8a6a5c')
    ambient.intensity = 1.05
    sun.target.position.copy(root.position)
    sun.position.copy(root.position).addScaledVector(this.sunDir, 30)
    chase.update(dt, root.position, root.quaternion, race.vehicle)
    this.renderer.render(this.scene, chase.camera)
  }
  /** The car on show for the home page, beside the menu. */
  set show(on: boolean) {
    this.stand = on
    this.seat()
    this.resize(innerWidth, innerHeight, this.renderer.getPixelRatio())
  }
  /** Another car, or this one in another colour. */
  preview(cfg: CarConfig, paint: string | null, rims: Rims = {}) {
    if (this.guest) this.scene.remove(this.guest.root)
    this.guest = null
    this.car.model.root.visible = cfg.id === this.race.vehicle.cfg.id && paint === this.paint && sameRims(rims, this.rims)
    if (this.car.model.root.visible) return
    const { root, wheels, bike } = buildCar(cfg, false, paint, rims)
    for (const wheel of wheels) wheel.position.y = cfg.wheels.mountY - standing(cfg)
    bike?.pose(seated, 0)
    this.guest = { root, up: rideHeight(cfg) - rideHeight(this.race.vehicle.cfg) }
    this.scene.add(root)
  }
  private seat() {
    const on = this.first && !this.outside && !this.stand
    this.car.inside = on
    this.chase.eye = on ? this.car.eye : null
    this.chase.orbit = this.stand
  }

  snap() {
    this.car.snap(this.race.vehicle)
    this.marks.break()
    this.car.update(1, false)
    const { root } = this.car.model
    if (!this.race.terrain) {
      this.highway?.reset()
      this.highway?.raise(root, this.race.spot.s)
    }
    const { x, z } = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion)
    this.chase.snap(root.position, Math.atan2(x, z))
  }

  /** 0 turns the shadow map off; a blob under the car takes over. */
  setShadows(size: number) {
    const on = size > 0
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on
      this.sun.castShadow = on
    }
    unseen.visible = on
    this.blob.visible = true // contact occlusion under the car, shadow map or not
    if (on && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
  }

  resize(width: number, height: number, pixelRatio: number) {
    this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)
    const { camera } = this.chase
    camera.aspect = width / height
    // On the home page the car stands where the menu is not.
    if (!this.stand) camera.clearViewOffset()
    else if (width > height) camera.setViewOffset(width, height, width * -0.26, height * 0.06, width, height)
    else camera.setViewOffset(width, height, 0, height * 0.31, width, height)
    camera.updateProjectionMatrix()
  }

  render(dt: number, alpha: number) {
    if (this.room) return this.stay(dt, alpha)
    const { race, chase, sun } = this
    const cam = this.other ?? chase.camera
    this.car.lit = this.highway ? this.highway.dark > 0.3 : this.dim && this.lamps
    if (this.beam) this.beam.intensity = this.lamps ? 95 : 0
    this.car.update(alpha, race.vehicle.braking)
    const { root } = this.car.model
    const { position, quaternion } = root
    const fog = this.scene.fog as THREE.Fog
    let ground = 0
    if (!race.terrain) {
      const s = race.spot.s + race.vehicle.forwardSpeed * (alpha - 1) * STEP
      this.highway!.raise(root, s)
      ground = lift(s)
      chase.kick += ((race.boosting ? 1 : 0) - chase.kick) * (1 - Math.exp(-5 * dt))
    } else ground = race.terrain.heightAt(position.x, position.z)
    if (this.guest) {
      this.guest.root.position.copy(position)
      this.guest.root.position.y += this.guest.up
      this.guest.root.quaternion.copy(quaternion)
    }
    chase.leaning = this.car.leaning
    this.car.hold(dt, race.vehicle, race.terrain ? 0 : race.boost)
    chase.update(dt, position, quaternion, race.vehicle)

    if (this.blob.visible) {
      this.blob.position.set(position.x, ground + 0.06, position.z)
      this.blob.quaternion.copy(quaternion)
      const shadowed = this.renderer.shadowMap.enabled
      ;(this.blob.material as THREE.MeshBasicMaterial).opacity = (shadowed ? 0.28 : 0.6) * THREE.MathUtils.clamp(1.6 - (position.y - ground), 0.15, 1)
    }
    // Volumetric headlight cones: additive, only when the lamps earn them.
    const dark = this.highway ? this.highway.dark : this.dim && this.lamps ? 0.8 : 0
    this.cones.visible = dark > 0.25
    this.particles.dim(this.highway ? dark : this.dim ? 0.8 : 0)
    if (this.cones.visible) (this.cones.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.opacity = 0.055 * dark

    const pixels = this.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360))
    if (this.highway) {
      const { sky } = this.highway
      // Twice the speed needs more warning.
      const reach = Math.max(340, this.drawDistance * 1.3)
      this.highway.update(dt, (alpha - 1) * STEP, reach, pixels, sun, this.ambient)
      this.light(sun.intensity, this.ambient.intensity)
      this.sunDir.copy(sky.sunDir)
      // The painted sun goes round with the real one.
      if (this.cozy) this.scene.environmentRotation.y = Math.atan2(this.sunDir.x, this.sunDir.z) - this.bakedYaw
      sky.dome.position.copy(cam.position)
      fog.color.copy(sky.fog)
      fog.far = reach
      fog.near = reach * 0.15
    } else this.country!.update(dt, alpha, position, cam.position, this.drawDistance, this.showGhost, fog, Math.atan2(cam.getWorldDirection(this.look).x, this.look.z))

    // Keep the one small shadow map centred just ahead of the car, snapped to its texels.
    const texel = 52 / this.sun.shadow.mapSize.x
    const [x, y, z] = [position.x, position.y, position.z].map((v) => Math.round(v / texel) * texel)
    sun.target.position.set(x, y, z)
    sun.position.set(x, y, z).addScaledVector(this.sunDir, 70)

    if (!this.calm && !this.stand && this.streaks) this.lines.update(cam, race.vehicle.velocity)
    else this.lines.mesh.visible = false

    this.particles.update(dt, this.renderer.domElement.height, Math.tan((cam.fov * Math.PI) / 360))
    // Only a real sun flashes: not the moon, not a white sky, and not under a roof.
    cam.updateMatrixWorld()
    this.glint.update(cam, this.sunDir, sun.color, this.cozy && !this.car.inside && root.visible ? THREE.MathUtils.clamp((sun.intensity - 1.9) / 1.2, 0, 1) : 0)
    this.renderer.render(this.scene, cam)
  }
}
