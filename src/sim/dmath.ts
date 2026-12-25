// Trigonometry built only from + - * / and sqrt, which IEEE 754 pins down to the last bit.
// Math.sin and friends may differ between browsers; one different bit and a replay recorded
// on a phone ends up in a ditch on a laptop. Everything in src/sim uses these instead.

const PIO2_HI = 1.5707963267341256
const PIO2_LO = 6.077100506506192e-11
const LN2_HI = 0.6931471803691238
const LN2_LO = 1.9082149292705877e-10

const kernelSin = (x: number) => {
  const z = x * x
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))))
}
const kernelCos = (x: number) => {
  const z = x * x
  return 1 - 0.5 * z + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))))
}

export function sin(x: number): number {
  const n = Math.floor(x / 1.5707963267948966 + 0.5)
  const y = x - n * PIO2_HI - n * PIO2_LO
  const q = n - 4 * Math.floor(n / 4)
  return q === 0 ? kernelSin(y) : q === 1 ? kernelCos(y) : q === 2 ? -kernelSin(y) : -kernelCos(y)
}
export const cos = (x: number) => sin(x + 1.5707963267948966)
export const tan = (x: number) => sin(x) / cos(x)

function atan(x: number): number {
  const a = Math.abs(x)
  // Bring the argument under 0.2 so the series converges in a few terms.
  let base = 0
  let t = a
  if (a > 1e8) return x > 0 ? 1.5707963267948966 : -1.5707963267948966
  if (a > 2.414213562373095) { base = 1.5707963267948966; t = -1 / a }
  else if (a > 0.41421356237309503) { base = 0.7853981633974483; t = (a - 1) / (a + 1) }
  // Halve once: atan(t) = 2 atan(t / (1 + sqrt(1 + t^2))).
  t = t / (1 + Math.sqrt(1 + t * t))
  const z = t * t
  let s = 0
  for (let k = 25; k >= 1; k -= 2) s = 1 / k - z * s
  const r = base + 2 * t * s
  return x < 0 ? -r : r
}

export function atan2(y: number, x: number): number {
  if (x > 0) return atan(y / x)
  if (x < 0) return y >= 0 ? atan(y / x) + Math.PI : atan(y / x) - Math.PI
  return y > 0 ? 1.5707963267948966 : y < 0 ? -1.5707963267948966 : 0
}

export const asin = (x: number) => atan2(x, Math.sqrt(Math.max(0, 1 - x * x)))

export function exp(x: number): number {
  if (x < -700) return 0
  const n = Math.floor(x / 0.6931471805599453 + 0.5)
  const r = x - n * LN2_HI - n * LN2_LO
  let s = 1
  for (let k = 14; k >= 1; k--) s = 1 + (r / k) * s
  const step = n < 0 ? 0.5 : 2
  for (let i = Math.abs(n); i > 0; i--) s *= step
  return s
}

function log(x: number): number {
  let n = 0
  while (x > 1.4142135623730951) { x *= 0.5; n++ }
  while (x < 0.7071067811865476) { x *= 2; n-- }
  const t = (x - 1) / (x + 1)
  const z = t * t
  let s = 0
  for (let k = 23; k >= 1; k -= 2) s = 1 / k + z * s
  return n * LN2_HI + (2 * t * s + n * LN2_LO)
}
/** Positive bases only, which is all the game needs. */
export const pow = (x: number, p: number) => (x <= 0 ? 0 : x === 1 ? 1 : exp(p * log(x)))

export const hypot = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z)
