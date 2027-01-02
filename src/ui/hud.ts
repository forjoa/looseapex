import { scoring } from '../config/arena.ts'
import { rush } from '../config/highway.ts'
import type { RaceEvent, RacePhase } from '../sim/race.ts'
import type { Run } from '../sim/run.ts'
import { currentNotes, paceNotes, type Note } from '../sim/pace-notes.ts'
import type { Row, Standings, World, Would } from '../board.ts'
import { EARNED } from '../config/economy.ts'
import { guestName } from '../player.ts'
import { sumOf, type Earnings } from '../sim/meter.ts'
import { reasonNames } from './purse.ts'
import { prettyDay } from '../sim/daily.ts'
import type { LookChoice, QualityChoice, Settings } from '../settings.ts'

export type Device = 'keyboard' | 'gamepad' | 'wheel' | 'touch'

export const formatTime = (ticks: number) => {
  const cs = Math.round((ticks * 100) / 60)
  const m = Math.floor(cs / 6000)
  const s = Math.floor(cs / 100) % 60
  return `${m}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`
}
export const formatScore = (n: number) => Math.floor(n).toLocaleString('en-GB')
/** A run in its own currency: points in the arena, time everywhere else. */
export const formatRun = (r: { ticks: number; score?: number }) => (r.score === undefined ? formatTime(r.ticks) : `${formatScore(r.score)} points`)
const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`
const formatPoints = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${formatScore(Math.abs(n))}`
const formatDelta = (ticks: number) => `${ticks > 0 ? '+' : ticks < 0 ? '−' : '±'}${(Math.abs(ticks) / 60).toFixed(2)}`

const hints: Record<Device, [string, string][]> = {
  keyboard: [
    ['W A S D / arrows', 'drive'],
    ['space', 'handbrake'],
    ['C', `last checkpoint`],
    ['F', 'first person or behind'],
    ['R', 'restart'],
  ],
  gamepad: [
    ['stick', 'steer'],
    ['RT / LT', 'gas / brake'],
    ['A', 'handbrake'],
    ['Y', 'last checkpoint'],
    ['menu', 'restart'],
  ],
  wheel: [
    ['wheel, pedals', 'drive'],
    ['your button', 'handbrake, go again'],
    ['paddles', 'next road, next car'],
  ],
  touch: [
    ['left thumb', 'slide to steer'],
    ['right thumb', 'gas, brake, drift'],
  ],
}
const highwayHints: Record<Device, [string, string][]> = {
  keyboard: [
    ['W A S D / arrows', 'drive'],
    ['space', 'boost'],
    ['F', 'first person or behind'],
    ['R', 'restart'],
  ],
  gamepad: [
    ['stick', 'steer'],
    ['RT / LT', 'gas / brake'],
    ['A', 'boost'],
    ['menu', 'restart'],
  ],
  wheel: [
    ['wheel, pedals', 'drive'],
    ['your button', 'boost, go again'],
    ['paddles', 'next road, next car'],
  ],
  touch: [
    ['left thumb', 'slide to steer'],
    ['right thumb', 'boost, brake'],
  ],
}
const cruiseHints: Record<Device, [string, string][]> = {
  keyboard: [
    ['W A S D / arrows', 'drive'],
    ['X', 'hold this speed'],
    ['L', 'music and light'],
    ['B / H / G', 'rain, horn, lamps'],
    ['O', 'photo'],
    ['F', 'first person or behind'],
  ],
  gamepad: [
    ['stick', 'steer'],
    ['RT / LT', 'gas / brake'],
    ['Y', 'back on the road'],
    ['menu', 'settings'],
  ],
  wheel: [['wheel, pedals', 'drive']],
  touch: highwayHints.touch.slice(0, 1).concat([['right thumb', 'gas, brake']]),
}
const shifter: Record<Device, string> = { keyboard: 'Q / E', gamepad: 'LB / RB', wheel: 'paddles', touch: '− / +' }
const callToAction: Record<Device, string> = {
  keyboard: 'press any key to start',
  gamepad: 'pull the trigger to start',
  wheel: 'press the gas to start',
  touch: 'tap to start',
}

const icon = (path: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`

/** An arrow that bends as much as the corner does. */
function noteIcon(n: Note) {
  if (n.kind === 'jump') return icon('M3 17c4 0 6-9 9-9s5 9 9 9M12 3v0')
  if (n.kind === 'mud') return icon('M3 9c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0')
  const s = -n.side
  if (n.grade === 1) return icon(`M${12 - s * 5} 21V10a5 5 0 0 ${s > 0 ? 1 : 0} ${s * 10} 0v8M${12 + s * 1.5} 14.5L${12 + s * 5} 18.5L${12 + s * 8.5} 14.5`)
  const a = [0, 0, 100, 78, 58, 40, 24][n.grade] * (Math.PI / 180)
  const at = (r: number, w: number) => `${(12 - s * 3 + s * Math.sin(w) * r).toFixed(1)} ${(13 - Math.cos(w) * r).toFixed(1)}`
  const [ex, ey] = [12 - s * 3 + s * Math.sin(a) * 10, 13 - Math.cos(a) * 10]
  const barb = (w: number) => `${(ex - s * Math.sin(a + w) * 5).toFixed(1)} ${(ey + Math.cos(a + w) * 5).toFixed(1)}`
  return icon(`M${12 - s * 3} 22V16Q${at(0, 0)} ${ex.toFixed(1)} ${ey.toFixed(1)}M${barb(0.7)}L${ex.toFixed(1)} ${ey.toFixed(1)}L${barb(-0.7)}`)
}
const noteText = (n: Note) => (n.kind !== 'corner' ? n.kind : n.grade === 1 ? 'hairpin' : String(n.grade))

/** The settings, one subject at a time. */
const panes = ['Controls', 'Sound', 'Picture', 'Profile'] as const

/** What the HUD says about where you are. */
export interface StageInfo {
  /** One line under the banner: which stage, which day. */
  title: string
  /** What to do here, one line. */
  goal: string
  /** What the challenge asks for. */
  target?: { ticks: number; score?: number }
}

export interface HudActions {
  restart(): void
  respawn(): void
  toggleSettings(): void
  setUpWheel(): void
  home(): void
  camera(): void
  share(): void
  clip(): void
  toggleBoard(): void
  /** Points of this week, bests set this week, or of all time. */
  since(week: boolean): void
  /** Everybody's points, or one road. */
  world(on: boolean): void
  /** A playlist, as it was pasted. */
  list(text: string): void
  playBoard(): void
  shareBoard(): void
  /** card: from the result, not from the board. */
  post(name: string, card: boolean): void
  race(player: string): void
  leaveBoard(): void
  change(s: Settings): void
}

/** Plain DOM. Text nodes are only touched when their value changes. */
export class Hud {
  readonly root = document.querySelector<HTMLElement>('#ui')!
  private el: Record<string, HTMLElement> = {}
  private shown = new Map<HTMLElement, string>()
  private messageTimer = 0
  private race: Run
  private notes: Note[]
  private calling = ''
  private settings: Settings
  private target: StageInfo['target']

  constructor(race: Run, settings: Settings, stage: StageInfo, actions: HudActions) {
    this.race = race
    this.settings = settings
    this.target = stage.target
    this.notes = race.drift || !race.terrain || race.cruise || race.terrain.wild ? [] : paceNotes(race.terrain.road)
    document.body.classList.toggle('arena', !!race.drift || !race.terrain)
    document.body.classList.toggle('highway', !race.terrain)
    let [bands, ticks] = ['', '']
    if (race.terrain && !race.cruise) {
    const { road } = race.terrain
    const { gates } = race
    const span = gates[gates.length - 1] - gates[0]
    const pct = (i: number) => `${(((i - gates[0]) / span) * 100).toFixed(2)}%`
    for (let i = gates[0], from = i; !race.drift && i <= gates[gates.length - 1]; i++)
      if (road.surface[i] !== road.surface[i + 1] || i === gates[gates.length - 1]) {
        bands += `<b class="${road.surface[i]}" style="left:${pct(from)};width:${(((i - from + 1) / span) * 100).toFixed(2)}%"></b>`
        from = i + 1
      }
    ticks = gates.filter((_, i) => i && i < gates.length - 1 && (!road.lap && !race.terrain!.circuit || road.sectors.includes(i))).map((g) => `<u style="left:${pct(g)}"></u>`).join('')
    }

    this.root.innerHTML = `
      <div class="strip" aria-hidden="true">${bands}${ticks}<i class="mark ghost" data-el="ghostMark"></i><i class="mark" data-el="mark"></i></div>
      <div class="score"><span data-el="score">0</span><em data-el="multiplier"></em><div class="grace"><i data-el="grace"></i></div></div>
      <div class="clock"><span class="time" data-el="time">0:00.00</span><span class="best" data-el="best"></span></div>
      <div class="buttons">
        <button data-act="respawn" title="Back to last checkpoint (C)">${icon('M5 4v16M5 5h12l-3 4 3 4H5')}<span class="sr">Back to last checkpoint</span></button>
        <button data-act="restart" title="Restart (R)">${icon('M4 12a8 8 0 1 0 3-6.2M4 4v5h5')}<span class="sr">Restart</span></button>
        <button data-act="board" title="Leaderboard (L)">${icon('M5 20v-7h4v7M10 20V5h4v15M15 20v-10h4v10M3 20h18')}<span class="sr">Leaderboard</span></button>
        ${race.terrain && race.cruise ? `<button data-act="steady" title="Hold this speed (X)">${icon('M4 18a9 9 0 1 1 16 0M12 15l4-5')}<span class="sr">Hold this speed</span></button>
        <button data-act="rain" title="Rain (B)">${icon('M7 15a4 4 0 0 1 0-8 5 5 0 0 1 9.5-1A4.5 4.5 0 0 1 17 15M8 18l-1 3M13 17l-1 4M17 18l-1 3')}<span class="sr">Rain</span></button>
        <button data-act="tape" title="Music and light (L)">${icon('M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0M19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0')}<span class="sr">Music and light</span></button>` : ''}
        <button data-act="camera" title="First person or from behind (F)">${icon('M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12M12 9.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 0 0 0-5.6')}<span class="sr">Change view</span></button>
        <button data-act="settings" title="Settings (Esc)">${icon('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5')}<span class="sr">Settings</span></button>
      </div>
      <div class="earning" data-el="earning" aria-hidden="true"></div>
      <div class="note-call" data-el="call" aria-hidden="true"></div>
      <div class="message" data-el="message" role="status"></div>
      <div class="count" data-el="count"></div>
      <p class="goal" data-el="goal"></p>
      <div class="speed"><span data-el="speed">0</span><small>km/h</small><em data-el="gear">1</em><div class="revs"><i data-el="revs"></i></div></div>
      <div class="intro" data-el="intro">
        <p class="where" data-el="where"></p>
        <p class="todo" data-el="todo"></p>
        <p class="cta" data-el="cta"></p>
        <button class="menu" data-act="home">Menu <kbd data-el="menuKey"></kbd></button>
      </div>
      <dl class="hints" data-el="hints"></dl>
      <section class="panel result" data-el="result" hidden>
        <p class="tag" data-el="resultTag"></p>
        <p class="big" data-el="resultTime"></p>
        <p class="sub" data-el="resultSub"></p>
        <div data-el="extra"></div>
        <form class="claim" data-el="claim" hidden>
          <p role="status"><b data-el="claimPlace"></b><span data-el="claimNext"></span></p>
          <div data-el="claimName"><input name="name" aria-label="Your name on the board" maxlength="16" autocomplete="nickname" spellcheck="false" required /><button>Post it</button></div>
          <p class="fine" data-el="claimNote"></p>
        </form>
        <p class="earned" data-el="earned" hidden></p>
        <button class="main" data-act="restart">Go again <kbd data-el="againKey">R</kbd></button>
        <div class="row">
          <button class="second" data-act="clip">Export clip</button>
          <button class="second" data-act="share" data-el="share">Challenge a friend</button>
          <button class="second" data-act="board" data-el="toBoard">Leaderboard</button>
          <button class="second" data-act="home">Menu</button>
        </div>
        <label class="link" data-el="link" hidden>Copy this link <input readonly data-el="linkText" /></label>
      </section>
      <section class="panel board" data-el="board" hidden>
        <div class="picker which" data-el="which" role="group" aria-label="Which board"><button data-act="world">Everyone</button><button data-act="road" data-el="roadTab"></button></div>
        <h2 data-el="boardTitle"></h2>
        <div class="picker" data-el="since" role="group" aria-label="Since when"><button data-act="fresh">This week</button><button data-act="ever">All time</button></div>
        <p class="note" data-el="boardNote" role="status"></p>
        <ol data-el="rows"></ol>
        <form data-el="post" hidden>
          <label>Your name on the board <input name="name" maxlength="16" autocomplete="nickname" spellcheck="false" required /></label>
          <button class="main">Post my run</button>
          <p class="fine">The name and the run become public. Later bests post themselves.</p>
        </form>
        <button class="main" data-act="playBoard" data-el="playBoard">Play</button>
        <div class="row">
          <button class="second" data-act="shareBoard" data-el="shareBoard">Share this board</button>
          <button class="second" data-act="board">Close</button>
        </div>
        <label class="link" data-el="boardLink" hidden>Copy this link <input readonly /></label>
      </section>
      <section class="panel settings" data-el="settings" hidden>
        <h2>Settings</h2>
        <div class="picker" role="tablist" aria-label="Settings">${panes.map((p) => `<button role="tab" data-pane="${p}" aria-controls="pane-${p}">${p}</button>`).join('')}</div>
        <div class="pane" id="pane-Controls" role="tabpanel">
          <dl class="keys" data-el="keys"></dl>
          <label>Gears
            <select data-set="manual"><option value="">automatic</option><option value="1" ${settings.manual ? 'selected' : ''}>manual</option></select>
          </label>
          <button class="second" data-act="wheel" data-el="wheel" hidden></button>
        </div>
        <div class="pane" id="pane-Sound" role="tabpanel">
          <label>Everything <input type="range" min="0" max="1" step="0.05" data-set="volume" value="${settings.volume}" /></label>
          <label>Engine <input type="range" min="0" max="1" step="0.05" data-set="engine" value="${settings.engine}" /></label>
          <label>Tyres and wind <input type="range" min="0" max="1" step="0.05" data-set="effects" value="${settings.effects}" /></label>
          <label>Music <input type="range" min="0" max="1" step="0.05" data-set="tune" value="${settings.tune}" /></label>
          <form data-el="list"><label>Your own, from YouTube <input name="list" placeholder="paste the link of a playlist" autocomplete="off" spellcheck="false" /></label><button class="second">Play</button></form>
          <p class="fine" data-el="listNote" role="status">It plays in every mode, and the video can be hidden.</p>
        </div>
        <div class="pane" id="pane-Picture" role="tabpanel">
          <label>Quality
            <select data-set="quality">${(['auto', 'low', 'medium', 'high'] as QualityChoice[]).map((q) => `<option ${q === settings.quality ? 'selected' : ''}>${q}</option>`).join('')}</select>
          </label>
          <label>Light
            <select data-set="look">${(['cozy', 'classic'] as LookChoice[]).map((l) => `<option ${l === settings.look ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </label>
          <label>Ghost of your best run <input type="checkbox" data-set="ghost" ${settings.ghost ? 'checked' : ''} /></label>
          <label>Corner notes <input type="checkbox" data-set="notes" ${settings.notes ? 'checked' : ''} /></label>
        </div>
        <div class="pane" id="pane-Profile" role="tabpanel">
          <div data-el="profile"></div>
          <label>Count my visits, without a name <input type="checkbox" data-set="counted" ${settings.counted ? 'checked' : ''} /></label>
          <div class="danger" data-el="danger" hidden>
            <p>Danger zone</p>
            <button data-act="leave" data-el="leave">Remove my runs from the boards</button>
            <div data-el="sure" hidden><p>Every run, your global points, your leagues and your account go, for good.</p><button data-act="stay">Keep them</button><button data-act="leaveNow">Remove them</button></div>
          </div>
        </div>
        <button class="second" data-act="clip" data-el="clip" hidden>Export clip of this run</button>
        <div class="row"><button class="second" data-act="home">Main menu</button><button class="main" data-act="settings">Done</button></div>
      </section>`
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-el]')) this.el[e.dataset.el!] = e

    this.root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
      const pane = (e.target as HTMLElement).closest<HTMLElement>('[data-pane]')?.dataset.pane
      if (pane) this.openPane(pane)
      if (!act) return
      // Leave no focused button behind: space is the handbrake, not a second click.
      act.blur()
      if (act.dataset.act === 'restart') actions.restart()
      if (act.dataset.act === 'respawn') actions.respawn()
      if (act.dataset.act === 'home') actions.home()
      if (act.dataset.act === 'camera') actions.camera()
      if (act.dataset.act === 'share') actions.share()
      if (act.dataset.act === 'clip') actions.clip()
      if (act.dataset.act === 'board') actions.toggleBoard()
      if (act.dataset.act === 'ever') actions.since(false)
      if (act.dataset.act === 'fresh') actions.since(true)
      if (act.dataset.act === 'playBoard') actions.playBoard()
      if (act.dataset.act === 'shareBoard') actions.shareBoard()
      if (act.dataset.act === 'race') actions.race(act.dataset.to!)
      if (act.dataset.act === 'world') actions.world(true)
      if (act.dataset.act === 'road') actions.world(false)
      if (act.dataset.act === 'leave' || act.dataset.act === 'stay') this.ask(act.dataset.act === 'leave')
      if (act.dataset.act === 'leaveNow') {
        this.ask(false)
        actions.leaveBoard()
      }
      if (act.dataset.act === 'settings') actions.toggleSettings()
      if (act.dataset.act === 'wheel') actions.setUpWheel()
    })
    this.el.post.addEventListener('submit', (e) => {
      e.preventDefault()
      const field = this.el.post.querySelector('input')!
      field.blur()
      actions.post(field.value, false)
    })
    this.el.claim.addEventListener('submit', (e) => {
      e.preventDefault()
      // It came up under a finger that was on its way to another button.
      if (performance.now() - this.claimedAt < 700) return
      const field = this.el.claim.querySelector('input')!
      field.blur()
      actions.post(field.value, true)
    })
    this.el.list.addEventListener('submit', (e) => {
      e.preventDefault()
      const field = this.el.list.querySelector('input')!
      field.blur()
      actions.list(field.value)
    })
    this.openPane('Controls')
    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement
      if (!t.dataset.set) return
      if (t.dataset.set === 'volume') settings.volume = Number(t.value)
      if (t.dataset.set === 'engine') settings.engine = Number(t.value)
      if (t.dataset.set === 'effects') settings.effects = Number(t.value)
      if (t.dataset.set === 'look') settings.look = t.value as LookChoice
      if (t.dataset.set === 'quality') settings.quality = t.value as QualityChoice
      if (t.dataset.set === 'ghost') settings.ghost = t.checked
      if (t.dataset.set === 'notes') settings.notes = t.checked
      if (t.dataset.set === 'counted') settings.counted = t.checked
      if (t.dataset.set === 'manual') settings.manual = !!t.value
      if (t.dataset.set === 'tune') settings.tune = Number(t.value)
      actions.change(settings)
    })
    this.setDevice(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard')
    this.setStage(stage)
    this.refreshBest()
  }

  setStage(stage: StageInfo) {
    this.text('where', stage.title)
    this.text('goal', stage.goal)
    this.text('todo', stage.goal)
  }

  /** Where the profile draws itself. */
  get profile() {
    return this.el.profile
  }
  openPane(name: string) {
    for (const p of this.root.querySelectorAll<HTMLElement>('.pane')) p.hidden = p.id !== `pane-${name}`
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-pane]')) b.setAttribute('aria-selected', String(b.dataset.pane === name))
    this.ask(false)
  }
  /** Nothing is taken away on the first tap. */
  private ask(sure: boolean) {
    this.el.sure.hidden = !sure
    this.el.leave.hidden = sure
  }
  listNote(text: string) {
    this.text('listNote', text)
  }

  private text(name: string, value: string) {
    const e = this.el[name]
    if (this.shown.get(e) === value) return
    this.shown.set(e, value)
    e.textContent = value
  }

  setDevice(d: Device, again = false) {
    if (document.body.dataset.device === d && !again) return
    document.body.dataset.device = d
    const drift = this.race.drift
    const { race } = this
    const list = race.terrain && race.cruise ? [...cruiseHints[d]] : this.race.terrain ? hints[d].map(([k, v]) => [k, drift ? v.replace('last checkpoint', 'back to the start') : v]) : [...highwayHints[d]]
    if (this.settings.manual && shifter[d]) list.splice(-1, 0, [shifter[d], 'gears'])
    this.el.hints.innerHTML = this.el.keys.innerHTML = list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.text('cta', callToAction[d])
    this.text('againKey', d === 'keyboard' ? 'R' : d === 'gamepad' ? 'menu' : '')
    this.text('menuKey', d === 'keyboard' ? 'M' : d === 'gamepad' ? 'X' : '')
  }

  refreshBest() {
    const { best, rival } = this.race
    const own = best ? `best ${formatRun(best)}` : 'first run'
    this.text('best', this.target && !rival ? `${best ? own : 'no run yet'}, target ${formatRun(this.target)}` : rival ? `${own}, to beat ${formatRun(rival)}` : own)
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

  gate(delta: number | null, ticks: number, index: number) {
    const circuit = this.race.terrain?.circuit
    if (circuit) {
      // Where you stand at every corner, quietly. Sectors are said out loud.
      if (delta !== null) this.text('best', `${formatDelta(delta)} so far`)
      const { sectors } = this.race.terrain!.road
      if (!sectors.includes(index)) return
      return this.message(`sector ${sectors.indexOf(index) + 1}  ${delta === null ? formatTime(ticks) : formatDelta(delta)}`, delta === null ? '' : delta <= 0 ? 'good' : 'bad')
    }
    if (delta === null) this.message(formatTime(ticks))
    else this.message(formatDelta(delta), delta <= 0 ? 'good' : 'bad')
  }

  /** How long each sector took, on circuits. */
  sectors(splits: readonly number[], ticks: number) {
    const { sectors } = this.race.terrain!.road
    const ends = sectors.map((i) => splits[i - 1] ?? ticks)
    return `sectors ${ends.map((t, i) => ((t - (ends[i - 1] ?? 0)) / 60).toFixed(2)).join(' / ')}`
  }

  setPhase(phase: RacePhase) {
    document.body.dataset.phase = phase
    if (phase !== 'finished') this.el.result.hidden = true
    if (phase === 'countdown') this.el.board.hidden = true
  }

  finish({ ticks, score, best, delta, rival, penalties }: Extract<RaceEvent, { type: 'finish' }>, extra: string[], more = '') {
    const { target } = this
    const over = !target ? null : score === undefined ? ticks - target.ticks : score - target.score!
    const met = over !== null && (score === undefined ? over <= 0 : over >= 0)
    const won = rival !== null && (score === undefined ? rival < 0 : rival > 0)
    const difference = score === undefined ? formatDelta : formatPoints
    this.text('resultTag', won ? 'challenge won' : met ? 'target met' : over !== null ? 'not yet' : best ? (delta === null ? 'first time on the board' : 'new best') : 'finished')
    this.text('resultTime', score === undefined ? formatTime(ticks) : formatScore(score))
    const parts: string[] = []
    if (over !== null) parts.push(`${difference(over)} on the target`)
    if (rival !== null) parts.push(`${difference(rival)} on the challenge`)
    if (delta !== null) parts.push(`${difference(delta)} on your ${best ? 'old best' : 'best'}`)
    if (penalties && score === undefined) parts.push(`includes ${penalties * 5} s of penalties`)
    parts.push(...extra)
    if (!parts.length && this.race.terrain) parts.push('your ghost will be waiting')
    this.el.extra.innerHTML = more
    this.el.claim.hidden = true
    this.text('resultSub', parts.join(', '))
    this.el.resultTime.dataset.tone = (over === null ? best : met) || won ? 'good' : ''
    this.text('share', 'Challenge a friend')
    this.text('toBoard', 'Leaderboard')
    this.el.link.hidden = true
    this.el.result.hidden = false
    this.refreshBest()
  }

  /** Points on the way in, while driving. They are only paid out at the finish. */
  earning(n: number) {
    this.text('earning', n ? `+${formatScore(n)} AP` : '')
  }
  /** Points paid in for the run just finished. */
  banked(e: Earnings, balance: number, daily = '') {
    const all = sumOf(e)
    this.el.earned.hidden = !all
    this.el.earned.innerHTML = `<b>+${formatScore(all)} AP</b> ${EARNED.filter((r) => e[r]).map((r) => `${reasonNames[r]} ${formatScore(e[r]!)}`).join(', ')}<span>${formatScore(balance)} in the wallet<i></i></span>${daily ? `<strong>${daily}</strong>` : ''}`
    this.earning(all)
  }

  /** What became of the run on the global board and in the leagues. */
  counted(now: boolean) {
    const i = this.el.earned.querySelector('i')
    if (i) i.textContent = now ? ', counted on the global board' : ', waiting to be counted on the global board'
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

  get boardOpen() {
    return !this.el.board.hidden
  }

  /** road: null where there is only the board of everyone. week: null where a board does not last longer anyway. play: offer to drive there, from the menu. */
  openBoard(open: boolean, title = '', { world = false, road = null as string | null, week = null as boolean | null, play = false } = {}) {
    this.el.board.hidden = !open
    if (!open) return
    this.text('boardTitle', title)
    this.text('shareBoard', 'Share this board')
    this.text('roadTab', road ?? '')
    this.el.which.hidden = road === null
    this.el.which.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(!i === world)))
    this.el.boardLink.hidden = true
    this.el.playBoard.hidden = !play || world
    this.el.shareBoard.hidden = world
    this.el.since.hidden = week === null
    this.el.since.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(!i === week)))
  }

  sharedBoard(how: 'copied' | 'sent' | string) {
    if (how === 'copied') return this.text('shareBoard', 'Link copied')
    if (how === 'sent') return
    const field = this.el.boardLink.querySelector('input')!
    field.value = how
    this.el.boardLink.hidden = false
    field.select()
  }

  /** canPost: there is a run worth posting and no name to post it under yet. */
  showBoard(note: string, s: Standings | null, me: string, canPost: boolean) {
    // Everybody has a name already: it is there to be kept or changed.
    const field = this.el.post.querySelector('input')!
    if (canPost && this.el.post.hidden && !field.value) field.value = guestName()
    this.text('boardNote', note)
    this.el.boardNote.hidden = !note
    this.el.post.hidden = !canPost
    // Names come from strangers: text nodes only.
    const row = (r: Row, old = false) => {
      const li = document.createElement('li')
      const b = document.createElement(old ? 'div' : 'button')
      if (!old) {
        Object.assign(b.dataset, { act: 'race', to: r.player })
        b.title = `Race ${r.name}`
      }
      if (r.player === me) li.className = 'me'
      for (const [name, text] of [['place', String(r.place)], ['who', r.name], ['with', r.day ? `${r.car}, ${prettyDay(r.day)}` : r.car], ['run', r.score === null ? formatTime(r.ticks) : formatScore(r.score)]]) {
        const span = document.createElement('span')
        span.className = name
        span.textContent = text
        b.append(span)
      }
      li.append(b)
      return li
    }
    const before = s?.before ?? []
    const line = document.createElement('li')
    line.className = 'before'
    line.textContent = 'Before the last change to the handling'
    this.el.rows.replaceChildren(...(s?.rows ?? []).map((r) => row(r)), ...(before.length ? [line, ...before.map((r) => row(r, true))] : []))
  }

  /** Everybody's points, from all driving. */
  showWorld(note: string, w: World | null, me: string) {
    this.text('boardNote', note)
    this.el.boardNote.hidden = !note
    this.el.post.hidden = true
    this.el.rows.replaceChildren(...(w?.rows ?? []).map((r) => {
      const li = document.createElement('li')
      if (r.player === me) li.className = 'me'
      const line = document.createElement('div')
      for (const [name, text] of [['place', String(r.place)], ['who', r.name], ['with', `${formatScore(r.runs)} ${r.runs === 1 ? 'run' : 'runs'}`], ['run', `${formatScore(r.points)} AP`]]) {
        const span = document.createElement('span')
        span.className = name
        span.textContent = text
        line.append(span)
      }
      li.append(line)
      return li
    }))
  }

  private claimedAt = 0
  /** On the result: the place the best run would take, or has, and the next one to beat. name: to post it under, null once it is up. */
  claim({ place, total, above }: Would, name: string | null, fresh: boolean) {
    const of = total === 1 ? 'the first on this board' : `${ordinal(place)} of ${total}`
    this.text('claimPlace', name === null ? `You are ${of}` : fresh ? `You would be ${of}` : `Your best would be ${of}`)
    // Names come from strangers: text nodes only.
    this.text('claimNext', above ? `Next to beat: ${above.name}, ${above.score === null ? formatTime(above.ticks) : formatScore(above.score)}` : total > 1 ? 'Nobody is ahead of you' : '')
    const field = this.el.claim.querySelector('input')!
    if (name !== null && !field.value) field.value = name
    this.el.claimName.hidden = name === null
    this.claiming(name === null ? '' : 'The name and the run become public. Later bests post themselves.')
    if (this.el.claim.hidden) this.claimedAt = performance.now()
    this.el.claim.hidden = false
  }
  /** What is happening to it. */
  claiming(text: string) {
    this.text('claimNote', text)
    this.el.claimNote.hidden = !text
  }

  /** On the result: where the run landed. */
  placed(text: string) {
    this.text('toBoard', text)
  }

  canLeave(yes: boolean) {
    this.el.danger.hidden = !yes
  }

  /** What is plugged in, if anything, and whether it has been set up. */
  offerWheel(name: string | null, known: boolean) {
    this.el.wheel.hidden = !name
    if (name) this.text('wheel', known ? `Steering wheel: ${name}` : `Use ${name} as a steering wheel`)
  }

  toggleSettings(open: boolean) {
    this.el.settings.hidden = !open
    // Nothing driven yet, nothing to film.
    this.el.clip.hidden = this.race.phase === 'waiting' || !this.race.soFar()
  }

  /** The co-driver. Redrawn only when there is something new to say. */
  private call() {
    const { race } = this
    if (!race.terrain) return
    const now = this.settings.notes && race.phase === 'racing' ? currentNotes(this.notes, race.roadIndex, race.vehicle.forwardSpeed) : []
    const key = now.map((n) => n.from).join()
    if (key === this.calling) return
    this.calling = key
    this.el.call.innerHTML = now.map((n) => `<span data-grade="${n.grade}">${noteIcon(n)}<b>${noteText(n)}</b>${n.extra && `<i>${n.extra}</i>`}</span>`).join('')
  }

  private shownAt = 0
  /** Once per frame. ghostIndex: road sample the ghost is at, or null. */
  update(ghostIndex: number | null) {
    const { race } = this
    // Every change makes the browser lay out text again: 30 times a second is plenty.
    const now = performance.now()
    if (race.phase === 'racing' && now - this.shownAt < 30) return
    this.shownAt = now
    this.text('time', race.terrain ? formatTime(race.drift ? Math.max(0, race.limit - race.clock) : race.clock) : `${(race.distance / 1000).toFixed(race.distance < 10_000 ? 2 : 1)} km`)
    const v = race.vehicle
    this.text('speed', String(Math.round(Math.hypot(v.forwardSpeed, v.sideSpeed) * 3.6)))
    const revs = v.rpm / v.cfg.drivetrain.maxRpm
    this.text('gear', v.manual ? (['R', 'N'][v.gear + 1] ?? String(v.gear)) : v.forwardSpeed < -0.5 ? 'R' : String(v.gear))
    const light = v.manual && v.gear < v.cfg.drivetrain.gears.length && revs > 0.9 ? 'now' : ''
    if (this.el.gear.dataset.shift !== light) this.el.gear.dataset.shift = light
    this.el.revs.style.clipPath = `inset(0 ${(100 - Math.min(1, revs) * 100).toFixed(1)}% 0 0)`
    if (race.drift) {
      const { drift } = race
      this.text('score', formatScore(drift.points))
      this.text('multiplier', drift.chain > 0 ? `x${drift.multiplier}` : '')
      this.el.grace.style.width = `${((drift.grace / scoring.grace) * 100).toFixed(0)}%`
      this.el.score.parentElement!.dataset.live = drift.inside && drift.sliding ? 'double' : drift.sliding ? 'on' : ''
      this.el.time.dataset.low = String(race.phase === 'racing' && race.limit - race.clock < 600)
      return
    }
    if (!race.terrain) {
      this.text('score', formatScore(race.points))
      this.text('multiplier', race.multiplier > 1 ? `x${race.multiplier}` : '')
      this.el.grace.style.width = `${race.chain > 0 ? Math.min(100, (race.grace / rush.hold) * 100).toFixed(0) : 0}%`
      const live = race.boosting ? 'double' : race.chain > 0 ? 'on' : ''
      if (this.el.score.parentElement!.dataset.live !== live) this.el.score.parentElement!.dataset.live = live
      return
    }
    if (race.cruise) return
    const g = race.gates
    const at = (i: number) => `${(Math.min(1, Math.max(0, (i - g[0]) / (g[g.length - 1] - g[0]))) * 100).toFixed(2)}%`
    this.el.mark.style.left = at(race.roadIndex)
    this.call()
    this.el.ghostMark.hidden = ghostIndex === null
    if (ghostIndex !== null) this.el.ghostMark.style.left = at(ghostIndex)
  }
}
