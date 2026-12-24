// The visual height function must match the collider exactly. Also prints build time.
import RAPIER from '@dimforge/rapier3d-compat'
import { thePass } from '../src/config/stage.ts'
import { Terrain } from '../src/sim/terrain.ts'
import { rng } from '../src/sim/util.ts'

await RAPIER.init()
const t0 = performance.now()
const t = new Terrain(thePass)
console.log(`terrain ${t.nx}x${t.nz} cells in ${(performance.now() - t0).toFixed(0)} ms`)
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
t.addColliders(RAPIER, world)
world.step()
const r = rng(1)
let worst = 0
let misses = 0
for (let i = 0; i < 4000; i++) {
  const x = t.x0 + 2 + r() * (t.nx * 2 - 4)
  const z = t.z0 + 2 + r() * (t.nz * 2 - 4)
  const hit = world.castRay(new RAPIER.Ray({ x, y: 1000, z }, { x: 0, y: -1, z: 0 }), 3000, true)
  if (!hit) { misses++; continue }
  worst = Math.max(worst, Math.abs(1000 - hit.timeOfImpact - t.heightAt(x, z)))
}
let rough = 0
for (let i = 1; i < t.road.count - 1; i++) rough = Math.max(rough, Math.abs(t.heightAt(t.road.x[i], t.road.z[i]) - t.road.y[i]))
console.log(`worst height mismatch ${worst.toFixed(4)} m, ray misses ${misses}, road centre error ${rough.toFixed(3)} m`)
const count: Record<string, number> = {}
for (let i = 0; i < t.road.count; i++) { const s = t.surfaceAt(t.road.x[i], t.road.z[i]); count[s] = (count[s] ?? 0) + 1 }
console.log(count)
if (worst > 0.02 || misses) process.exit(1)
