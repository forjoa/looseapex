// Reports the gzip size of what a player downloads. Fails over the 3 MB budget.
// Engines and cars have budgets of their own, each on its own: only those in use are fetched.
// The total counts the heaviest car once, so adding cars never makes the first visit heavier.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const BUDGET = 3 * 1024 * 1024
const ENGINE = 300 * 1024
const CAR = 130 * 1024
let loud = false
const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
let total = 0
let car = 0
for (const f of files('dist')) {
  const size = gzipSync(readFileSync(f), { level: 9 }).length
  if (f.endsWith('.mp3')) loud ||= size > ENGINE
  else if (f.endsWith('.glb')) {
    loud ||= size > CAR
    car = Math.max(car, size)
  } else total += size
  console.log(`${(size / 1024).toFixed(1).padStart(9)} kB  ${f}`)
}
total += car
console.log(`${(total / 1024).toFixed(1).padStart(9)} kB  total gzip (budget ${BUDGET / 1024} kB)`)
if (total > BUDGET || loud) process.exit(1)
