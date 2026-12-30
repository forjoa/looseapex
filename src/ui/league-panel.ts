import { carById } from '../config/cars.ts'
import type { Action } from '../config/events.ts'
import { cleanCode, league as L } from '../config/league.ts'
import { allStages } from '../config/stages.ts'
import { explain, type Invitation, type League, type Leagues } from '../league.ts'
import { boardOf, isTuned } from '../sim/board-id.ts'
import { formatScore, formatTime } from './hud.ts'
import './league.css'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag)
  Object.assign(e, props)
  e.append(...children)
  return e
}
const button = (text: string, act: () => void, className = 'second') => el('button', { type: 'button', textContent: text, className, onclick: act })
/** What a board is called. The roads of the day come first. */
const roads = new Map(allStages.map((s) => [boardOf(s), s.name.replace(/^the /, '')]))
const nameOf = (board: string): string => (isTuned(board) ? `${nameOf(board.slice(0, -1))}, open class` : board.startsWith('dare-') ? 'the challenge' : board.startsWith('day-') ? 'road of the week' : board.startsWith('rush-') ? 'rush hour' : roads.get(board) ?? board)
const carName = (id: string) => carById(id)?.name.replace(/^the /, '') ?? id

/** Friends: make a league, join one, and see who is ahead. Fetched when it is first opened. */
export class LeaguePanel {
  readonly root = el('section', { className: 'panel league' })
  private leagues: Leagues
  private invited: string | null
  private invitation: Invitation | null = null
  /** Which league is on screen, or the form for another one. */
  private at = 0
  private adding = false
  private tracks = false
  private note = ''
  private sure = ''
  private onJoined: () => void
  private url: (code: string) => string
  private did: (what: Action) => void

  constructor(parent: HTMLElement, leagues: Leagues, invited: string | null, url: (code: string) => string, onJoined: () => void, did: (what: Action) => void) {
    this.did = did
    this.leagues = leagues
    this.invited = invited
    this.url = url
    this.onJoined = onJoined
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-label', 'Friends league')
    parent.append(this.root)
  }

  get isOpen() {
    return !this.root.hidden
  }
  open() {
    this.root.hidden = false
    this.leagues.onChange = () => this.isOpen && this.draw()
    const mine = this.leagues.list.findIndex((l) => l.code === this.invited)
    if (mine >= 0) {
      this.at = mine
      this.invited = null
    }
    this.note = ''
    this.draw()
    if (this.invited) {
      const code = this.invited
      this.leagues.look(code).then((i) => (this.invitation = i), (e) => {
        this.note = explain(e)
        if ((e as Error).message === 'no league') this.invited = null
      }).finally(() => this.draw())
    }
    if (this.leagues.name) this.leagues.refresh().then(() => (this.note = ''), (e) => (this.note = explain(e))).finally(() => this.draw())
  }
  /** Says whether there was anything to close. */
  close() {
    const open = this.isOpen
    this.root.hidden = true
    return open
  }

  /** Something that asks the server: no second tap meanwhile, and a word if it fails. */
  private async run(work: () => Promise<void>, done: () => void = () => {}) {
    this.root.toggleAttribute('data-busy', true)
    this.note = ''
    try {
      await work()
      done()
    } catch (e) {
      this.note = explain(e)
    }
    this.root.toggleAttribute('data-busy', false)
    this.draw()
  }

  private draw() {
    // Whoever is typing keeps their words: a late answer must not wipe the form.
    const typing = this.root.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text'
    if (typing && !this.root.hasAttribute('data-busy') && this.root.querySelector('form')) {
      this.root.querySelector('.note')!.textContent = this.word()
      return
    }
    const { list } = this.leagues
    this.at = Math.min(this.at, Math.max(0, list.length - 1))
    const body = this.invited ? this.invite(this.invited) : !list.length || this.adding ? this.forms() : this.table(list[this.at])
    // What was typed survives an answer.
    const words = [...this.root.querySelectorAll<HTMLInputElement>('form input[type=text]')].map((i) => [i.name, i.value])
    this.root.replaceChildren(...body, button('Done', () => this.close(), this.invited || !list.length || this.adding ? 'second' : 'main'))
    for (const [name, value] of words) {
      const i = this.root.querySelector<HTMLInputElement>(`form input[name=${name}]`)
      if (i && value) i.value = value
    }
  }
  private word() {
    const { waiting } = this.leagues
    return [this.note, waiting ? `${waiting} ${waiting === 1 ? 'run waits' : 'runs wait'} to be counted.` : ''].filter(Boolean).join(' ')
  }
  private get talk() {
    const p = el('p', { className: 'note', textContent: this.word() })
    p.setAttribute('role', 'status')
    return p
  }
  private nickname() {
    return el('label', {}, 'Your nickname', el('input', { type: 'text', name: 'nick', maxLength: 16, required: true, autocomplete: 'nickname', spellcheck: false, value: this.leagues.name }))
  }
  private form(children: Node[], submit: (get: (name: string) => string) => void) {
    const f = el('form', {}, ...children)
    f.addEventListener('submit', (e) => {
      e.preventDefault()
      ;(document.activeElement as HTMLElement | null)?.blur()
      const data = new FormData(f)
      submit((name) => String(data.get(name) ?? ''))
    })
    return f
  }
  private joined(how: Action) {
    this.did(how)
    this.invited = null
    this.adding = false
    this.at = this.leagues.list.length - 1
    this.onJoined()
  }

  private invite(code: string): Node[] {
    const i = this.invitation
    return [
      el('p', { className: 'tag', textContent: 'You are invited' }),
      el('h2', { textContent: i?.name ?? code }),
      el('p', { className: 'sub', textContent: i ? `${i.members} ${i.members === 1 ? 'driver' : 'drivers'}, ${i.weekly ? 'new every Monday' : 'all time'}` : 'Looking for the league…' }),
      this.talk,
      this.form([this.nickname(), el('button', { className: 'main', textContent: 'Join' }), this.fine()], (get) => void this.run(() => this.leagues.join(get('nick'), code), () => this.joined('league-join'))),
    ]
  }
  private fine() {
    return el('p', { className: 'fine', textContent: 'No account. Whoever has the code sees your nickname, points and best times. Runs you finish from now on are sent to be counted.' })
  }

  private forms(): Node[] {
    const any = this.leagues.list.length > 0
    return [
      el('h2', { textContent: any ? 'Another league' : 'Friends league' }),
      el('p', { className: 'sub', textContent: 'A table of your own: points from all driving, and who is fastest on every road.' }),
      this.talk,
      this.form([
        this.nickname(),
        el('label', {}, 'Name of the league', el('input', { type: 'text', name: 'title', maxLength: L.name, required: true, autocomplete: 'off', spellcheck: false })),
        el('label', { className: 'tick' }, el('input', { type: 'checkbox', name: 'weekly', checked: true }), 'Points start again every Monday'),
        el('button', { className: 'main', textContent: 'Create a league' }),
      ], (get) => void this.run(() => this.leagues.create(get('nick'), get('title'), !!get('weekly')), () => this.joined('league-create'))),
      this.form([
        el('label', {}, 'Or join with a code', el('input', { type: 'text', name: 'code', className: 'code', maxLength: 12, required: true, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'ABC234' })),
        el('button', { className: 'second', textContent: 'Join' }),
      ], (get) => {
        const code = cleanCode(get('code'))
        const nick = this.root.querySelector<HTMLInputElement>('[name=nick]')!.value
        void this.run(async () => {
          if (!code) throw new Error('no league')
          await this.leagues.join(nick, code)
        }, () => this.joined('league-join'))
      }),
      this.fine(),
      ...(any ? [button('Back', () => { this.adding = false; this.draw() })] : []),
    ]
  }

  private table(l: League): Node[] {
    const { list, me, at } = this.leagues
    const old = Date.now() - at > 120_000
    const resets = Math.ceil((Date.parse(`${l.since}T00:00:00Z`) + 7 * 86_400_000 - Date.now()) / 86_400_000)
    const pick = (text: string, tracks: boolean) => {
      const b = button(text, () => { this.tracks = tracks; this.draw() }, '')
      b.setAttribute('aria-pressed', String(this.tracks === tracks))
      return b
    }
    const share = button('Invite friends', () => void this.share(l, share), 'main invite')
    const manage = el('details', {}, el('summary', { textContent: 'League settings' }))
    if (l.own) manage.append(button(l.weekly ? 'Count all time instead' : 'Points start again every Monday', () => void this.run(() => this.leagues.setWeekly(l.code, !l.weekly))))
    manage.append(button('Make or join another', () => { this.adding = true; this.draw() }))
    manage.append(button(this.sure === l.code ? 'Sure? Tap again to leave' : 'Leave this league', () => {
      if (this.sure !== l.code) {
        this.sure = l.code
        this.draw()
        this.root.querySelector('details')!.open = true
      } else void this.run(() => this.leagues.leave(l.code))
    }))
    return [
      ...(list.length > 1 ? [el('div', { className: 'picker many' }, ...list.map((x, i) => {
        const b = button(x.name, () => { this.at = i; this.draw() }, '')
        b.setAttribute('aria-pressed', String(x === l))
        return b
      }))] : [el('h2', { textContent: l.name })]),
      el('p', { className: 'sub', textContent: l.weekly ? `This week, ${resets === 1 ? 'last day' : `${resets} days to go`}` : 'All time' }),
      el('div', { className: 'picker' }, pick('Points', false), pick('Roads', true)),
      ...(this.word() || old ? [el('p', { className: 'note', textContent: [this.word(), old && at ? `As of ${new Date(at).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}.` : ''].filter(Boolean).join(' ') })] : []),
      this.tracks ? this.byRoad(l, me) : this.byPoints(l, me),
      share,
      el('p', { className: 'sub codeline' }, 'Code ', el('b', { textContent: l.code })),
      manage,
    ]
  }

  private byPoints(l: League, me: string) {
    return el('ol', {}, ...l.members.map((m, i) => {
      const row = el('li', { className: m.player === me ? 'me' : '' },
        el('span', { className: 'place', textContent: String(i + 1) }), el('span', { className: 'who', textContent: m.name }),
        el('span', { className: 'with', textContent: `${m.runs} ${m.runs === 1 ? 'run' : 'runs'}` }), el('span', { className: 'run', textContent: `${formatScore(m.points)} AP` }))
      if (l.own && m.player !== me) {
        const id = `${l.code} ${m.player}`
        const out = button(this.sure === id ? 'sure?' : '×', () => {
          if (this.sure === id) return void this.run(() => this.leagues.remove(l.code, m.player))
          this.sure = id
          this.draw()
        }, 'out')
        out.title = `Remove ${m.name}`
        row.append(out)
      }
      return row
    }))
  }
  private byRoad(l: League, me: string) {
    const names = new Map(l.members.map((m) => [m.player, m.name]))
    const by = new Map<string, League['bests']>()
    for (const b of l.bests) by.set(b.board, [...(by.get(b.board) ?? []), b])
    if (!by.size) return el('p', { className: 'note', textContent: 'Nobody has finished a road here yet. The first run takes it.' })
    const rows = [...by].sort(([a], [b]) => Number(/^(day|rush|dare)-/.test(b)) - Number(/^(day|rush|dare)-/.test(a)) || nameOf(a).localeCompare(nameOf(b))).map(([board, bests]) => {
      bests.sort((a, b) => (a.score === null ? a.ticks - b.ticks : b.score! - a.score))
      const say = (b: (typeof bests)[number]) => (b.score === null ? formatTime(b.ticks) : formatScore(b.score))
      const mine = bests.findIndex((b) => b.player === me)
      const li = el('li', { className: mine === 0 ? 'me' : '' },
        el('span', { className: 'who road', textContent: nameOf(board) }),
        el('span', { className: 'with', textContent: `${names.get(bests[0].player) ?? ''}, ${carName(bests[0].car)}` }),
        el('span', { className: 'run', textContent: say(bests[0]) }))
      if (mine > 0) li.append(el('span', { className: 'mine', textContent: `you: ${mine + 1}, ${say(bests[mine])}` }))
      return li
    })
    return el('ol', { className: 'roads' }, ...rows)
  }

  private async share(l: League, b: HTMLButtonElement) {
    this.did('share-league')
    const url = this.url(l.code)
    const text = `Join my league "${l.name}" on looseapex. Code ${l.code}`
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ title: 'looseapex', text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        b.textContent = 'Link copied'
      }
    } catch (e) {
      // Closing the share sheet is an answer, not a failure.
      if ((e as Error).name === 'AbortError') return
      const field = el('input', { type: 'text', readOnly: true, value: url })
      b.after(el('label', { className: 'link' }, 'Copy this link', field))
      field.select()
    }
  }
}
