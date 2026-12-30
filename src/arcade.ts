import type { Audio } from './audio/audio.ts'
import { Feats, type Tally } from './feats.ts'
import type { Highway } from './sim/highway.ts'
import type { RaceEvent } from './sim/race.ts'
import { ArcadeHud } from './ui/arcade-hud.ts'
import type { Hud } from './ui/hud.ts'

/** Seconds between the crash and the result: long enough to see it, short enough to go again. */
const AFTERMATH = 1.15

/** What the highway has to say: words, goals and music. How it feels is in feel.ts. */
export class Arcade {
  readonly feats = new Feats()
  private hud: Hud
  private words: ArcadeHud
  private run: Highway
  private audio: Audio
  private counts = { razor: 0, threaded: 0 }
  private met: string[] = []
  /** Seconds since the crash, or -1. */
  private since = -1
  private finish: (() => void) | null = null
  /** 0..1, or 0 while something else plays. */
  music = 0.55

  constructor(run: Highway, audio: Audio, hud: Hud) {
    this.run = run
    this.audio = audio
    this.hud = hud
    this.words = new ArcadeHud(hud.root)
    this.words.goals(this.feats)
  }

  private get tally(): Tally {
    const r = this.run
    return { score: r.points, distance: r.distance, top: r.topSpeed * 3.6, multiplier: r.bestMultiplier, passes: r.passes, ...this.counts }
  }

  on(e: RaceEvent) {
    const { hud } = this
    switch (e.type) {
      case 'reset':
        this.since = -1
        this.finish = null
        this.met = []
        this.counts = { razor: 0, threaded: 0 }
        document.body.classList.remove('crashed')
        this.words.goals(this.feats)
        break
      case 'pass':
        this.words.pop(e.how, e.points, e.side)
        if (e.how !== 'close') this.counts[e.how]++
        if (e.stepped) hud.message(`x${e.multiplier}`, 'good', 0.7)
        break
      case 'kilometre':
        if (e.n % 5 === 0) hud.message(`${e.n} km`, 'good', 1.4)
        break
      case 'record':
        hud.message('new best, keep going', 'good', 2.2)
        break
      case 'crash':
        this.since = 0
        document.body.classList.add('crashed')
        this.audio.music?.muffle()
        break
    }
  }

  /** The result waits until the wreck has had its moment. */
  after(show: (summary: string) => void) {
    this.finish = () => show(ArcadeHud.summary(this.run, this.met, this.feats.open.map((f) => f.text)))
  }

  step() {
    const { run, audio } = this
    if (run.phase !== 'racing') return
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
    if (this.since >= 0) {
      this.since += elapsed
      if (this.since > AFTERMATH && this.finish) {
        this.finish()
        this.finish = null
      }
    }
    this.words.update(run)
    const { music } = audio
    if (!music) return
    music.setVolume(this.music)
    music.play(this.music > 0 && run.phase !== 'waiting')
    if (run.phase === 'racing') music.heat += (Math.min(1, (run.multiplier - 1) / 7 + (run.boosting ? 0.25 : 0)) - music.heat) * Math.min(1, elapsed * 2)
  }
}
