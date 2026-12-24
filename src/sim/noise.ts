import { rng } from './util.ts'

/** Seeded 2D value noise, roughly -1..1. Cheap and identical on every device. */
export function makeNoise(seed: number) {
  const r = rng(seed)
  const lattice = Float32Array.from({ length: 4096 }, () => r() * 2 - 1)
  const at = (x: number, z: number) => lattice[(Math.imul(x, 73) + Math.imul(z, 1031)) & 4095]
  const noise = (x: number, z: number) => {
    const xi = Math.floor(x)
    const zi = Math.floor(z)
    let fx = x - xi
    let fz = z - zi
    fx = fx * fx * (3 - 2 * fx)
    fz = fz * fz * (3 - 2 * fz)
    const a = at(xi, zi)
    const b = at(xi + 1, zi)
    const c = at(xi, zi + 1)
    const d = at(xi + 1, zi + 1)
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
  }
  const fbm = (x: number, z: number, octaves: number) => {
    let sum = 0
    let amp = 0.55
    for (let i = 0; i < octaves; i++) {
      sum += noise(x, z) * amp
      x = x * 2.03 + 17.1
      z = z * 2.03 - 9.7
      amp *= 0.5
    }
    return sum
  }
  return { noise, fbm }
}
