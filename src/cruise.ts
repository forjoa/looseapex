import type { Audio } from './audio/audio.ts'
import type { Controls } from './input/controls.ts'
import type { View } from './render/view.ts'
import type { Settings } from './settings.ts'
import type { Race } from './sim/race.ts'
import { clamp } from './sim/util.ts'
import type { Hud } from './ui/hud.ts'
import type { Radio } from './ui/radio.ts'
import { Tape } from './ui/tape.ts'

/** Seconds until everything on the screen that is not road goes away. */
const FADE = 4
const DRIVING = /^(Arrow|Key[WASD]$|Space$|Shift|Control|Alt|Meta)/

interface Actions {
  /** Off the line, or on with it. */
  drive(): void
  /** Stops the world, with nothing in front of it. */
  hold(): void
  /** The same road by the other light: a new page. */
  light(night: boolean): void
  save(): void
}

/** Everything that makes a cruise one: a screen that empties itself, a steady foot, rain, lamps and somebody else's music. */
export class Cruise {
  readonly tape: Tape
  private race: Race
  private view: View
  private audio: Audio
  private hud: Hud
  private settings: Settings
  private actions: Actions
  private awake = 0
  private steady: number | null = null
  private photo = false

  constructor(race: Race, view: View, audio: Audio, hud: Hud, settings: Settings, night: boolean, radio: Radio, actions: Actions) {
    this.race = race
    this.view = view
    this.audio = audio
    this.hud = hud
    this.settings = settings
    this.actions = actions
    document.body.classList.add('cruise')
    this.tape = new Tape(hud.root, settings.cruise, night, radio, {
      quiet: () => { this.volume(); actions.save() },
      rain: (on) => this.rain(on),
      light: actions.light,
      list: () => actions.save(),
      own: () => actions.save(),
      drive: () => { this.tape.open(false); actions.drive() },
    })
    hud.root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
      if (act === 'steady') this.setSteady()
      if (act === 'rain') this.rain(!settings.cruise.rain)
      if (act === 'tape') this.openTape()
    })
    // A mouse that moves is looking for something. Thumbs on the pads are only driving.
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.wake() })
    addEventListener('pointerdown', (e) => {
      if (this.photo) this.endPhoto()
      else if (!(e.target as HTMLElement).closest('.touch') || document.body.classList.contains('asleep')) this.wake()
    }, { capture: true })
    this.rain(settings.cruise.rain)
    this.volume()
  }

  /** The car under the music: quieter, never silent. */
  volume() {
    const { volume, engine, effects, cruise } = this.settings
    this.audio.setVolume(volume, engine * (1 - 0.82 * cruise.quiet), effects * (1 - 0.75 * cruise.quiet))
  }

  private rain(on: boolean) {
    this.settings.cruise.rain = this.audio.raining = this.view.country!.raining = on
    this.tape.draw()
    this.actions.save()
  }

  openTape() {
    if (this.race.phase !== 'waiting') this.actions.hold()
    this.tape.open(true)
  }

  /** Something other than driving was touched: show what there is for a moment. */
  wake() {
    this.awake = FADE
    document.body.classList.remove('asleep')
  }

  setSteady() {
    const { forwardSpeed } = this.race.vehicle
    this.steady = this.steady === null && forwardSpeed > 5 ? forwardSpeed : null
    this.hud.message(this.steady === null ? 'your foot again' : `holding ${Math.round(this.steady * 3.6)} km/h`, '', 1.6)
  }

  private endPhoto() {
    this.photo = false
    document.body.classList.remove('photo')
    this.actions.drive()
  }

  /** The world stands still because of something here, not because of the settings. */
  get holding() {
    return this.photo || this.tape.isOpen
  }

  /** Says whether the key was one of these. */
  key(code: string) {
    if (this.photo) {
      this.endPhoto()
      return true
    }
    if (!DRIVING.test(code)) this.wake()
    if (this.tape.isOpen) {
      if (code === 'Escape' || code === 'KeyL' || code === 'Enter') {
        this.tape.open(false)
        this.actions.drive()
      }
      return true
    }
    if (code === 'KeyL') this.openTape()
    else if (code === 'KeyX') this.setSteady()
    else if (code === 'KeyB') this.rain(!this.settings.cruise.rain)
    else if (code === 'KeyH') this.audio.toot()
    else if (code === 'KeyG') this.view.lamps = !this.view.lamps
    else if (code === 'KeyO' && this.race.phase === 'racing') {
      this.photo = true
      document.body.classList.add('photo')
      this.actions.hold()
    } else return false
    return true
  }

  /** A held speed is only a foot on the gas: steering is still all yours, and a touch of the brake ends it. */
  foot(c: Controls): Controls {
    if (this.steady === null) return c
    if (c.brake > 0.1 || c.handbrake) {
      this.steady = null
      return c
    }
    return { ...c, throttle: Math.max(c.throttle, clamp(0.3 + (this.steady - this.race.vehicle.forwardSpeed) * 0.35, 0, 1)) }
  }

  frame(dt: number) {
    if (this.race.phase !== 'racing' || this.awake <= 0) return
    this.awake -= dt
    if (this.awake <= 0) document.body.classList.add('asleep')
  }
}
