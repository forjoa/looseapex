import type { Controls } from './controls.ts'

const LEFT = ['ArrowLeft', 'KeyA']
const RIGHT = ['ArrowRight', 'KeyD']
const GAS = ['ArrowUp', 'KeyW']
const BRAKE = ['ArrowDown', 'KeyS']
const HANDBRAKE = ['Space']
const DRIVING = new Set([...LEFT, ...RIGHT, ...GAS, ...BRAKE, ...HANDBRAKE])

/** Physical key codes, so WASD sits in the same place on every layout. */
export class Keyboard {
  private down = new Set<string>()

  constructor(onKey: (code: string) => void) {
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // Inside a panel the keys belong to its slider, list and buttons.
      if (e.code !== 'Escape' && (e.target as Element).closest?.('.panel')) return
      if (DRIVING.has(e.code)) e.preventDefault()
      if (e.repeat) return
      this.down.add(e.code)
      onKey(e.code)
    })
    addEventListener('keyup', (e) => this.down.delete(e.code))
    // A key released while the tab is hidden never reports; do not leave it stuck.
    addEventListener('blur', () => this.down.clear())
  }

  private any = (codes: string[]) => codes.some((c) => this.down.has(c))

  read(): Controls {
    return {
      steer: Number(this.any(LEFT)) - Number(this.any(RIGHT)),
      throttle: Number(this.any(GAS)),
      brake: Number(this.any(BRAKE)),
      handbrake: this.any(HANDBRAKE),
      digital: true,
    }
  }

  get active() {
    return [...this.down].some((c) => DRIVING.has(c))
  }
}
