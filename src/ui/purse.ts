import { thisWeek } from '../daily.ts'
import { EARNED, itemById, rimCoats, type Reason } from '../config/economy.ts'
import type { Entry, Wallet } from '../wallet.ts'

export const reasonNames: Record<Reason, string> = { drift: 'drift', pass: 'near misses', pace: 'pace', clean: 'clean run', daily: 'first run of the day', welcome: 'welcome' }
const fmt = (n: number) => n.toLocaleString('en-GB')
const how: readonly [string, string][] = [
  ['Drift', 'the wider and the further you slide, on road you have not driven yet in that run'],
  ['Near misses', 'close passes on the highway, more with a long chain'],
  ['Pace', 'a finished run, by how close it is to the limit of that road'],
  ['Clean run', 'half the pace again if you hit nothing and never go back'],
]
const line = (e: Entry) => {
  const why = e.why === 'spend' ? 'bought' : e.why === 'refund' ? 'given back' : EARNED.filter((r) => (e.why as Partial<Record<Reason, number>>)[r]).map((r) => reasonNames[r]).join(', ')
  return [`${e.amount > 0 ? '+' : '−'}${fmt(Math.abs(e.amount))}`, e.why === 'spend' ? itemById(e.what)?.name ?? e.what : e.what, why]
}

/** The wallet, opened from the menu: how much, what for, and how to get more. */
export class Purse {
  readonly root = document.createElement('section')
  private wallet: Wallet

  constructor(wallet: Wallet) {
    this.wallet = wallet
    this.root.className = 'panel wallet'
    this.root.hidden = true
    this.root.setAttribute('role', 'dialog')
    this.root.setAttribute('aria-label', 'Apex points')
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) this.close()
    })
  }

  open() {
    const { wallet: w, root } = this
    const { days, got, open } = thisWeek()
    const prize = days[6].coat
    const reasons = EARNED.filter((r) => w.by[r])
    root.innerHTML = `<h2>Apex points</h2>
      <p class="big">${fmt(w.balance)}</p>
      <p class="sub">${w.name ? '<span></span>, earned' : 'Earned'} by driving, never sold. Spend them in the garage.</p>
      ${reasons.length ? `<dl class="numbers">${reasons.map((r) => `<div><dt>${fmt(w.by[r])}</dt><dd>${reasonNames[r]}</dd></div>`).join('')}</dl>` : ''}
      <ol class="week" aria-label="First run of the day">${days.map((d, i) => `<li ${i < got ? 'data-got' : i === got && open ? 'data-next' : ''}><span>${i < got ? 'done' : `day ${d.day}`}</span><b>${d.points}</b>${d.coat ? `<i style="background:${rimCoats[d.coat].color}"></i>` : ''}</li>`).join('')}</ol>
      <p class="sub">${open ? `The first run of today pays ${days[got].points} AP on top.` : 'Today is done. The next one opens tomorrow.'} ${prize ? `Day 7 brings ${prize} rims, which no shop has. ` : ''}Miss a day and nothing is lost.</p>
      <ul class="ledger"></ul>
      <details ${w.entries.length ? '' : 'open'}><summary>How to earn them</summary><dl class="how">${how.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><p class="fine">Points are paid when the run is finished. Standing still and going round in circles pay next to nothing.</p></details>
      <button class="main">Done</button>`
    // Names are typed by people: text nodes only.
    const name = root.querySelector('.sub span')
    if (name) name.textContent = w.name
    root.querySelector('.ledger')!.append(...w.entries.slice(0, 6).map((e) => {
      const li = document.createElement('li')
      for (const text of line(e)) li.append(Object.assign(document.createElement('span'), { textContent: text }))
      return li
    }))
    root.hidden = false
    root.querySelector<HTMLElement>('.main')!.focus({ preventScroll: true })
  }
  /** Says whether there was anything to close. */
  close() {
    const open = !this.root.hidden
    this.root.hidden = true
    return open
  }
}
