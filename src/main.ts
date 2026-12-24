import RAPIER from '@dimforge/rapier3d-compat'
import { Audio } from './audio/audio.ts'
import { crossover } from './config/car.ts'
import { thePass } from './config/stage.ts'
import { surfaces } from './config/surfaces.ts'
import { Keyboard } from './input/keyboard.ts'
import { View } from './render/view.ts'
import { Race } from './sim/race.ts'
import { STEP } from './sim/simulation.ts'

await RAPIER.init()
const race = new Race(RAPIER, thePass, crossover)
const view = new View(document.querySelector<HTMLCanvasElement>('#view')!, race, crossover)
view.snap()

const audio = new Audio()
const keyboard = new Keyboard((code) => {
  audio.unlock()
  if (code === 'KeyR') race.restart()
  if (code === 'KeyC') race.respawn()
})
race.onEvent = (e) => {
  if (e.type === 'reset' || e.type === 'respawn') view.snap()
  view.props.setNextGate(race.next)
}

const resize = () => view.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2))
addEventListener('resize', resize)
resize()

let last = performance.now()
let acc = 0
view.renderer.setAnimationLoop(() => {
  const now = performance.now()
  // Past ~12 fps the game slows down rather than changing how the car behaves.
  const dt = Math.min((now - last) / 1000, 5 * STEP)
  last = now
  acc += dt
  while (acc >= STEP) {
    if (race.phase === 'waiting' && keyboard.active) race.restart()
    race.step(keyboard.read())
    view.car.capture(race.vehicle)
    view.effects.step(race.vehicle, STEP)
    if (race.vehicle.impact > 1.5) {
      view.chase.bump(race.vehicle.impact / 8)
      view.effects.landing(race.vehicle, race.vehicle.impact / 5)
      audio.thump(race.vehicle.impact / 8)
    }
    acc -= STEP
  }
  view.render(dt, acc / STEP, surfaces[race.vehicle.wheels[2].surface].roughness)
  audio.update(race.vehicle, true)
})
if (import.meta.env.DEV) Object.assign(window, { race, view, audio, THREE: await import('three') })
