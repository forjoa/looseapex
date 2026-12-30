import { explain, type Account } from '../account.ts'
import type { Action } from '../config/events.ts'
import { account as A } from '../config/account.ts'
import { callGuest, loadPlayer } from '../player.ts'
import { cleanName } from '../sim/player-name.ts'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag)
  Object.assign(e, props)
  e.append(...children)
  return e
}
type View = 'me' | 'create' | 'open' | 'name' | 'password'

/** Who is driving, in the settings. A guest has everything but a copy of it elsewhere. */
export class Profile {
  private root: HTMLElement
  private account: Account
  private view: View = 'me'
  private note = ''
  private busy = false
  /** The name is another one, or the progress is: draw or load what shows it. */
  private actions: { named(): void; reload(): void; did(what: Action): void }

  constructor(root: HTMLElement, account: Account, actions: { named(): void; reload(): void; did(what: Action): void }) {
    this.root = root
    this.account = account
    this.actions = actions
    this.draw()
  }

  private show(view: View) {
    this.view = view
    this.note = ''
    this.draw()
    this.root.querySelector('input')?.focus({ preventScroll: true })
  }
  private async run(work: () => Promise<unknown>, done: string) {
    if (this.busy) return
    this.busy = true
    this.note = 'One moment…'
    this.draw(true)
    try {
      await work()
      this.view = 'me'
      this.note = done
    } catch (e) {
      this.note = explain(e)
    }
    this.busy = false
    this.draw(this.view !== 'me')
    this.actions.named()
  }

  private button(text: string, act: () => void, className = 'second') {
    return el('button', { type: 'button', textContent: text, className, onclick: act })
  }
  private field(label: string, name: string, more: object = {}) {
    return el('label', {}, label, el('input', { name, required: true, spellcheck: false, ...more }))
  }
  private form(send: string, fields: Node[], act: (get: (n: string) => string) => void) {
    const f = el('form', { className: 'stack' }, ...fields, el('div', { className: 'two' }, this.button('Back', () => this.show('me')), el('button', { className: 'main', textContent: send })))
    f.addEventListener('submit', (e) => {
      e.preventDefault()
      const data = new FormData(f)
      act((n) => String(data.get(n) ?? ''))
    })
    return f
  }

  /** keep: only the line of text changes, whatever was typed stays. */
  draw(keep = false) {
    const talk = this.root.querySelector('.talk')
    if (keep && talk) return void (talk.textContent = this.note)
    const { account } = this
    const player = loadPlayer()
    const name = this.field('Name', 'name', { maxLength: 16, autocomplete: 'username', value: account.name })
    const secret = this.field(`Password, ${A.shortest} characters or more`, 'password', { type: 'password', minLength: A.shortest, maxLength: A.longest, autocomplete: 'new-password' })
    const status = el('p', { className: 'fine talk', textContent: this.note })
    status.setAttribute('role', 'status')
    const views: Record<View, () => Node[]> = {
      me: () => [
        el('p', { className: 'whoami' }, el('b', { textContent: account.name }), el('span', { textContent: account.on ? 'your account' : 'guest' })),
        el('p', { className: 'fine', textContent: account.on
          ? 'Points, paints, builds and streaks are the same wherever you sign in.'
          : 'Everything you earn stays in this browser. With an account it comes along to any other.' }),
        ...(account.on
          ? [el('div', { className: 'three' }, this.button('Change name', () => this.show('name')), this.button('New password', () => this.show('password')), this.button('Sign out', () => void this.run(async () => { await account.signOut(); this.actions.reload() }, '')))]
          : [el('div', { className: 'three' }, this.button('Create account', () => this.show('create'), 'main'), this.button('Sign in', () => this.show('open')), this.button('Change name', () => this.show('name')))]),
      ],
      create: () => [
        this.form('Create account', [name, secret, el('p', { className: 'fine', textContent: 'Your name, points and best runs are public on the boards. We ask for no e-mail, so nobody can send you a lost password: write it down.' })],
          (get) => void this.run(() => account.create(get('name'), get('password')).then(() => this.actions.did('account')), 'Done. Your progress is safe.')),
      ],
      open: () => {
        const mine = this.field('Name', 'name', { maxLength: 16, autocomplete: 'username' })
        const old = this.field('Password', 'password', { type: 'password', maxLength: A.longest, autocomplete: 'current-password' })
        return [this.form('Sign in', [mine, old, el('p', { className: 'fine', textContent: 'What you earned here as a guest is added to it.' })],
          (get) => void this.run(async () => { await account.signIn(get('name'), get('password')); this.actions.did('sign-in'); this.actions.reload() }, ''))]
      },
      name: () => [this.form('Change name', [name], (get) => {
        // Nobody else has seen a guest's name yet: nothing to ask for.
        if (player) return void this.run(() => account.rename(get('name')), 'That is your name now.')
        const clean = cleanName(get('name'))
        if (clean) callGuest(clean)
        this.note = clean ? '' : explain(new Error('name'))
        if (clean) this.view = 'me'
        this.draw(!clean)
        this.actions.named()
      })],
      password: () => [this.form('Change password', [secret], (get) => void this.run(() => account.password(get('password')), 'Your new password works from now on.'))],
    }
    this.root.replaceChildren(...views[this.view](), status)
  }
}
