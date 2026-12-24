import * as THREE from 'three'
import type { CarConfig } from '../config/car.ts'
import { palette as P } from '../config/palette.ts'
import type { Race } from '../sim/race.ts'
import { CarView } from './car-view.ts'
import { ChaseCamera } from './chase-camera.ts'
import { Particles } from './particles.ts'
import { PropsMesh } from './props-mesh.ts'
import { buildSky, SUN } from './sky.ts'
import { TerrainMesh } from './terrain-mesh.ts'
import { WheelEffects } from './wheel-effects.ts'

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
  private terrain: TerrainMesh
  private sky = buildSky()
  private race: Race
  /** Fog end, metres. The main lever on how much world gets drawn. */
  drawDistance = 480

  constructor(canvas: HTMLCanvasElement, race: Race, cfg: CarConfig) {
    this.race = race
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false })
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
    this.props = new PropsMesh(race.props)
    this.car = new CarView(cfg)
    scene.add(this.terrain.group, this.props.group, this.car.model.root, this.particles.points)
    this.chase.heightAt = (x, z) => race.terrain.heightAt(x, z)
  }

  snap() {
    this.car.snap(this.race.vehicle)
    this.car.update(1, false)
    const { x, z } = new THREE.Vector3(0, 0, 1).applyQuaternion(this.car.model.root.quaternion)
    this.chase.snap(this.car.model.root.position, Math.atan2(x, z))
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

    // Keep the one small shadow map centred just ahead of the car, snapped to its texels.
    const texel = 52 / this.sun.shadow.mapSize.x
    const [x, y, z] = [position.x, position.y, position.z].map((v) => Math.round(v / texel) * texel)
    sun.target.position.set(x, y, z)
    sun.position.set(x, y, z).addScaledVector(SUN, 70)

    this.sky.position.copy(cam.position)
    const fog = this.scene.fog as THREE.Fog
    fog.far = this.drawDistance
    fog.near = this.drawDistance * 0.12
    this.terrain.cull(cam.position.x, cam.position.z, this.drawDistance)
    this.props.cull(cam.position.x, cam.position.z, this.drawDistance / 480)

    this.particles.update(dt, this.renderer.domElement.height, Math.tan((cam.fov * Math.PI) / 360))
    this.renderer.render(this.scene, cam)
  }
}
