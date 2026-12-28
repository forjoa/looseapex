import { film, type Clip, type Order } from './film.ts'
import type { Camera } from './shots.ts'

const cameras: [Camera, string][] = [['chase', 'From behind'], ['inside', "Driver's seat"], ['auto', 'Cinematic'], ['trackside', 'Roadside'], ['static', 'Static shots'], ['low', 'Low'], ['drone', 'Drone']]

/** What this device can do with a file: a sheet to hand it to an app, or a folder. */
const canShare = (file: File) => {
  try {
    return matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] })
  } catch {
    return false
  }
}

/** Films the run as soon as it opens. One tap to get here, one to share or save. */
export class ClipPanel {
  private root = document.createElement('section')
  private canvas = document.createElement('canvas')
  private video = document.createElement('video')
  private job: AbortController | null = null
  private url = ''
  private file: File | null = null
  private order: Order
  private name: string
  private onClose: () => void

  /** name: of the file, without what kind it is. */
  constructor(parent: HTMLElement, order: Order, name: string, onClose: () => void) {
    this.order = order
    this.name = name
    this.onClose = onClose
    this.root.className = 'panel clip'
    this.root.innerHTML = `
      <div class="screen"></div>
      <div class="desk">
        <h2>Your clip</h2>
        <p class="note" role="status"></p>
        <div class="bar"><i></i></div>
        <div class="pickers">
          <div class="picker" role="group" aria-label="Which part" data-choice hidden><button data-pick="best">Best part</button><button data-pick="last">The end</button></div>
          <div class="picker cameras" role="group" aria-label="Camera">${cameras.filter(([c]) => c !== 'drone' || !order.stage.endless).map(([c, name]) => `<button data-camera="${c}">${name}</button>`).join('')}</div>
          <button class="slow" data-do="slow" hidden>Slow motion for the best moment</button>
          <button class="slow" data-do="clean">Full clean, no numbers</button>
        </div>
        <button class="main" data-do="share" hidden>Share video</button>
        <button class="second" data-do="save" hidden>Save video</button>
        <button class="second" data-do="close">Cancel</button>
      </div>`
    this.video.playsInline = this.video.loop = this.video.controls = true
    this.root.querySelector('.screen')!.append(this.canvas, this.video)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      if (b.dataset.pick) this.change({ pick: b.dataset.pick as Order['pick'] })
      else if (b.dataset.camera) this.change({ camera: b.dataset.camera as Camera })
      else if (b.dataset.do === 'slow') this.change({ slow: !this.order.slow })
      else if (b.dataset.do === 'clean') this.change({ clean: !this.order.clean })
      else if (b.dataset.do === 'share') void this.share()
      else if (b.dataset.do === 'save') this.save()
      else if (b.dataset.do === 'close') this.close()
    })
    parent.append(this.root)
    void this.make()
  }

  private get = <T extends HTMLElement>(q: string) => this.root.querySelector<T>(q)!

  private say(text: string, done = 1) {
    const note = this.get('.note')
    if (note.textContent !== text) note.textContent = text
    this.get('.bar i').style.transform = `scaleX(${done.toFixed(3)})`
  }

  private change(to: Partial<Pick<Order, 'pick' | 'camera' | 'slow' | 'clean'>>) {
    if (Object.entries(to).every(([k, v]) => this.order[k as 'pick'] === v)) return
    Object.assign(this.order, to)
    void this.make()
  }

  private drop() {
    this.job?.abort()
    this.job = null
    this.file = null
    this.video.removeAttribute('src')
    this.video.load()
    if (this.url) URL.revokeObjectURL(this.url)
    this.url = ''
  }

  private draw() {
    const { file } = this
    this.root.dataset.state = file ? 'done' : 'busy'
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-pick]')) b.setAttribute('aria-pressed', String(b.dataset.pick === this.order.pick))
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-camera]')) b.setAttribute('aria-pressed', String(b.dataset.camera === this.order.camera))
    this.get('.slow').setAttribute('aria-pressed', String(this.order.slow))
    this.get('[data-do=clean]').setAttribute('aria-pressed', String(this.order.clean))
    const sheet = !!file && canShare(file)
    this.get('[data-do=share]').hidden = !sheet
    const save = this.get('[data-do=save]')
    save.hidden = !file
    save.className = sheet ? 'second' : 'main'
    this.get('[data-do=close]').textContent = file ? 'Close' : 'Cancel'
  }

  private last: Promise<unknown> = Promise.resolve()
  private async make() {
    this.drop()
    const job = (this.job = new AbortController())
    this.draw()
    this.say('Getting the camera ready', 0)
    // One at a time: the one before may still be putting its things away.
    const before = this.last
    let done = () => {}
    this.last = new Promise<void>((r) => (done = r))
    await before
    // A phone that goes to sleep takes the film with it.
    const awake = await navigator.wakeLock?.request('screen').catch(() => null)
    try {
      job.signal.throwIfAborted()
      const clip = await film(this.canvas, { ...this.order }, job.signal, (p) => job.signal.aborted || this.say(p.text, p.done))
      if (!job.signal.aborted) this.show(clip)
    } catch (e) {
      if (job.signal.aborted) return
      console.warn(e)
      this.root.dataset.state = 'failed'
      this.say(e instanceof Error && e.message.endsWith('.') ? e.message : 'The video could not be made. Try again, or in another browser.', 0)
      this.get('[data-do=close]').textContent = 'Close'
    } finally {
      void awake?.release()
      done()
    }
  }

  private show({ blob, type, part, fps, seconds, shots, moment, path }: Clip) {
    this.file = new File([blob], `${this.name}.${type}`, { type: `video/${type}` })
    this.url = URL.createObjectURL(blob)
    this.video.src = this.url
    // Without sound nobody has to be asked. The button for it is right there.
    this.video.muted = true
    void this.video.play().catch(() => {})
    this.get('[data-choice]').hidden = !part.choice
    this.get('.slow').hidden = !moment && !this.order.slow
    this.say(`${part.what[0].toUpperCase()}${part.what.slice(1)}: ${Math.round(seconds)} s with its end card, 1080 by 1920, ${fps} fps, ${(blob.size / 1e6).toFixed(0)} MB. It never left this device.`)
    this.draw()
    this.root.dataset.clip = JSON.stringify({ type, fps, seconds, size: blob.size, shots, moment, path, part: [part.from, part.to] })
  }

  private async share() {
    if (!this.file) return
    try {
      // Only the file: with a text beside it some phones no longer offer to save it.
      await navigator.share({ files: [this.file] })
    } catch (e) {
      if ((e as Error).name !== 'AbortError') this.save()
    }
  }

  private save() {
    if (!this.file) return
    Object.assign(document.createElement('a'), { href: this.url, download: this.file.name }).click()
  }

  close() {
    this.drop()
    this.root.remove()
    this.onClose()
  }
}
