import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { crossover } from './config/car.ts'
import { surfaces } from './config/surfaces.ts'
import { palette } from './config/palette.ts'
import { Audio } from './audio/audio.ts'
import { Keyboard } from './input/keyboard.ts'
import { CarView } from './render/car-view.ts'
import { Particles } from './render/particles.ts'
import { WheelEffects } from './render/wheel-effects.ts'
import { ChaseCamera } from './render/chase-camera.ts'
import { flatGround } from './sim/ground.ts'
import { Simulation, STEP } from './sim/simulation.ts'

await RAPIER.init()
const sim = new Simulation(RAPIER, flatGround, crossover)

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
const scene = new THREE.Scene()
scene.background = new THREE.Color(palette.fog)
scene.fog = new THREE.Fog(palette.fog, 60, 420)
scene.add(new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 1.6))
const sun = new THREE.DirectionalLight(palette.sun, 3)
sun.castShadow = true
scene.add(sun, sun.target)
for (const [x, w, c] of [[0, 120, palette.asphalt], [1030, 1940, palette.dirt], [-1030, 1940, palette.snowRoad]] as const) {
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, 4000), new THREE.MeshLambertMaterial({ color: c }))
  strip.rotation.x = -Math.PI / 2
  strip.position.x = x
  strip.receiveShadow = true
  scene.add(strip)
}
const grid = new THREE.GridHelper(4000, 400, '#ffffff', '#ffffff')
grid.position.y = 0.02
grid.material.opacity = 0.18
grid.material.transparent = true
scene.add(grid)

const car = new CarView(crossover)
scene.add(car.model.root)
car.snap(sim.vehicle)
const chase = new ChaseCamera()
chase.snap(car.model.root.position, 0)
let which = 0
const starts = [0, 100, -100]
const particles = new Particles()
scene.add(particles.points)
const effects = new WheelEffects(particles)
const audio = new Audio()
const keyboard = new Keyboard((code) => {
  audio.unlock()
  if (code !== 'KeyR') return
  sim.place({ ...flatGround.start, x: starts[(which = (which + 1) % 3)] })
  car.snap(sim.vehicle)
})

const resize = () => {
  renderer.setSize(innerWidth, innerHeight, false)
  chase.camera.aspect = innerWidth / innerHeight
  chase.camera.updateProjectionMatrix()
}
addEventListener('resize', resize)
resize()

let last = performance.now()
let acc = 0
renderer.setAnimationLoop(() => {
  const now = performance.now()
  // Past ~12 fps the game slows down rather than changing how the car behaves.
  const dt = Math.min((now - last) / 1000, 5 * STEP)
  last = now
  acc += dt
  while (acc >= STEP) {
    sim.step(keyboard.read())
    car.capture(sim.vehicle)
    effects.step(sim.vehicle, STEP)
    acc -= STEP
  }
  car.update(acc / STEP, sim.vehicle.braking)
  const { position, quaternion } = car.model.root
  chase.update(dt, position, quaternion, sim.vehicle, surfaces[sim.vehicle.wheels[2].surface].roughness)
  particles.update(dt, canvas.height, Math.tan((chase.camera.fov * Math.PI) / 360))
  audio.update(sim.vehicle, true)
  sun.position.copy(position).add(new THREE.Vector3(30, 22, 18))
  sun.target.position.copy(position)
  renderer.render(scene, chase.camera)
})
if (import.meta.env.DEV) Object.assign(window, { sim, chase, car, renderer, scene, THREE })
