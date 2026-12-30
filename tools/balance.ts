// How far apart the standard cars are, driven by the same bots: on the roads (seconds), on the highway and in the bowl (points).
// Usage: node tools/balance.ts [roads|highway|bowl] [part/of, to share the work: 1/3] [PATCH='{"roadster":{"drivetrain.drag":1.7}}']
// One JSON line per car and place. `node tools/balance.ts table a.jsonl b.jsonl ...` turns them into a table.
import { readFileSync } from 'node:fs'
import RAPIER from '@dimforge/rapier3d-compat'
import { theBowl } from '../src/config/arena.ts'
import type { CarConfig } from '../src/config/car.ts'
import { cars } from '../src/config/cars.ts'
import { theHighway } from '../src/config/highway.ts'
import { stageIn, type StageName } from '../src/config/stages.ts'
import { Highway } from '../src/sim/highway.ts'
import { Race } from '../src/sim/race.ts'
import { arenaBot, backingOff, highwayBot, keyboardBot, skills } from './bot.ts'

const roads: StageName[] = ['touge', 'mesa', 'serpent', 'coast', 'pass', 'forest', 'xalapa', 'quarry', 'hills']
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
interface Line { car: string; place: string; value: number | null; n: number; best?: number }

const [what = 'roads', part = '1/1'] = process.argv.slice(2)
if (what === 'table') {
  const lines = process.argv.slice(3).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n')).map((l) => JSON.parse(l) as Line)
  const places = [...new Set(lines.map((l) => l.place))]
  // Against the middle car of each place: 0 is ordinary, plus is better.
  const rows = Object.keys(cars).map((car) => ({ car, marks: places.map((p) => {
    const all = lines.filter((l) => l.place === p && l.value !== null)
    const mine = all.find((l) => l.car === car)?.value
    if (mine === undefined || mine === null) return null
    const mid = median(all.map((l) => l.value!))
    return (p === 'highway' || p === 'bowl' ? mine / mid - 1 : mid / mine - 1) * 100
  }) }))
  const timed = (r: (typeof rows)[number]) => mean(r.marks.filter((m, i): m is number => m !== null && places[i] !== 'highway' && places[i] !== 'bowl'))
  console.log(`| car | ${places.join(' | ')} | mean of roads |\n| --- |${' ---: |'.repeat(places.length + 1)}`)
  for (const r of rows.sort((a, b) => timed(b) - timed(a))) console.log(`| ${r.car} | ${r.marks.map((m) => (m === null ? '-' : `${m > 0 ? '+' : ''}${m.toFixed(1)}`)).join(' | ')} | ${timed(r).toFixed(1)} |`)
} else {
  await RAPIER.init()
  const [k, of] = part.split('/').map(Number)
  const patch = JSON.parse(process.env.PATCH ?? '{}') as Record<string, Record<string, unknown>>
  const roster = Object.values(cars).map((car) => {
    const cfg = structuredClone(car) as CarConfig
    for (const [path, v] of Object.entries(patch[car.id] ?? {})) {
      const keys = path.split('.')
      const last = keys.pop()!
      ;(keys.reduce((o, key) => o[key] as Record<string, unknown>, cfg as unknown as Record<string, unknown>))[last] = v
    }
    return cfg
  }).filter((c) => !process.env.CARS || process.env.CARS.split(',').includes(c.id))
  const say = (l: Line) => console.log(JSON.stringify(l))
  if (what === 'highway') {
    for (const [i, car] of roster.entries()) {
      if (i % of !== k - 1) continue
      const run = new Highway(RAPIER, theHighway, car)
      const got: number[] = []
      for (let seed = 1; seed <= 24; seed++) {
        run.best = null
        run.restart(seed * 977)
        const bot = highwayBot(run, seed % 2 ? 0.9 : 0.5, seed % 2 ? 3 : 10, seed)
        while (run.phase !== 'finished' && run.clock < 3 * 3600) run.step(bot())
        got.push(run.points)
      }
      say({ car: car.id, place: 'highway', value: Math.round(mean(got)), n: got.length, best: Math.round(Math.max(...got)) })
    }
  } else {
    const places = what === 'bowl' ? ['bowl'] : roads.filter((_, i) => i % of === k - 1)
    for (const place of places) {
      const stage = place === 'bowl' ? theBowl : stageIn(place as StageName, 'dry')
      let world: Race | undefined
      for (const car of roster) {
        const race = new Race(RAPIER, stage, car, world)
        world ??= race
        const got: number[] = []
        for (let seed = 1; seed <= 6; seed++) {
          race.best = null
          race.restart()
          const skill = seed > 4 ? skills.average : skills.expert
          const bot = race.drift ? arenaBot(race, skill, seed) : backingOff(race, keyboardBot(race, skill, seed))
          let [idle, bad] = [0, false]
          race.onEvent = (e) => { if (e.type === 'void' || e.type === 'missed') bad = true }
          for (let i = 0; i < 60 * 260 && race.phase !== 'finished' && !bad; i++) {
            race.step(bot())
            idle = race.phase === 'racing' && Math.abs(race.vehicle.forwardSpeed) < 1 ? idle + 1 : 0
            if (idle > 200) bad = true
          }
          if (!bad && race.phase === 'finished') got.push(race.drift ? race.drift.points : race.clock / 60)
        }
        say({ car: car.id, place, value: got.length ? Number(median(got).toFixed(2)) : null, n: got.length, ...(got.length && { best: Number((race.drift ? Math.max(...got) : Math.min(...got)).toFixed(2)) }) })
      }
    }
  }
}
