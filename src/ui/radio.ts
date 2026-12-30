/** The playlist in whatever was pasted: a link of any shape, or just its id. */
export function listIn(text: string): string | null {
  const id = text.match(/[?&]list=([\w-]+)/)?.[1] ?? text.trim()
  return /^[\w-]{12,64}$/.test(id) ? id : null
}

const HOST = 'https://www.youtube-nocookie.com'
/** In a row, before we believe the whole list may not play here. */
const TRIES = 12
/** What was on when the page closed: every road is a page of its own, and the music should not notice. */
const KEPT = 'looseapex:radio'
interface Kept {
  list: string
  index: number
  at: number
}

/**
 * YouTube's own player in a corner: one frame and a few messages. Nothing of theirs is loaded
 * before someone asks. The picture can be put away; the buttons stay.
 */
export class Radio {
  private root = document.createElement('aside')
  private frame: HTMLIFrameElement | null = null
  private refused = 0
  private playing = true
  private kept: Kept = { list: '', index: 0, at: 0 }
  private set: { video: boolean }
  /** What went wrong, for whoever is showing the field. */
  say: (text: string) => void = () => {}
  /** Something began or ended. */
  onChange: () => void = () => {}

  constructor(parent: HTMLElement, set: { video: boolean }, save: () => void) {
    this.set = set
    this.root.className = 'radio'
    this.root.hidden = true
    this.root.setAttribute('aria-label', 'Radio')
    this.root.innerHTML = '<div></div><p><button data-radio="toggle">Pause</button><button data-radio="next">Next</button><button data-radio="video"></button><button data-radio="off">Close</button></p>'
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      b.blur()
      if (b.dataset.radio === 'off') this.close()
      else if (b.dataset.radio === 'next') this.send('nextVideo')
      else if (b.dataset.radio === 'video') {
        set.video = !set.video
        this.draw()
        save()
      } else this.send(this.playing ? 'pauseVideo' : 'playVideo')
    })
    addEventListener('message', (e) => {
      if (e.origin !== HOST || e.source !== this.frame?.contentWindow) return
      let m: { event?: string; info?: { playerState?: number; currentTime?: number; playlistIndex?: number } | number | null }
      try {
        m = JSON.parse(String(e.data))
      } catch {
        return
      }
      if (m.event === 'onError') this.skip()
      if (!m.info || typeof m.info !== 'object') return
      const { playerState: state, currentTime, playlistIndex } = m.info
      if (currentTime !== undefined) this.kept.at = Math.floor(currentTime)
      if (playlistIndex !== undefined && playlistIndex >= 0) this.kept.index = playlistIndex
      if (state === undefined) return
      if (state === 1) this.refused = 0
      this.playing = state === 1 || state === 3
      this.root.dataset.state = this.playing ? 'on' : 'off'
      this.draw()
    })
    // Whoever clicks in their player still wants to drive afterwards.
    addEventListener('blur', () => setTimeout(() => {
      if (this.frame && document.activeElement === this.frame) this.frame.blur()
    }, 300))
    addEventListener('pagehide', () => {
      try {
        if (this.frame && this.playing) sessionStorage.setItem(KEPT, JSON.stringify(this.kept))
        else sessionStorage.removeItem(KEPT)
      } catch {
        // The next road begins in silence.
      }
    })
    this.draw()
    this.resume()
  }

  get on() {
    return !!this.frame
  }

  /** Where the last page left off. */
  private resume() {
    try {
      const k = JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as Kept | null
      if (!k || !listIn(k.list)) return
      this.play(k.list, Number(k.index) || 0, Number(k.at) || 0)
      // Browsers hold sound back until somebody touches the page.
      const go = () => {
        if (this.frame && !this.playing) this.send('playVideo')
      }
      this.playing = false
      for (const type of ['pointerdown', 'keydown']) addEventListener(type, go, { once: true })
    } catch {
      // Nothing was on.
    }
  }

  private draw() {
    this.root.toggleAttribute('data-small', !this.set.video)
    this.root.querySelector('[data-radio=video]')!.textContent = this.set.video ? 'Hide video' : 'Show video'
    this.root.querySelector('[data-radio=toggle]')!.textContent = this.playing ? 'Pause' : 'Play'
  }

  play(list: string, index = 0, at = 0) {
    this.close()
    this.refused = 0
    this.playing = true
    this.kept = { list, index, at }
    const f = (this.frame = document.createElement('iframe'))
    f.title = 'YouTube'
    f.allow = 'autoplay; encrypted-media'
    // Without it their player refuses to start.
    f.referrerPolicy = 'strict-origin-when-cross-origin'
    f.src = `${HOST}/embed/videoseries?${new URLSearchParams({ list, autoplay: '1', playsinline: '1', enablejsapi: '1', origin: location.origin, ...(index && { index: String(index) }), ...(at && { start: String(at) }) })}`
    f.addEventListener('load', () => {
      f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), HOST)
      this.send('addEventListener', ['onError'])
    })
    this.root.querySelector('div')!.append(f)
    this.root.hidden = false
    this.draw()
    this.onChange()
  }

  /** With the frame goes the sound. */
  close() {
    if (!this.frame) return
    this.frame.remove()
    this.frame = null
    this.root.hidden = true
    this.root.dataset.state = ''
    this.onChange()
  }

  private skip() {
    if (++this.refused < TRIES) return this.send('nextVideo')
    this.close()
    this.say('Nothing on that list may play here. Play it in their app instead.')
  }

  private send(func: string, args: unknown[] = []) {
    this.frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' }), HOST)
  }
}
