import RAPIER from '@dimforge/rapier3d-compat'
import { Audio } from './audio/audio.ts'
import { carById, cars } from './config/cars.ts'
import { game } from './config/game.ts'
import { applyMood } from './config/moods.ts'
import { surfaces } from './config/surfaces.ts'
import type { Controls } from './input/controls.ts'
import { GamepadInput } from './input/gamepad.ts'
import { Keyboard } from './input/keyboard.ts'
import { TouchInput } from './input/touch.ts'
import { POLE_SPACING } from './render/roadside.ts'
import { Quality } from './render/quality.ts'
import { loadDays, saveDay, streak } from './days.ts'
import { chooseCar, places, prettyDay, readRoute, stageUrl, type Place } from './route.ts'
import { loadSettings, saveSettings } from './settings.ts'
import { today } from './sim/daily.ts'
import { FRAME, loadGhost, saveGhost } from './sim/ghost.ts'
import { Race } from './sim/race.ts'
import { ROAD_STEP } from './sim/road.ts'
import { Replay } from './sim/replay.ts'
import { STEP } from './sim/simulation.ts'
import { decodeTrace, encodeTrace } from './sim/trace.ts'
import { formatRun, Hud, type Device, type StageInfo } from './ui/hud.ts'

const boot = document.querySelector<HTMLElement>('#boot')!

async function start() {
  const { stage, place, day, car, challenge } = readRoute()
  applyMood(stage.mood)
  // Imported late on purpose: materials read the palette the mood has just painted.
  const [{ View }] = await Promise.all([import('./render/view.ts'), RAPIER.init()])
  const settings = loadSettings()
  const race = new Race(RAPIER, stage, car)
  race.best = loadGhost(stage, car.id)

  const view = new View(document.querySelector<HTMLCanvasElement>('#view')!, race, car, stage)
  view.showGhost = settings.ghost
  view.snap()
  const quality = new Quality(view, settings.quality)
  const audio = new Audio()
  audio.setVolume(settings.volume)

  let paused = false
  const setPaused = (p: boolean) => {
    if (paused === p) return
    paused = p
    hud.toggleSettings(p)
    audio.setPaused(p)
    touch.release()
    last = performance.now()
  }
  const restart = () => {
    audio.unlock()
    setPaused(false)
    race.restart()
  }
  const respawn = () => {
    if (!paused) race.respawn()
  }

  const info = (): StageInfo => ({
    title: day ? `${stage.name}, ${day === today() ? "today's stage" : prettyDay(day)}` : stage.arena ? `${stage.name}: ${stage.arena.seconds} seconds, slide inside the glowing ring` : stage.name,
    // An old day is a different place from today.
    place: day && day !== today() ? null : place,
    car: car.id,
  })
  /** Without a name, the next one round. */
  const switchStage = (to?: Place) => {
    const here = info().place
    if (to && to === here) return
    const next = stageUrl(to ?? (here ? places[(places.indexOf(here) + 1) % places.length] : 'daily'), null)
    // Same path and query means the browser would only move the hash.
    if (next.split('#')[0] === location.href.split('#')[0]) location.reload()
    else location.href = next
  }
  const switchCar = (to?: string) => {
    if (to === car.id) return
    const ids = Object.keys(cars)
    chooseCar(to ?? ids[(ids.indexOf(car.id) + 1) % ids.length])
    location.reload()
  }
  const share = async () => {
    const mine = race.best?.trace?.physics === game.physics ? race.best : null
    const trace = mine?.trace ?? race.last
    if (!trace) return
    const url = stageUrl(place, day, await encodeTrace(trace))
    const text = `${stage.name}${day ? `, ${prettyDay(day)}` : ''}: ${formatRun(mine ?? { ticks: trace.ticks, ...(race.drift && { score: Math.floor(race.drift.points) }) })} in ${car.name}. Beat it.`
    try {
      if (device === 'touch' && navigator.share) {
        await navigator.share({ title: 'looseapex', text, url })
        hud.shared('sent')
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        hud.shared('copied')
      }
    } catch (e) {
      // Closing the share sheet is an answer, not a failure.
      if ((e as Error).name !== 'AbortError') hud.shared(url)
    }
  }

  let chosen = settings.quality
  const hud = new Hud(race, settings, info(), {
    switchStage,
    switchCar,
    share: () => void share(),
    restart,
    respawn,
    toggleSettings: () => setPaused(!paused),
    change(s) {
      audio.setVolume(s.volume)
      view.showGhost = s.ghost
      if (s.quality !== chosen) quality.set((chosen = s.quality))
      saveSettings(s)
    },
  })

  let device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard'
  const useDevice = (d: Device) => {
    device = d
    hud.setDevice(d)
  }

  const idle = () => race.phase === 'waiting' || race.phase === 'finished'
  const keyboard = new Keyboard((code) => {
    audio.unlock()
    useDevice('keyboard')
    if (code === 'Escape' || code === 'KeyP') setPaused(!paused)
    else if (code === 'KeyR' || (code === 'Enter' && race.phase === 'finished')) restart()
    else if (code === 'KeyC') respawn()
    else if (code === 'KeyT' && idle()) switchStage()
    else if (code === 'KeyV' && idle()) switchCar()
    else if (race.phase === 'waiting' && !paused) restart()
  })
  const pad = new GamepadInput((action) => {
    useDevice('gamepad')
    if (action === 'settings') setPaused(!paused)
    else if (action === 'switch') {
      if (idle()) switchStage()
    } else if (action === 'car') {
      if (idle()) switchCar()
    } else if (action === 'restart' || race.phase === 'waiting' || race.phase === 'finished') restart()
    else if (action === 'respawn') respawn()
  })
  const touch = new TouchInput(hud.root, () => useDevice('touch'))
  addEventListener('pointerdown', (e) => {
    audio.unlock()
    if ((e.target as HTMLElement).closest('button, .panel')) return
    if (race.phase === 'waiting' && !paused) restart()
  })
  addEventListener('contextmenu', (e) => e.preventDefault())

  /** Whichever device was touched last drives. */
  const readControls = (padState: Controls | null): Controls => {
    if (padState) {
      const busy = Math.abs(padState.steer) > 0.1 || padState.throttle > 0.1 || padState.brake > 0.1 || padState.handbrake
      if (busy && device !== 'gamepad') useDevice('gamepad')
      if (busy && race.phase === 'waiting') restart()
    }
    if (device === 'gamepad' && padState) return padState
    if (device === 'touch') return touch.read()
    return keyboard.read()
  }

  let hintsTimer = 0
  let onReplay: (r: Replay) => void = () => {}
  race.onEvent = (e) => {
    view.props.setNextGate(race.next)
    hud.setPhase(race.phase)
    switch (e.type) {
      case 'reset':
        view.snap()
        view.particles.clear()
        hud.message('', '', 0)
        break
      case 'beat':
        hud.count(String(e.left))
        audio.beep(440, 0.14)
        break
      case 'go':
        hud.count('go')
        audio.beep(880, 0.4)
        clearTimeout(hintsTimer)
        // Controls stay up for the first stretch of road, then get out of the way.
        hintsTimer = window.setTimeout(() => document.body.classList.add('hints-off'), 6000)
        break
      case 'gate':
        hud.gate(e.delta, e.ticks)
        audio.beep(e.delta !== null && e.delta > 0 ? 520 : 784, 0.16)
        audio.beep(e.delta !== null && e.delta > 0 ? 415 : 1046, 0.22, 0.09)
        if (device === 'touch') navigator.vibrate?.(15)
        break
      case 'missed':
        hud.message(device === 'keyboard' ? 'missed the gate, C to go back' : 'missed the gate, go back', 'bad', 4)
        audio.beep(220, 0.3)
        break
      case 'respawn':
        view.snap()
        hud.message(`${race.drift ? '−' : '+'}${game.respawnPenalty} seconds`, 'bad')
        audio.beep(330, 0.2)
        break
      case 'zone':
        hud.message(`zone cleared +${e.bonus.toLocaleString('en-GB')}`, 'good', 1.6)
        for (const [i, f] of [659, 880, 1319].entries()) audio.beep(f, 0.18, i * 0.07)
        if (device === 'touch') navigator.vibrate?.(20)
        break
      case 'dropped':
        hud.message(`x${e.multiplier} lost`, 'bad', 0.9)
        audio.beep(262, 0.16)
        break
      case 'finish':
        if (e.best && race.best) saveGhost(stage, car.id, race.best)
        hud.setStage(info())
        hud.finish(e, day ? dayNotes(day, e.ticks) : [])
        for (const [i, f] of (e.best ? [523, 659, 784, 1046] : [523, 659, 523]).entries()) audio.beep(f, 0.3, i * 0.11)
        break
    }
  }
  hud.setPhase('waiting')

  const dayNotes = (d: string, ticks: number) => {
    saveDay(d, ticks)
    if (d !== today()) return []
    const n = streak(loadDays())
    const hours = Math.ceil((Date.parse(`${d}T00:00:00Z`) + 86_400_000 - Date.now()) / 3_600_000)
    return [...(n > 1 ? [`${n} days in a row`] : []), `next stage in ${hours} h`]
  }

  let replay: Replay | null = null
  if (challenge !== null) {
    const refuse = () => hud.message('this challenge does not run on this version', 'bad', 6)
    void decodeTrace(challenge).then((trace) => {
      const theirs = carById(trace?.car ?? null)
      if (!trace || !theirs || trace.physics !== game.physics) return refuse()
      view.addRival(theirs)
      hud.message('a friend is lining up', '', 30)
      replay = new Replay(RAPIER, stage, theirs, trace, race)
    })
    onReplay = (r) => {
      if (!r.ghost) return refuse()
      race.rival = r.ghost
      hud.refreshBest()
      hud.message(`beat ${formatRun(r.ghost)}`, '', 4)
    }
  }

  addEventListener('resize', () => quality.apply())
  // A challenge pasted into a tab already on that stage only changes the hash.
  addEventListener('hashchange', () => location.reload())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && race.phase !== 'waiting') setPaused(true)
  })

  let wrongWay = 0
  let poles = 0
  let knock = 0
  let multiplier = 1
  const afterStep = () => {
    const v = race.vehicle
    view.car.capture(v)
    view.effects.step(v, STEP)
    view.marks.step(v)
    if (v.impact > 1.5) {
      view.chase.land(v.impact / 8)
      view.effects.landing(v, v.impact / 5)
      audio.land(v.impact / 8, v.wheels[2].surface)
      pad.rumble(v.impact / 8, 140)
      if (device === 'touch') navigator.vibrate?.(30)
    }
    // Sudden loss of speed that no brake can explain: we hit something.
    const lost = knock - Math.hypot(v.forwardSpeed, v.sideSpeed)
    knock += -lost
    if (lost > 1.2) {
      view.chase.bump(lost / 6)
      audio.thump(lost / 5, true)
      pad.rumble(lost / 5, 180)
      if (device === 'touch') navigator.vibrate?.(45)
    }
    // Poles stand in pairs beside the road: each pair passes with a rush of air.
    const passed = Math.floor((race.roadIndex * ROAD_STEP) / POLE_SPACING)
    if (passed !== poles) {
      poles = passed
      const p = v.body.translation()
      const hit = race.terrain.locate(p.x, p.z)
      if (hit) {
        const half = race.terrain.at(race.terrain.road.half, hit.index) + 0.9
        for (const side of [1, -1]) audio.whoosh(v.forwardSpeed, side, Math.max(0, 1 - Math.abs(side * half - hit.lateral) / 9))
      }
    }
    if (race.drift && race.phase === 'racing') {
      if (race.drift.multiplier > multiplier) audio.beep(440 + race.drift.multiplier * 110, 0.09)
      multiplier = race.drift.multiplier
    }
    const slip = Math.max(...v.wheels.map((w) => w.slip))
    if (slip > 0.35) pad.rumble(slip * 0.22, 60)

    wrongWay = race.phase === 'racing' && race.wrongWay ? wrongWay + STEP : 0
    if (wrongWay > 1.2) {
      hud.message('wrong way', 'bad', 1)
      wrongWay = 0.4
    }
  }

  const ghostIndex = () => {
    const g = race.target
    if (!g || race.drift || (g === race.best && !settings.ghost) || race.phase !== 'racing') return null
    const i = Math.min(race.clock, g.frames.length / FRAME - 1) * FRAME
    return race.terrain.locate(g.frames[i], g.frames[i + 2])?.index ?? null
  }

  let last = performance.now()
  let acc = 0
  view.renderer.setAnimationLoop(() => {
    const now = performance.now()
    const elapsed = now - last
    last = now
    const padState = pad.read()
    if (replay) {
      // The friend's run is driven again here, a few milliseconds per frame.
      replay.advance(race.phase === 'waiting' ? 9 : 3)
      if (replay.done) {
        onReplay(replay)
        replay = null
      }
    }
    if (paused) return
    quality.frame(elapsed)
    // Below 12 fps the game slows down rather than changing how the car behaves.
    acc += Math.min(elapsed / 1000, 5 * STEP)
    while (acc >= STEP) {
      race.step(readControls(padState))
      afterStep()
      acc -= STEP
    }
    const w = race.vehicle.wheels
    const rough = (surfaces[w[2].surface].roughness + surfaces[w[3].surface].roughness) / 2
    view.render(Math.min(elapsed / 1000, 0.1), acc / STEP, race.vehicle.grounded ? rough : 0)
    audio.update(race.vehicle, true)
    hud.update(ghostIndex())
  })
  boot.remove()

  // A handle for the console and for the automated browser checks in tools/.
  Object.assign(window, { looseapex: { race, view, quality, audio, settings } })
}

start().catch((error: unknown) => {
  console.error(error)
  const gl = document.createElement('canvas').getContext('webgl2')
  boot.innerHTML = `<p>${gl ? 'Something failed while loading. Reload the page to try again.' : 'This browser has WebGL 2 turned off or missing. Update it, or turn on hardware acceleration, and reload.'}</p>`
})
