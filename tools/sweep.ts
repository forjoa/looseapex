// Scores one tuning variant over many bot runs. Usage: node tools/sweep.ts '{"steering.keyCurve":1.6}' [seeds] [skills]
import RAPIER from '@dimforge/rapier3d-compat'
import { cars } from '../src/config/cars.ts'
import { stages } from '../src/config/stages.ts'
import { Race } from '../src/sim/race.ts'
import { keyboardBot, skills } from './bot.ts'

const stage = stages[(process.env.STAGE ?? 'pass') as keyof typeof stages]

const car = cars[process.env.CAR ?? 'crossover']

await RAPIER.init()
const patch = JSON.parse(process.argv[2] ?? '{}') as Record<string, unknown>
const seeds = Number(process.argv[3] ?? 8)
const cfg = structuredClone(car) as any
for (const [path, value] of Object.entries(patch)) {
  const keys = path.split('.')
  const last = keys.pop()!
  keys.reduce((o, k) => o[k], cfg)[last] = value
}
let line = JSON.stringify(patch).padEnd(60)
for (const name of process.argv[4]?.split(',') ?? ['expert', 'average', 'novice']) {
  const race = new Race(RAPIER, stage, cfg)
  let [time, off, spins, respawns, dnf] = [0, 0, 0, 0, 0]
  const n = name === 'expert' ? 2 : seeds
  for (let seed = 1; seed <= n; seed++) {
    race.best = null
    race.restart()
    const bot = keyboardBot(race, skills[name], seed)
    let [missed, idle, spun] = [false, 0, false]
    race.onEvent = (e) => { if (e.type === 'missed') missed = true }
    for (let i = 0; i < 60 * 300 && race.phase !== 'finished'; i++) {
      race.step(bot())
      const v = race.vehicle
      const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
      const slip = Math.abs(Math.atan2(v.sideSpeed, v.forwardSpeed))
      if (speed > 3 && slip > 1.75 && !spun) { spins++; spun = true }
      if (slip < 0.5) spun = false
      if (!['asphalt', 'dirt', 'snow', 'sand', 'rock'].includes(v.wheels[3].surface)) off++
      idle = race.phase === 'racing' && speed < 1 ? idle + 1 : 0
      if (missed || idle > 180) { race.respawn(); missed = false; idle = 0 }
    }
    if (race.phase !== 'finished') dnf++
    time += race.clock / 60
    respawns += race.penalties
  }
  line += ` | ${name} ${(time / n).toFixed(1)}s off ${(off / 60 / n).toFixed(1)}s resp ${(respawns / n).toFixed(1)} spin ${(spins / n).toFixed(1)}${dnf ? ` DNF ${dnf}` : ''}`
}
console.log(line)
