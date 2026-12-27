import RAPIER from '@dimforge/rapier3d-compat'
import type { CarConfig } from '../config/car.ts'
import type { StageConfig } from '../config/stage.ts'
import { surfaces } from '../config/surfaces.ts'
import { Feel } from '../feel.ts'
import { View } from '../render/view.ts'
import { Rerun } from '../sim/replay.ts'
import type { Run } from '../sim/run.ts'
import { STEP } from '../sim/simulation.ts'
import type { Trace } from '../sim/trace.ts'
import { cost, recipe, VideoFile } from './file.ts'
import { drawCard, drawHud, HEIGHT, WIDTH, type Labels } from './overlay.ts'
import { CARD, partOf, scout, TAIL, type Part, type Pick, type Scout } from './plan.ts'
import { graphicsProblem } from './refuse.ts'
import { Soundtrack } from './sound.ts'

export interface Shot {
  stage: StageConfig
  car: CarConfig
  paint: string | null
  trace: Trace
  /** The run on screen: its land is borrowed, and nothing else. */
  like: Run
  labels: Labels
  pick: Pick
  /** From the driver's seat. */
  inside: boolean
  raining: boolean
  lamps: boolean
}
export interface Progress {
  /** 0..1 */
  done: number
  text: string
}
export interface Clip {
  blob: Blob
  type: 'mp4' | 'webm'
  part: Part
  fps: number
  frames: number
  seconds: number
}

/** Sixty pictures a second if that takes no longer than this many times the clip itself, else thirty. */
const PATIENCE = 1.6

/** Lets the page breathe. A timer would be held back to one a second in a tab behind another. */
const breathe = () => new Promise<void>((done) => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    port1.close()
    done()
  }
  port2.postMessage(0)
})

/** What the run was does not change with the part of it that is shown: found out once per run. */
const known = new WeakMap<Trace, Scout>()

/**
 * Drives the run again in a world, a view and a sound of its own, and films it picture by picture.
 * Nothing here waits for the clock on the wall: a slow machine takes longer and gets the same video.
 */
export async function film(canvas: HTMLCanvasElement, shot: Shot, signal: AbortSignal, report: (p: Progress) => void): Promise<Clip> {
  const { stage, car, trace, like, labels } = shot
  const kind = stage.endless ? 'highway' : stage.cruise ? 'cruise' : 'stage'
  const beat = async () => {
    await breathe()
    signal.throwIfAborted()
  }
  report({ done: 0, text: 'Driving your run again' })
  const how = await recipe()
  signal.throwIfAborted()
  let run = known.get(trace)
  if (!run) known.set(trace, (run = await scout(RAPIER, stage, car, trace, like, beat)))
  const part = partOf(run, kind, shot.pick)

  // The crash and the narrow gaps are slower than life: leave room for them.
  const room = ((part.to - part.from) / 60) * 1.35 + 8
  const sound = new Soundtrack(car.id, room)
  const { audio } = sound
  audio.raining = stage.weather === 'rain' || shot.raining
  audio.mellow = !!stage.cruise
  await audio.ready
  signal.throwIfAborted()

  const rerun = new Rerun(RAPIER, stage, car, trace, like)
  const race = rerun.run
  const picture = document.createElement('canvas')
  let file: VideoFile | null = null
  let view: View | null = null
  try {
    rerun.start()
    let until = performance.now() + 12
    while (rerun.tick < part.from && rerun.step()) {
      if (performance.now() < until) continue
      await beat()
      until = performance.now() + 12
    }

    view = new View(picture, race, car, stage, true, shot.paint)
    view.showGhost = false
    view.lamps = shot.lamps
    if (view.country) view.country.raining = shot.raining
    view.drawDistance = 480
    view.setShadows(2048)
    view.resize(WIDTH, HEIGHT, 1)
    // The car in the lower third, the road ahead of it in the middle.
    view.chase.camera.setViewOffset(WIDTH, HEIGHT, 0, shot.inside ? 0 : HEIGHT * -0.1, WIDTH, HEIGHT)
    view.inside = shot.inside
    const feel = new Feel(race, view, audio)
    race.onEvent = (e) => feel.on(e)
    feel.join()

    canvas.width = WIDTH
    canvas.height = HEIGHT
    const pen = canvas.getContext('2d', { alpha: false })!
    const shown = view
    const draw = (dt: number, alpha: number, card = -1) => {
      const w = race.vehicle.wheels
      const rough = (surfaces[w[2].surface].roughness + surfaces[w[3].surface].roughness) / 2
      shown.render(dt, alpha, race.vehicle.grounded && dt ? rough : 0)
      pen.drawImage(picture, 0, 0)
      if (card < 0) drawHud(pen, race, labels)
      else drawCard(pen, labels, card)
    }

    report({ done: 0.02, text: 'Trying out the camera' })
    const fps = (await cost(canvas, how, () => draw(0, 1))) * 60 < PATIENCE ? 60 : 30
    signal.throwIfAborted()
    file = await VideoFile.open(canvas, how, fps)

    const dt = 1 / fps
    const length = part.to - part.from
    let [n, acc, over] = [0, 0, false]
    const next = async (move: boolean, card = -1) => {
      sound.at(n * dt)
      const pace = move ? feel.pace : 0
      acc += dt * pace
      // Sums of thirtieths fall a hair short of whole steps now and then, and one step less is a stutter.
      while (acc > STEP - 1e-6) {
        if (over) rerun.rollOut()
        else if (rerun.tick >= part.to || !rerun.step()) {
          over = true
          break
        }
        feel.step()
        acc -= STEP
      }
      feel.frame(dt)
      if (move) {
        audio.engine!.inside = shot.inside
        audio.update(race.vehicle, true)
      }
      draw(dt * pace, Math.min(1, Math.max(0, acc / STEP)), card)
      if (n % fps === 0 && view!.renderer.getContext().isContextLost()) throw new Error(graphicsProblem)
      await file!.frame(n++)
      await beat()
    }

    while (!over && race.phase !== 'finished') {
      await next(true)
      if (n % 6 === 0) report({ done: 0.03 + 0.87 * Math.min(1, (rerun.tick - part.from) / length), text: `Filming, ${fps} pictures for every second` })
    }
    // Over the line it rolls on. A run that goes on after the clip stands still instead of making something up.
    const ended = race.phase === 'finished'
    over = true
    if (ended) {
      if (race.terrain) feel.fanfare(false)
      const tail = race.terrain ? TAIL : TAIL + 0.9
      for (let i = 0; i < tail * fps; i++) await next(true)
    }
    for (let i = 0; i < CARD * fps; i++) {
      await next(ended, i / (0.3 * fps))
      if (i % 10 === 0) report({ done: 0.92, text: 'Filming, the last second' })
    }

    report({ done: 0.94, text: 'Putting the sound on' })
    const seconds = n * dt
    const blob = await file.close(await sound.render(seconds, ended ? 0.7 : CARD))
    file = null
    signal.throwIfAborted()
    return { blob, type: how.type, part, fps, frames: n, seconds }
  } finally {
    await file?.cancel()
    rerun.free()
    if (view) {
      view.renderer.dispose()
      view.renderer.forceContextLoss()
    }
  }
}
