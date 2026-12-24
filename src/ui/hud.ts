import type { Race, RaceEvent } from '../sim/race.ts'
import type { QualityChoice, Settings } from '../settings.ts'

export type Device = 'keyboard' | 'gamepad' | 'touch'

export const formatTime = (ticks: number) => {
  const cs = Math.round((ticks * 100) / 60)
  const m = Math.floor(cs / 6000)
  const s = Math.floor(cs / 100) % 60
  return `${m}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`
}
const formatDelta = (ticks: number) => `${ticks > 0 ? '+' : ticks < 0 ? '−' : '±'}${(Math.abs(ticks) / 60).toFixed(2)}`

const hints: Record<Device, [string, string][]> = {
  keyboard: [
    ['W A S D / arrows', 'drive'],
    ['space', 'handbrake'],
    ['C', `last checkpoint`],
    ['R', 'restart'],
  ],
  gamepad: [
    ['stick', 'steer'],
    ['RT / LT', 'gas / brake'],
    ['A', 'handbrake'],
    ['Y', 'last checkpoint'],
    ['menu', 'restart'],
  ],
  touch: [
    ['left thumb', 'slide to steer'],
    ['right thumb', 'gas, brake, drift'],
  ],
}
const callToAction: Record<Device, string> = {
  keyboard: 'press any key to start',
  gamepad: 'pull the trigger to start',
  touch: 'tap to start',
}

const icon = (path: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`

/** What the HUD says about where you are. */
export interface StageInfo {
  /** One line under the banner: which stage, which day. */
  title: string
  /** Label of the button that leaves for the other stage. */
  other: string
}

export interface HudActions {
  restart(): void
  respawn(): void
  toggleSettings(): void
  switchStage(): void
  share(): void
  change(s: Settings): void
}

/** Plain DOM. Text nodes are only touched when their value changes. */
export class Hud {
  readonly root = document.querySelector<HTMLElement>('#ui')!
  private el: Record<string, HTMLElement> = {}
  private shown = new Map<HTMLElement, string>()
  private messageTimer = 0
  private race: Race

  constructor(race: Race, settings: Settings, stage: StageInfo, actions: HudActions) {
    this.race = race
    const { road, gates } = { road: race.terrain.road, gates: race.gates }
    const span = gates[gates.length - 1] - gates[0]
    const pct = (i: number) => `${(((i - gates[0]) / span) * 100).toFixed(2)}%`
    let bands = ''
    for (let i = gates[0], from = i; i <= gates[gates.length - 1]; i++)
      if (road.surface[i] !== road.surface[i + 1] || i === gates[gates.length - 1]) {
        bands += `<b class="${road.surface[i]}" style="left:${pct(from)};width:${(((i - from + 1) / span) * 100).toFixed(2)}%"></b>`
        from = i + 1
      }
    const ticks = gates.slice(1, -1).map((g) => `<u style="left:${pct(g)}"></u>`).join('')

    this.root.innerHTML = `
      <div class="strip" aria-hidden="true">${bands}${ticks}<i class="mark ghost" data-el="ghostMark"></i><i class="mark" data-el="mark"></i></div>
      <div class="clock"><span class="time" data-el="time">0:00.00</span><span class="best" data-el="best"></span></div>
      <div class="buttons">
        <button data-act="respawn" title="Back to last checkpoint (C)">${icon('M5 4v16M5 5h12l-3 4 3 4H5')}<span class="sr">Back to last checkpoint</span></button>
        <button data-act="restart" title="Restart (R)">${icon('M4 12a8 8 0 1 0 3-6.2M4 4v5h5')}<span class="sr">Restart</span></button>
        <button data-act="settings" title="Settings (Esc)">${icon('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5')}<span class="sr">Settings</span></button>
      </div>
      <div class="message" data-el="message" role="status"></div>
      <div class="count" data-el="count"></div>
      <div class="speed"><span data-el="speed">0</span><small>km/h</small><em data-el="gear">1</em><div class="revs"><i data-el="revs"></i></div></div>
      <div class="intro" data-el="intro">
        <p class="where" data-el="where"></p>
        <p class="cta" data-el="cta"></p>
        <button class="other" data-act="switch"><span data-el="other"></span> <kbd data-el="otherKey"></kbd></button>
      </div>
      <dl class="hints" data-el="hints"></dl>
      <section class="panel result" data-el="result" hidden>
        <p class="tag" data-el="resultTag"></p>
        <p class="big" data-el="resultTime"></p>
        <p class="sub" data-el="resultSub"></p>
        <button class="main" data-act="restart">Go again <kbd data-el="againKey">R</kbd></button>
        <div class="row">
          <button data-act="share" data-el="share">Challenge a friend</button>
          <button data-act="switch" data-el="otherResult"></button>
        </div>
        <label class="link" data-el="link" hidden>Copy this link <input readonly data-el="linkText" /></label>
      </section>
      <section class="panel settings" data-el="settings" hidden>
        <h2>Settings</h2>
        <label>Sound <input type="range" min="0" max="1" step="0.05" data-set="volume" value="${settings.volume}" /></label>
        <label>Quality
          <select data-set="quality">${(['auto', 'low', 'medium', 'high'] as QualityChoice[]).map((q) => `<option ${q === settings.quality ? 'selected' : ''}>${q}</option>`).join('')}</select>
        </label>
        <label>Show ghost <input type="checkbox" data-set="ghost" ${settings.ghost ? 'checked' : ''} /></label>
        <button class="main" data-act="settings">Back to driving</button>
      </section>`
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-el]')) this.el[e.dataset.el!] = e

    this.root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
      if (!act) return
      // Leave no focused button behind: space is the handbrake, not a second click.
      act.blur()
      if (act.dataset.act === 'restart') actions.restart()
      if (act.dataset.act === 'respawn') actions.respawn()
      if (act.dataset.act === 'switch') actions.switchStage()
      if (act.dataset.act === 'share') actions.share()
      if (act.dataset.act === 'settings') actions.toggleSettings()
    })
    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement
      if (t.dataset.set === 'volume') settings.volume = Number(t.value)
      if (t.dataset.set === 'quality') settings.quality = t.value as QualityChoice
      if (t.dataset.set === 'ghost') settings.ghost = t.checked
      actions.change(settings)
    })
    this.setDevice(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard')
    this.setStage(stage)
    this.refreshBest()
  }

  setStage(stage: StageInfo) {
    this.text('where', stage.title)
    this.text('other', stage.other)
    this.text('otherResult', stage.other)
  }

  private text(name: string, value: string) {
    const e = this.el[name]
    if (this.shown.get(e) === value) return
    this.shown.set(e, value)
    e.textContent = value
  }

  setDevice(d: Device) {
    if (document.body.dataset.device === d) return
    document.body.dataset.device = d
    this.el.hints.innerHTML = hints[d].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.text('cta', callToAction[d])
    this.text('againKey', d === 'keyboard' ? 'R' : d === 'gamepad' ? 'menu' : '')
    this.text('otherKey', d === 'keyboard' ? 'T' : d === 'gamepad' ? 'X' : '')
  }

  refreshBest() {
    const { best, rival } = this.race
    const own = best ? `best ${formatTime(best.ticks)}` : 'first run'
    this.text('best', rival ? `${own}, to beat ${formatTime(rival.ticks)}` : own)
  }

  message(text: string, tone: '' | 'good' | 'bad' = '', seconds = 1.8) {
    const m = this.el.message
    m.textContent = text
    m.className = `message on ${tone}`
    clearTimeout(this.messageTimer)
    this.messageTimer = window.setTimeout(() => (m.className = 'message'), seconds * 1000)
  }

  count(text: string) {
    const c = this.el.count
    c.textContent = text
    // Restart the CSS animation on the same element.
    c.className = 'count'
    void c.offsetWidth
    c.className = `count on ${text === 'go' ? 'go' : ''}`
  }

  gate(delta: number | null, ticks: number) {
    if (delta === null) this.message(formatTime(ticks))
    else this.message(formatDelta(delta), delta <= 0 ? 'good' : 'bad')
  }

  setPhase(phase: Race['phase']) {
    document.body.dataset.phase = phase
    if (phase !== 'finished') this.el.result.hidden = true
  }

  finish({ ticks, best, delta, rival, penalties }: Extract<RaceEvent, { type: 'finish' }>, extra: string[]) {
    const won = rival !== null && rival < 0
    this.text('resultTag', won ? 'challenge won' : best ? (delta === null ? 'first time on the board' : 'new best') : 'finished')
    this.text('resultTime', formatTime(ticks))
    const parts: string[] = []
    if (rival !== null) parts.push(`${formatDelta(rival)} on the challenge`)
    if (delta !== null) parts.push(`${formatDelta(delta)} on your ${best ? 'old best' : 'best'}`)
    if (penalties) parts.push(`includes ${penalties * 5} s of penalties`)
    parts.push(...extra)
    if (!parts.length) parts.push('your ghost will be waiting')
    this.text('resultSub', parts.join(', '))
    this.el.resultTime.dataset.tone = best || won ? 'good' : ''
    this.text('share', 'Challenge a friend')
    this.el.link.hidden = true
    this.el.result.hidden = false
    this.refreshBest()
  }

  /** After sharing: say what happened, or hand over the link when the clipboard is off limits. */
  shared(how: 'copied' | 'sent' | string) {
    if (how === 'copied') return this.text('share', 'Link copied')
    if (how === 'sent') return
    const field = this.el.linkText as HTMLInputElement
    field.value = how
    this.el.link.hidden = false
    field.select()
  }

  toggleSettings(open: boolean) {
    this.el.settings.hidden = !open
  }

  /** Once per frame. ghostIndex: road sample the ghost is at, or null. */
  update(ghostIndex: number | null) {
    const { race } = this
    this.text('time', formatTime(race.clock))
    const v = race.vehicle
    this.text('speed', String(Math.round(Math.hypot(v.forwardSpeed, v.sideSpeed) * 3.6)))
    this.text('gear', v.forwardSpeed < -0.5 ? 'R' : String(v.gear))
    this.el.revs.style.clipPath = `inset(0 ${(100 - (v.rpm / v.cfg.drivetrain.maxRpm) * 100).toFixed(1)}% 0 0)`
    const g = race.gates
    const at = (i: number) => `${(Math.min(1, Math.max(0, (i - g[0]) / (g[g.length - 1] - g[0]))) * 100).toFixed(2)}%`
    this.el.mark.style.left = at(race.roadIndex)
    this.el.ghostMark.hidden = ghostIndex === null
    if (ghostIndex !== null) this.el.ghostMark.style.left = at(ghostIndex)
  }
}
