import type { LookChoice } from '../settings.ts'
import RAPIER from '@dimforge/rapier3d-compat'
import { PerspectiveCamera } from 'three'
import type { CarConfig } from '../config/car.ts'
import type { StageConfig } from '../config/stage.ts'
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
import { filmSet } from './set.ts'
import { direct, hearing, pose, slowly, SLOWER, type Camera, type Kind } from './shots.ts'
import type { Rims } from '../rims.ts'
import { Soundtrack } from './sound.ts'

export interface Order {
  stage: StageConfig
  car: CarConfig
  paint: string | null
  rims: Rims
  look: LookChoice
  trace: Trace
  /** The run on screen: its land is borrowed, and nothing else. */
  like: Run
  labels: Labels
  pick: Pick
  camera: Camera
  /** Half speed for the best moment. */
  slow: boolean
  /** No clock, no speed, no numbers over the driving. The end card still signs it. */
  clean: boolean
  raining: boolean
  /** The engine chosen in the garage, or null. */
  voice: string | null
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
  /** What was shot, in order. */
  shots: { kind: Kind; from: number; to: number }[]
  /** There is a moment worth slowing down for. */
  moment: boolean
  /** The same number for the same car on the same path, whoever films it. */
  path: string
}

/** Sixty pictures a second, always: a slow machine takes longer and gets the same video. */
const PATIENCE = Infinity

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
export async function film(canvas: HTMLCanvasElement, order: Order, signal: AbortSignal, report: (p: Progress) => void): Promise<Clip> {
  const { stage, car, trace, like, labels } = order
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
  const part = partOf(run, kind, order.pick, order.slow ? SLOWER : 0)
  const { track } = run
  const slow = slowly(track.moments, part.from, part.to)
  const pace = order.slow && slow ? slow.pace : () => 1

  // The crash and the narrow gaps are slower than life: leave room for them.
  const room = ((part.to - part.from) / 60) * 1.35 + 8 + SLOWER
  const sound = new Soundtrack(car.id, room, order.voice ?? null)
  const { audio } = sound
  audio.raining = stage.weather === 'rain' || order.raining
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
    const size = car.body.halfExtents[2]
    const set = filmSet(race, track)
    const shots = direct(order.camera, track, set, part.from, part.to, size, order.slow ? slow : null)
    const outside = order.camera !== 'chase' && order.camera !== 'inside'
    let until = performance.now() + 12
    while (rerun.tick < part.from && rerun.step()) {
      if (performance.now() < until) continue
      await beat()
      until = performance.now() + 12
    }

    view = new View(picture, race, car, stage, true, order.paint, order.look, order.rims)
    view.showGhost = false
    // The same car from the first picture to the last.
    await view.car.model.ready
    signal.throwIfAborted()
    view.lamps = order.lamps
    if (view.country) view.country.raining = order.raining
    // On the highway the road is made around the car: as far back as forward, for a camera that may look either way.
    view.drawDistance = outside && view.highway ? 270 : 480
    if (outside && view.highway) view.highway.land.behind = 340
    view.setShadows(2048)
    view.resize(WIDTH, HEIGHT, 1)
    const feel = new Feel(race, view, audio)
    race.onEvent = (e) => feel.on(e)
    feel.join()

    canvas.width = WIDTH
    canvas.height = HEIGHT
    const pen = canvas.getContext('2d', { alpha: false })!
    const shown = view
    const lens = new PerspectiveCamera(50, WIDTH / HEIGHT, 0.2, 1600)
    let [on, after] = [-1, 0]
    /** Puts the camera where it belongs. Counted like the track: whole numbers are physics steps. */
    const aim = (t: number) => {
      const was = on
      while (on < 0 || (on < shots.length - 1 && t >= shots[on].to)) on++
      const shot = shots[on]
      const follows = shot.kind === 'chase' || shot.kind === 'inside'
      if (on !== was) {
        shown.other = follows ? null : lens
        shown.streaks = !shot.tripod && shot.kind !== 'drone' && shot.kind !== 'orbit'
        shown.inside = shot.kind === 'inside'
        // The car in the lower third, the road ahead of it in the middle.
        shown.chase.camera.setViewOffset(WIDTH, HEIGHT, 0, shown.inside ? 0 : HEIGHT * -0.1, WIDTH, HEIGHT)
        shown.chase.cut = true
      }
      if (!follows) {
        const { at, look, fov } = pose(shot, track, set, t, size)
        lens.position.set(at.x, at.y, at.z)
        lens.lookAt(look.x, look.y, look.z)
        lens.fov = fov
        lens.updateProjectionMatrix()
        lens.updateMatrixWorld()
      }
      if (outside) sound.hear(hearing(shot, track, set, t, size), on !== was)
      audio.engine!.pitch = (outside ? audio.engine!.pitch : 1) * pace(t)
      audio.engine!.inside = shown.inside
    }
    const draw = (dt: number, alpha: number, card = -1) => {
      aim(rerun.tick + after - 1 + alpha)
      shown.render(dt, alpha)
      pen.drawImage(picture, 0, 0)
      if (card >= 0) drawCard(pen, labels, card)
      else if (!order.clean) drawHud(pen, race, labels, outside)
    }

    report({ done: 0.02, text: 'Trying out the camera' })
    const fps = (await cost(canvas, how, () => draw(0, 1))) * 60 < PATIENCE ? 60 : 30
    signal.throwIfAborted()
    file = await VideoFile.open(canvas, how, fps)

    const dt = 1 / fps
    const length = part.to - part.from
    let [n, acc, over, path] = [0, 0, false, 0x811c9dc5]
    const print = () => {
      const b = race.vehicle.body
      const [p, q] = [b.translation(), b.rotation()]
      for (const v of new Int32Array(new Float64Array([p.x, p.y, p.z, q.x, q.y, q.z, q.w]).buffer)) path = Math.imul(path ^ v, 0x01000193)
    }
    const next = async (move: boolean, card = -1) => {
      sound.at(n * dt)
      const speed = move ? Math.min(feel.pace, pace(rerun.tick + after)) : 0
      acc += dt * speed
      // Sums of thirtieths fall a hair short of whole steps now and then, and one step less is a stutter.
      while (move && acc > STEP - 1e-6) {
        if (over) {
          rerun.rollOut()
          after++
        }
        else if (rerun.tick >= part.to || !rerun.step()) {
          over = true
          break
        }
        if (!over) print()
        feel.step()
        acc -= STEP
      }
      feel.frame(dt)
      const alpha = Math.min(1, Math.max(0, acc / STEP))
      if (move) {
        aim(rerun.tick + after - 1 + alpha)
        audio.update(race.vehicle, true)
      }
      draw(dt * speed, alpha, card)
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
    return { blob, type: how.type, part, fps, frames: n, seconds, shots: shots.map(({ kind, from, to }) => ({ kind, from, to })), moment: !!slow, path: (path >>> 0).toString(16) }
  } finally {
    await file?.cancel()
    rerun.free()
    if (view) {
      view.renderer.dispose()
      view.renderer.forceContextLoss()
    }
  }
}
