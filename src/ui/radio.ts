/** The playlist in whatever was pasted: a link of any shape, or just its id. */
export function listIn(text: string): string | null {
  const id = text.match(/[?&]list=([\w-]+)/)?.[1] ?? text.trim()
  return /^[\w-]{12,64}$/.test(id) ? id : null
}

const HOST = 'https://www.youtube-nocookie.com'
/** In a row, before we believe the whole list may not play here. */
const TRIES = 12

/** YouTube's own player in a corner: one frame and a few messages. Nothing of theirs is loaded before someone asks. */
export class Radio {
  private root = document.createElement('aside')
  private frame: HTMLIFrameElement | null = null
  private refused = 0
  private playing = true
  private say: (text: string) => void

  constructor(parent: HTMLElement, say: (text: string) => void) {
    this.say = say
    this.root.className = 'radio'
    this.root.hidden = true
    this.root.setAttribute('aria-label', 'Radio')
    this.root.innerHTML = '<div></div><p><button data-radio="toggle">Pause</button><button data-radio="next">Next</button><button data-radio="off">Close</button></p>'
    parent.append(this.root)
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      if (!b) return
      b.blur()
      if (b.dataset.radio === 'off') this.close()
      else if (b.dataset.radio === 'next') this.send('nextVideo')
      else this.send(this.playing ? 'pauseVideo' : 'playVideo')
    })
    addEventListener('message', (e) => {
      if (e.origin !== HOST || e.source !== this.frame?.contentWindow) return
      let m: { event?: string; info?: { playerState?: number } | number | null }
      try {
        m = JSON.parse(String(e.data))
      } catch {
        return
      }
      if (m.event === 'onError') this.skip()
      const state = typeof m.info === 'object' ? m.info?.playerState : undefined
      if (state === undefined) return
      if (state === 1) this.refused = 0
      this.playing = state === 1 || state === 3
      this.root.dataset.state = this.playing ? 'on' : 'off'
      this.root.querySelector('[data-radio=toggle]')!.textContent = this.playing ? 'Pause' : 'Play'
    })
    // Whoever clicks in their player still wants to drive afterwards.
    addEventListener('blur', () => setTimeout(() => {
      if (this.frame && document.activeElement === this.frame) this.frame.blur()
    }, 300))
  }

  play(list: string) {
    this.close()
    this.refused = 0
    const f = (this.frame = document.createElement('iframe'))
    f.title = 'YouTube'
    f.allow = 'autoplay; encrypted-media'
    // Without it their player refuses to start.
    f.referrerPolicy = 'strict-origin-when-cross-origin'
    f.src = `${HOST}/embed/videoseries?${new URLSearchParams({ list, autoplay: '1', playsinline: '1', enablejsapi: '1', origin: location.origin })}`
    f.addEventListener('load', () => {
      f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), HOST)
      this.send('addEventListener', ['onError'])
    })
    this.root.querySelector('div')!.append(f)
    this.root.hidden = false
  }

  /** With the frame goes the sound. */
  close() {
    this.frame?.remove()
    this.frame = null
    this.root.hidden = true
    this.root.dataset.state = ''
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
