import { palette as P } from '../config/palette.ts'
import type { SurfaceId } from '../config/surfaces.ts'
import type { Vehicle } from '../sim/vehicle.ts'
import type { Particles } from './particles.ts'

interface Look {
  /** Dust or spray colour. */
  dust: string
  /** Puffs per second per wheel just from rolling at 25 m/s, and extra when sliding. */
  roll: number
  slide: number
  size: number
  life: number
  /** Heavy bits thrown behind the wheels. */
  chunk?: string
  chunks: number
}

const looks: Record<SurfaceId, Look> = {
  asphalt: { dust: '#e6e3e2', roll: 0, slide: 14, size: 1.7, life: 0.9, chunks: 0 },
  dirt: { dust: '#c4966a', roll: 17, slide: 34, size: 2.9, life: 1.5, chunk: '#7a5232', chunks: 14 },
  snow: { dust: '#f6f7fb', roll: 19, slide: 48, size: 2.1, life: 1.0, chunk: '#ffffff', chunks: 24 },
  gravel: { dust: '#b3a08a', roll: 12, slide: 28, size: 2.2, life: 1.1, chunk: '#6d6058', chunks: 26 },
  grass: { dust: '#b5a372', roll: 7, slide: 16, size: 1.8, life: 0.9, chunk: '#5c5a2c', chunks: 22 },
  deepSnow: { dust: '#ffffff', roll: 32, slide: 52, size: 2.6, life: 1.2, chunk: P.snow, chunks: 34 },
  sand: { dust: '#e8c899', roll: 26, slide: 44, size: 3.1, life: 1.6, chunk: '#d3a86e', chunks: 30 },
  rock: { dust: '#cf9c7c', roll: 4, slide: 22, size: 1.9, life: 1.0, chunk: '#8d4b34', chunks: 6 },
  mud: { dust: '#7d6a55', roll: 5, slide: 12, size: 1.7, life: 0.7, chunk: '#3d2d20', chunks: 60 },
  wet: { dust: '#c5d0d8', roll: 36, slide: 32, size: 2.3, life: 0.65, chunk: '#dbe6ec', chunks: 34 },
  wetDirt: { dust: '#8d7a68', roll: 9, slide: 14, size: 1.8, life: 0.7, chunk: '#4d3828', chunks: 42 },
}

/** Turns wheel state into dust, spray and stones. Runs once per physics step. */
export class WheelEffects {
  private debt = [0, 0, 0, 0]
  private smokeDebt = [0, 0, 0, 0]
  private chunkDebt = [0, 0, 0, 0]
  private particles: Particles

  constructor(particles: Particles) {
    this.particles = particles
  }

  step(v: Vehicle, dt: number) {
    const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
    const pace = Math.min(speed / 25, 1.3)
    const r = () => Math.random() - 0.5
    for (let i = 0; i < 4; i++) {
      const w = v.wheels[i]
      if (!w.contact) continue
      const look = looks[w.surface]
      const rear = i >= 2 ? 1 : 0.35
      const launch = v.load > 0.8 && speed < 7 && i >= 2 ? (w.surface === 'asphalt' || w.surface === 'wet' ? 0.25 : 0.7) : 0
      const slip = Math.max(w.slip, launch)

      this.debt[i] += (look.roll * pace + look.slide * slip * Math.min(1, speed / 6 + launch)) * rear * dt
      while (this.debt[i] >= 1) {
        this.debt[i]--
        const { x, y, z } = w.point
        const k = 0.28 + 0.2 * Math.random()
        this.particles.spawn(
          x + r() * 0.3, y + 0.15, z + r() * 0.3,
          v.velocity.x * k + r() * 2.2, 0.9 + Math.random() * 1.3 + slip, v.velocity.z * k + r() * 2.2,
          look.dust, look.life * (0.7 + Math.random() * 0.6), 0.45, look.size * (0.7 + 0.5 * slip + Math.random() * 0.4),
        )
      }

      if (w.surface === 'asphalt') this.smoke(i, w, v, slip, speed, launch, dt)
      if (!look.chunk) continue
      this.chunkDebt[i] += look.chunks * (slip + pace * 0.18) * rear * dt * Math.min(1, speed / 5 + launch)
      while (this.chunkDebt[i] >= 1) {
        this.chunkDebt[i]--
        const { x, y, z } = w.point
        const k = 0.5 + Math.random() * 0.4
        this.particles.spawn(
          x, y + 0.08, z,
          v.velocity.x * k + r() * 5, 2.2 + Math.random() * 3.6, v.velocity.z * k + r() * 5,
          look.chunk, 0.75, 0.05 + Math.random() * 0.09, 0.05, 9.8,
        )
      }
    }
  }

  /** Rubber burning: how much, how big and for how long all follow how far the car is sideways. */
  private smoke(i: number, w: Vehicle['wheels'][number], v: Vehicle, slip: number, speed: number, launch: number, dt: number) {
    const angle = Math.min(1, Math.max(0, Math.abs(v.slip) - 0.12) / 0.5)
    const heat = Math.max(slip * angle * Math.min(1, speed / 7), launch * 2.2)
    if (heat < 0.06) return
    const r = () => Math.random() - 0.5
    this.smokeDebt[i] += (6 + 46 * heat) * (i >= 2 ? 1 : 0.3) * dt
    while (this.smokeDebt[i] >= 1) {
      this.smokeDebt[i]--
      const { x, y, z } = w.point
      // It hangs where the tyre left it and is dragged along only a little.
      const k = 0.08 + 0.14 * Math.random()
      this.particles.spawn(
        x + r() * 0.35, y + 0.2, z + r() * 0.35,
        v.velocity.x * k + r() * 1.5, 0.5 + Math.random() * 0.9, v.velocity.z * k + r() * 1.5,
        Math.random() < 0.5 ? '#f2f1f3' : '#dedce2', (1.1 + 1.3 * heat) * (0.75 + Math.random() * 0.5), 0.5, (2 + 3.2 * heat) * (0.8 + Math.random() * 0.4), -0.35,
      )
    }
  }

  /** Into the sea. */
  splash(v: Vehicle, level: number) {
    const { x, z } = v.position
    for (let n = 0; n < 90; n++) {
      const a = Math.random() * Math.PI * 2
      const out = 1.5 + Math.random() * 5
      this.particles.spawn(x + Math.cos(a) * 1.4, level + 0.1, z + Math.sin(a) * 1.4, v.velocity.x * 0.25 + Math.cos(a) * out, 4 + Math.random() * 8, v.velocity.z * 0.25 + Math.sin(a) * out, '#f4fbfb', 1.3, 0.35, 0.25 + Math.random() * 0.9, 9.8)
    }
  }

  /** A burst when all the weight comes back down. */
  landing(v: Vehicle, strength: number) {
    for (const w of v.wheels) {
      if (!w.contact) continue
      const look = looks[w.surface]
      for (let n = 0; n < 5 * strength; n++) {
        const a = Math.random() * Math.PI * 2
        this.particles.spawn(w.point.x, w.point.y + 0.1, w.point.z, v.velocity.x * 0.4 + Math.cos(a) * 3, 0.8, v.velocity.z * 0.4 + Math.sin(a) * 3, look.dust, 1, 0.4, look.size)
      }
    }
  }
}
