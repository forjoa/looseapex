import type { Audio } from './audio/audio.ts'
import type { View } from './render/view.ts'
import { POLE_SPACING } from './render/roadside.ts'
import type { Race, RaceEvent } from './sim/race.ts'
import { ROAD_STEP } from './sim/road.ts'
import type { Run } from './sim/run.ts'
import { GRAZE, legs } from './legs.ts'
import { STEP } from './sim/simulation.ts'

/** Whatever shakes in the driver's hands, and what the screen has to say. A clip has neither. */
export interface Hands {
  rumble(strength: number, ms: number): void
  buzz(ms: number | number[]): void
  say(text: string, tone: 'good' | 'bad', seconds: number): void
}
const nobody: Hands = { rumble() {}, buzz() {}, say() {} }

/** Nobody is told about this. It comes up once a run. Seconds. */
const EGG = { seconds: 4.5, pause: 0.5 }
/** A little tune of its own, one note to a beat. */
const tune = [262, 330, 392, 330, 294, 349, 440, 349, 262, 330, 392, 523, 494, 392, 523, 659]

/**
 * What a run looks and sounds like beyond the car itself: dust, knocks, whooshes, chimes and
 * slow motion. The game and an exported clip both go through here, so the clip is the same run.
 */
export class Feel {
  private run: Run
  private view: View
  private audio: Audio
  private hands: Hands
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private poles = 0
  private knock = 0
  private multiplier = 1
  private wet = false
  /** Seconds in one slide, or in several without a pause between them, and since the last one. */
  private slide = 0
  private rest = 0
  private woken = false
  /** Seconds on the grass in this run. */
  private grazed = 0
  private wasBoosting = false
  /** Seconds since the crash, or -1. */
  since = -1
  private slow = 0

  constructor(run: Run, view: View, audio: Audio, hands = nobody) {
    this.run = run
    this.view = view
    this.audio = audio
    this.hands = hands
    view.car.bug = legs.on
  }

  /** How fast time goes by, 1 is real. Only ever slower for something worth seeing. */
  get pace() {
    if (this.calm) return 1
    if (this.since >= 0) return this.since < 0.75 ? 0.28 : 1
    return this.slow > 0 ? 0.55 : 1
  }

  /** In the middle of a run: whatever came before does not count as a knock. */
  join() {
    const v = this.run.vehicle
    this.knock = Math.hypot(v.forwardSpeed, v.sideSpeed)
    if (this.run.terrain) this.poles = Math.floor((this.run.roadIndex * ROAD_STEP) / POLE_SPACING)
    this.view.snap()
  }

  /** elapsed: real seconds. Once per frame. */
  frame(elapsed: number) {
    if (this.run.terrain) return
    this.slow = Math.max(0, this.slow - elapsed)
    if (this.since >= 0) this.since += elapsed
    this.audio.boost(this.run.boosting)
  }

  on(e: RaceEvent) {
    const { audio, view, run, hands } = this
    if (run.terrain) view.country!.props.setNextGate(run.next)
    switch (e.type) {
      case 'reset':
        this.since = -1
        this.slow = 0
        view.wreck = false
        view.snap()
        view.particles.clear()
        view.country?.sleep()
        this.woken = false
        this.grazed = 0
        view.car.bug = legs.on
        this.slide = 0
        break
      case 'beat':
        audio.beep(440, 0.14)
        break
      case 'go':
        audio.beep(880, 0.4)
        break
      case 'gate':
        if (run.terrain?.circuit && !run.terrain.road.sectors.includes(e.index)) break
        audio.beep(e.delta !== null && e.delta > 0 ? 520 : 784, 0.16)
        audio.beep(e.delta !== null && e.delta > 0 ? 415 : 1046, 0.22, 0.09)
        hands.buzz(15)
        break
      case 'lap':
        audio.beep(1046, 0.25)
        break
      case 'void':
        audio.beep(220, 0.4)
        break
      case 'missed':
        audio.beep(220, 0.3)
        break
      case 'respawn':
        view.snap()
        audio.beep(330, 0.2)
        break
      case 'zone':
        for (const [i, f] of [659, 880, 1319].entries()) audio.beep(f, 0.18, i * 0.07)
        hands.buzz(20)
        break
      case 'dropped':
        audio.beep(262, 0.16)
        break
      case 'pass':
        if (run.terrain) break
        audio.whoosh(run.vehicle.forwardSpeed, e.side, 1)
        audio.chime(run.chain, e.how !== 'close')
        if (e.how !== 'close') {
          view.chase.bump(0.05)
          hands.rumble(0.55, 110)
          hands.buzz(22)
          if (e.how === 'razor' && e.car.id % 2) audio.horn(e.side)
        } else {
          hands.rumble(0.25, 60)
          hands.buzz(10)
        }
        if (e.how === 'threaded') this.slow = 0.22
        break
      case 'crumble':
        audio.beep(262, 0.1, 0, 0.12)
        break
      case 'scrape':
        view.chase.bump(0.4)
        audio.thump(0.5, true)
        hands.rumble(0.6, 150)
        hands.buzz(35)
        break
      case 'kilometre':
        audio.beep(1046, 0.12, 0, 0.12)
        break
      case 'record':
        for (const [i, f] of [659, 784, 1046, 1319].entries()) audio.beep(f, 0.2, i * 0.08)
        break
      case 'crash':
        this.since = 0
        view.wreck = true
        audio.crash()
        view.highway!.burst(view.particles, view.car.model.root.position, run.vehicle.velocity)
        view.chase.bump(1)
        hands.rumble(1, 450)
        hands.buzz([90, 40, 60])
        break
    }
  }

  /** The run is over, and this is what it was worth. */
  fanfare(best: boolean) {
    for (const [i, f] of (best ? [523, 659, 784, 1046] : [523, 659, 523]).entries()) this.audio.beep(f, 0.3, i * 0.11)
  }

  /** After every physics step. */
  step() {
    const { run, view, audio } = this
    view.car.capture(run.vehicle)
    if (run.terrain) return this.road(run)
    if (run.scraping) view.highway!.sparks(view.particles, view.car.model.root.position, run.vehicle.velocity, run.spot.lateral > 0 ? 1 : -1)
    if (run.phase !== 'racing' || run.boosting === this.wasBoosting) return
    this.wasBoosting = run.boosting
    if (!run.boosting) return
    view.chase.bump(0.05)
    audio.thump(0.5)
    this.hands.rumble(0.5, 140)
    this.hands.buzz(18)
  }

  /** Who lives on the grass grows what one needs there. */
  private graze(v: Race['vehicle']) {
    if (v.rider || this.grazed > GRAZE || Math.abs(v.forwardSpeed) < 3 || v.wheels.filter((w) => w.surface === 'grass').length < 3) return
    this.grazed += STEP
    if (this.grazed <= GRAZE) return
    this.view.car.bug = true
    for (const [i, f] of [196, 233, 277, 392].entries()) this.audio.beep(f, 0.12, i * 0.09)
    this.hands.say(legs.earn() ? 'bug legs, yours in the garage' : 'back on six legs', 'good', 4)
  }

  private road(race: Race) {
    const { view, audio, hands } = this
    const v = race.vehicle
    const level = race.terrain.sea?.level ?? -Infinity
    if (race.phase === 'racing') this.graze(v)
    const under = v.position.y < level + 0.4
    if (under && !this.wet) {
      view.effects.splash(v, level)
      audio.land(1, 'deepSnow')
    }
    this.wet = under
    if (under) view.marks.break()
    else {
      view.effects.step(v, STEP)
      view.marks.step(v)
    }
    if (v.impact > 1.5) {
      view.chase.land(v.impact / 8)
      view.effects.landing(v, v.impact / 5)
      audio.land(v.impact / 8, v.wheels[2].surface)
      hands.rumble(v.impact / 8, 140)
      hands.buzz(30)
    }
    // Sudden loss of speed that no brake can explain: we hit something.
    const lost = this.knock - Math.hypot(v.forwardSpeed, v.sideSpeed)
    this.knock -= lost
    if (lost > 1.2) {
      view.chase.bump(lost / 6)
      audio.thump(lost / 5, true)
      hands.rumble(lost / 5, 180)
      hands.buzz(45)
    }
    // Poles stand in pairs beside the road: each pair passes with a rush of air.
    const passed = Math.floor((race.roadIndex * ROAD_STEP) / POLE_SPACING)
    if (passed !== this.poles) {
      this.poles = passed
      const p = v.body.translation()
      const hit = race.terrain.locate(p.x, p.z)
      if (hit) {
        const half = race.terrain.at(race.terrain.road.half, hit.index) + 0.9
        for (const side of [1, -1]) audio.whoosh(v.forwardSpeed, side, Math.max(0, 1 - Math.abs(side * half - hit.lateral) / 9))
      }
    }
    if (race.drift && race.phase === 'racing') {
      if (race.drift.multiplier > this.multiplier) audio.beep(440 + race.drift.multiplier * 110, 0.09)
      this.multiplier = race.drift.multiplier
    }
    this.egg(race)
  }

  private egg(race: Race) {
    const v = race.vehicle
    if (v.drifting && Math.hypot(v.forwardSpeed, v.sideSpeed) > 5) {
      this.slide += STEP
      this.rest = 0
    } else if ((this.rest += STEP) > EGG.pause) this.slide = 0
    if (this.woken || this.slide < EGG.seconds || race.phase !== 'racing') return
    this.woken = true
    this.view.country!.wake(Math.atan2(v.velocity.x, v.velocity.z), (beat) => {
      this.audio.beep(tune[beat % tune.length], 0.2, 0, 0.07)
      if (beat % 4 === 0) this.audio.beep(tune[beat % tune.length] / 4, 0.3, 0, 0.12)
    })
    this.hands.say('you woke something up', 'good', 3)
  }
}
