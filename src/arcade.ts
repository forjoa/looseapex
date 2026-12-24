import type { Audio } from './audio/audio.ts'
import { Feats, type Tally } from './feats.ts'
import type { GamepadInput } from './input/gamepad.ts'
import type { View } from './render/view.ts'
import type { Highway } from './sim/highway.ts'
import type { RaceEvent } from './sim/race.ts'
import { ArcadeHud } from './ui/arcade-hud.ts'
import type { Hud } from './ui/hud.ts'

/** Seconds between the crash and the result: long enough to see it, short enough to go again. */
const AFTERMATH = 1.15

/** Everything that makes the highway feel like something: sound, light, words and shaking hands. */
export class Arcade {
  readonly feats = new Feats()
  private hud: Hud
  private words: ArcadeHud
  private run: Highway
  private view: View
  private audio: Audio
  private pad: GamepadInput
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private counts = { razor: 0, threaded: 0 }
  private met: string[] = []
  /** Seconds since the crash, or -1. */
  private since = -1
  private slow = 0
  private finish: (() => void) | null = null
  private wasBoosting = false
  music = true

  constructor(run: Highway, view: View, audio: Audio, hud: Hud, pad: GamepadInput) {
    this.run = run
    this.view = view
    this.audio = audio
    this.hud = hud
    this.pad = pad
    this.words = new ArcadeHud(hud.root)
    this.words.goals(this.feats)
  }

  private get tally(): Tally {
    const r = this.run
    return { score: r.points, distance: r.distance, top: r.topSpeed * 3.6, multiplier: r.bestMultiplier, passes: r.passes, ...this.counts }
  }

  /** How fast time goes by, 1 is real. Only ever slower for something worth seeing. */
  get pace() {
    if (this.calm) return 1
    if (this.since >= 0) return this.since < 0.75 ? 0.28 : 1
    return this.slow > 0 ? 0.55 : 1
  }

  private buzz(ms: number | number[]) {
    if (document.body.dataset.device === 'touch') navigator.vibrate?.(ms)
  }

  on(e: RaceEvent) {
    const { audio, view, run, hud } = this
    switch (e.type) {
      case 'reset':
        this.since = -1
        this.slow = 0
        this.finish = null
        this.met = []
        this.counts = { razor: 0, threaded: 0 }
        view.wreck = false
        document.body.classList.remove('crashed')
        this.words.goals(this.feats)
        break
      case 'pass': {
        audio.whoosh(run.vehicle.forwardSpeed, e.side, 1)
        audio.chime(run.chain, e.how !== 'close')
        this.words.pop(e.how, e.points, e.side)
        if (e.how !== 'close') {
          this.counts[e.how]++
          view.chase.bump(0.25)
          this.pad.rumble(0.55, 110)
          this.buzz(22)
          if (e.how === 'razor' && e.car.id % 2) audio.horn(e.side)
        } else {
          this.pad.rumble(0.25, 60)
          this.buzz(10)
        }
        if (e.how === 'threaded') this.slow = 0.22
        if (e.stepped) hud.message(`x${e.multiplier}`, 'good', 0.7)
        break
      }
      case 'crumble':
        audio.beep(262, 0.1, 0, 0.12)
        break
      case 'scrape':
        view.chase.bump(0.4)
        audio.thump(0.5, true)
        this.pad.rumble(0.6, 150)
        this.buzz(35)
        break
      case 'kilometre':
        if (e.n % 5 === 0) hud.message(`${e.n} km`, 'good', 1.4)
        audio.beep(1046, 0.12, 0, 0.12)
        break
      case 'record':
        hud.message('new best, keep going', 'good', 2.2)
        for (const [i, f] of [659, 784, 1046, 1319].entries()) audio.beep(f, 0.2, i * 0.08)
        break
      case 'crash': {
        this.since = 0
        view.wreck = true
        document.body.classList.add('crashed')
        audio.crash()
        audio.music?.muffle()
        const v = run.vehicle.velocity
        view.highway!.burst(view.particles, view.car.model.root.position, v)
        view.chase.bump(1)
        this.pad.rumble(1, 450)
        this.buzz([90, 40, 60])
        break
      }
    }
  }

  /** The result waits until the wreck has had its moment. */
  after(show: (summary: string) => void) {
    this.finish = () => show(ArcadeHud.summary(this.run, this.met, this.feats.open.map((f) => f.text)))
  }

  step() {
    const { run, view, audio } = this
    if (run.scraping) view.highway!.sparks(view.particles, view.car.model.root.position, run.vehicle.velocity, run.spot.lateral > 0 ? 1 : -1)
    if (run.phase !== 'racing') return
    if (run.boosting !== this.wasBoosting) {
      this.wasBoosting = run.boosting
      if (run.boosting) {
        view.chase.bump(0.3)
        audio.thump(0.5)
        this.pad.rumble(0.5, 140)
        this.buzz(18)
      }
    }
    if (run.clock % 12) return
    const met = this.feats.check(this.tally)
    if (!met.length) return
    this.met.push(...met.map((f) => f.text))
    this.words.goals(this.feats)
    this.hud.message(`goal: ${met[0].text.toLowerCase()}`, 'good', 1.8)
    for (const [i, f] of [784, 988, 1175, 1568].entries()) audio.beep(f, 0.22, i * 0.07)
  }

  /** elapsed: real seconds. */
  frame(elapsed: number) {
    const { run, audio } = this
    this.slow = Math.max(0, this.slow - elapsed)
    if (this.since >= 0) {
      this.since += elapsed
      if (this.since > AFTERMATH && this.finish) {
        this.finish()
        this.finish = null
      }
    }
    this.words.update(run)
    audio.boost(run.boosting)
    const { music } = audio
    if (!music) return
    music.setVolume(this.music ? 0.55 : 0)
    music.play(this.music && run.phase !== 'waiting')
    if (run.phase === 'racing') music.heat += (Math.min(1, (run.multiplier - 1) / 7 + (run.boosting ? 0.25 : 0)) - music.heat) * Math.min(1, elapsed * 2)
  }
}
