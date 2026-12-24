// Draws the stage from above and checks the route never runs into itself.
// Usage: node tools/map.ts out.svg
import { writeFileSync } from 'node:fs'
import { stages } from '../src/config/stages.ts'
import { buildRoad, ROAD_STEP } from '../src/sim/road.ts'

const stage = stages[(process.env.STAGE ?? 'pass') as keyof typeof stages]

const r = buildRoad(stage)
let closest = Infinity
let at = ''
for (let i = 0; i < r.count; i += 2)
  for (let j = i + 70 / ROAD_STEP; j < r.count; j += 2) {
    const d = Math.hypot(r.x[i] - r.x[j], r.z[i] - r.z[j]) - r.half[i] - r.half[j]
    if (d < closest) { closest = d; at = `${i * 2}m / ${j * 2}m, height gap ${(r.y[j] - r.y[i]).toFixed(1)}` }
  }
console.log(`length ${r.count * ROAD_STEP} m, timed ${(r.gates.at(-1)! - r.gates[0]) * ROAD_STEP} m, gates ${r.gates.map((g) => g * 2)}`)
console.log(`height ${Math.min(...r.y).toFixed(0)}..${Math.max(...r.y).toFixed(0)}, closest legs ${closest.toFixed(1)} m edge to edge at ${at}`)
const [x0, x1, z0, z1] = [Math.min(...r.x), Math.max(...r.x), Math.min(...r.z), Math.max(...r.z)]
console.log(`bounds ${(x1 - x0).toFixed(0)} x ${(z1 - z0).toFixed(0)}`)
if (process.argv[2]) {
  const c = { asphalt: '#555', dirt: '#a8744a', snow: '#8af', sand: '#ec9', rock: '#843', mud: '#432', wet: '#567', wetDirt: '#754' } as Record<string, string>
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="${-x1 - 30} ${-z1 - 30} ${x1 - x0 + 60} ${z1 - z0 + 60}"><rect x="-2000" y="-2000" width="4000" height="4000" fill="#fff"/>`
  for (let i = 1; i < r.count; i++) s += `<line x1="${-r.x[i - 1]}" y1="${-r.z[i - 1]}" x2="${-r.x[i]}" y2="${-r.z[i]}" stroke="${c[r.surface[i]]}" stroke-width="${r.half[i] * 2}"/>`
  r.gates.forEach((g, i) => (s += `<circle cx="${-r.x[g]}" cy="${-r.z[g]}" r="5" fill="red"/><text x="${-r.x[g] + 9}" y="${-r.z[g]}" font-size="14">${i} (${r.y[g].toFixed(0)}m)</text>`))
  writeFileSync(process.argv[2], s + '</svg>')
}
