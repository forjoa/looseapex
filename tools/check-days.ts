// Sends key-only bots down every daily stage before anyone else gets there.
// Usage: node tools/check-days.ts [from] [days] [geometry | fix]
// fix: finds another road for each bad day and rewrites src/config/daily-fixes.ts. DAYS=a,b,c limits it.
import RAPIER from '@dimforge/rapier3d-compat'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { readFileSync, writeFileSync } from 'node:fs'
import { dailyFixes } from '../src/config/daily-fixes.ts'
import { carById } from '../src/config/cars.ts'
import { dailyStage, today } from '../src/sim/daily.ts'
import { Race } from '../src/sim/race.ts'
import { buildRoad, ROAD_STEP } from '../src/sim/road.ts'
import { keyboardBot, skills } from './bot.ts'

interface Result { salt: number; day: string; line: string; problem: string }

async function check(day: string, salt = dailyFixes[day] ?? 0): Promise<Result> {
  await RAPIER.init()
  const stage = dailyStage(day, salt)
  const race = new Race(RAPIER, stage, carById(process.env.CAR ?? 'crossover')!)
  const run = (skill: string, seed: number) => {
    race.best = null
    race.restart()
    const bot = keyboardBot(race, skills[skill], seed)
    let [missed, idle] = [false, 0]
    race.onEvent = (e) => { if (e.type === 'missed') missed = true }
    while (race.phase !== 'finished' && race.clock < 60 * 240) {
      race.step(bot())
      idle = race.phase === 'racing' && Math.abs(race.vehicle.forwardSpeed) < 1 ? idle + 1 : 0
      if (missed || idle > 180) { race.respawn(); missed = false; idle = 0 }
    }
    return { done: race.phase === 'finished', time: race.clock / 60, respawns: race.penalties }
  }
  const expert = run('expert', 1)
  const average = run('average', 1)
  const problem = !expert.done || !average.done ? 'not finished' : expert.time < 60 || expert.time > 120 ? 'length' : expert.respawns > 0 || average.respawns > 1 ? 'respawns' : ''
  race.sim.world.free()
  return { salt, day, problem, line: `${stage.name.padEnd(24)} ${stage.mood.padEnd(9)} ${stage.sections.map((s) => s.surface[0]).join('')} expert ${expert.time.toFixed(1)}s/${expert.respawns} average ${average.time.toFixed(1)}s/${average.respawns}` }
}

if (!isMainThread) {
  const { days, fix } = workerData as { days: string[]; fix: boolean }
  for (const day of days) {
    let r = await check(day)
    // Never move a road people may already be driving.
    for (let salt = 1; fix && r.problem && day > today() && salt < 20; salt++) r = await check(day, salt)
    parentPort!.postMessage(r)
  }
} else {
  const from = process.argv[2] ?? today()
  const days = process.env.DAYS?.split(',') ?? Array.from({ length: Number(process.argv[3] ?? 14) }, (_, i) => today(Date.parse(from) + i * 86_400_000))
  if (process.argv[4] === 'geometry') {
    const t = performance.now()
    let worst = 0
    for (const d of days) {
      const t0 = performance.now()
      const r = buildRoad(dailyStage(d))
      worst = Math.max(worst, performance.now() - t0)
      if (days.length < 20) console.log(d, `${(r.gates.at(-1)! - r.gates[0]) * ROAD_STEP} m, ${r.gates.length} gates`)
    }
    console.log(`${days.length} days in ${(performance.now() - t).toFixed(0)} ms, slowest ${worst.toFixed(0)} ms`)
    process.exit()
  }
  const fix = process.argv[4] === 'fix'
  const lanes = Math.min(5, days.length)
  const results: Result[] = []
  await Promise.all(Array.from({ length: lanes }, (_, k) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { fix, days: days.filter((_, i) => i % lanes === k) } })
    w.on('message', (r: Result) => results.push(r))
    w.on('error', fail)
    w.on('exit', () => done())
  })))
  results.sort((a, b) => (a.day < b.day ? -1 : 1))
  const bad = results.filter((r) => r.problem)
  for (const r of days.length <= 40 ? results : bad) console.log(r.day, r.line, r.problem && `<-- ${r.problem}`)
  if (fix) {
    const all = { ...dailyFixes, ...Object.fromEntries(results.filter((r) => r.salt).map((r) => [r.day, r.salt])) }
    const file = new URL('../src/config/daily-fixes.ts', import.meta.url)
    const text = readFileSync(file, 'utf8')
    const table = Object.entries(all).sort().map(([d, s]) => `  '${d}': ${s},\n`).join('')
    writeFileSync(file, text.replace(/= \{[^]*\}/, () => `= {\n${table}}`))
  }
  console.log(`${results.length} days, ${bad.length} with problems`)
  process.exit(bad.length ? 1 : 0)
}
