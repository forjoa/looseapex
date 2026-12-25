import { rush, medalFor, type Medal } from '../config/highway.ts'
import type { Feats } from '../feats.ts'
import type { Highway } from '../sim/highway.ts'

const fmt = (n: number) => Math.floor(n).toLocaleString('en-GB')
const names: Record<string, string> = { close: 'close', razor: 'razor', threaded: 'threaded' }

/** The words that fly past with the cars, the boost tank and the goals. */
export class ArcadeHud {
  private pops: HTMLElement[]
  private next = 0
  private tank: HTMLElement
  private feats: HTMLElement
  private shown = -1
  private police: HTMLElement
  private fine: HTMLElement

  constructor(root: HTMLElement) {
    const box = document.createElement('div')
    box.className = 'arcade'
    box.innerHTML = `
      <div class="police" hidden><i></i><i></i><p role="alert"><b>police!</b><span>get off the hard shoulder</span><em aria-hidden="true"></em></p></div>
      <div class="pops" aria-hidden="true">${'<p><b></b><span></span></p>'.repeat(5)}</div>
      <div class="tank" aria-hidden="true"><span>boost</span><div><i></i></div></div>
      <ul class="feats"></ul>`
    root.prepend(box)
    this.pops = [...box.querySelectorAll<HTMLElement>('.pops p')]
    this.tank = box.querySelector('.tank')!
    this.feats = box.querySelector('.feats')!
    this.police = box.querySelector('.police')!
    this.fine = box.querySelector('.police em')!
  }

  /** side: +1 left. */
  pop(how: string, points: number, side: number) {
    const p = this.pops[this.next++ % this.pops.length]
    p.className = ''
    p.firstElementChild!.textContent = `+${fmt(points)}`
    p.lastElementChild!.textContent = names[how] ?? how
    void p.offsetWidth
    p.className = `on ${how} ${side > 0 ? 'left' : 'right'}`
  }

  goals(f: Feats) {
    this.feats.replaceChildren(...f.open.map((x) => Object.assign(document.createElement('li'), { textContent: x.text })))
  }

  update(run: Highway) {
    const level = Math.round(run.boost * 50) / 50
    if (level !== this.shown) (this.tank.querySelector('i')!.style.transform = `scaleX(${level})`), (this.shown = level)
    const state = run.boosting ? 'on' : level >= 0.98 ? 'full' : ''
    if (this.tank.dataset.state !== state) this.tank.dataset.state = state
    const chased = run.police && run.phase === 'racing'
    if (this.police.hidden === chased) {
      this.police.hidden = !chased
      document.body.classList.toggle('chased', chased)
    }
    if (!chased) return
    const text = `−${fmt(run.fined)} points`
    if (this.fine.textContent !== text) this.fine.textContent = text
  }

  /** The result's own lines: medal, the way to the next one, and what the run was made of. */
  static summary(run: Highway, met: string[], open: string[]) {
    const score = Math.floor(run.points)
    const medal = medalFor(score)
    const next = (Object.entries(rush.medals) as [Medal, number][]).find(([, need]) => score < need)
    const from = medal ? rush.medals[medal] : 0
    const part = next ? Math.min(1, (score - from) / (next[1] - from)) : 1
    return `
      <div class="medal" data-medal="${medal ?? 'none'}"><b>${medal ?? 'no medal yet'}</b><div><i style="width:${(part * 100).toFixed(0)}%"></i></div><span>${next ? `${next[0]} at ${fmt(next[1])}` : 'nothing left above you'}</span></div>
      <dl class="numbers"><div><dt>${(run.distance / 1000).toFixed(1)} km</dt><dd>distance</dd></div><div><dt>${Math.round(run.topSpeed * 3.6)}</dt><dd>top km/h</dd></div><div><dt>${run.passes}</dt><dd>close passes</dd></div><div><dt>x${run.bestMultiplier}</dt><dd>best chain</dd></div></dl>
      <ul class="done">${met.map((t) => `<li class="met">${t}</li>`).join('')}${open.map((t) => `<li>${t}</li>`).join('')}</ul>`
  }
}
