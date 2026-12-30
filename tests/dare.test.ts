import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { appraise, isOpen, lastOf, stageOf, verify } from '../server/verify.ts'
import { cars } from '../src/config/cars.ts'
import { PHYSICS, targets } from '../src/config/dares.ts'
import { game } from '../src/config/game.ts'
import { loadDares, loadDays, saveDare, saveToday, streak } from '../src/days.ts'
import { current, endOf, startOf } from '../src/config/periods.ts'
import { mineAt } from '../src/garage.ts'
import { readRoute, stageUrl } from '../src/route.ts'
import { boardOf } from '../src/sim/board-id.ts'
import { today } from '../src/sim/daily.ts'
import { dareStage, meets } from '../src/sim/dare.ts'
import { Race } from '../src/sim/race.ts'
import { encodeTrace } from '../src/sim/trace.ts'
import { keyboardBot, skills } from '../tools/bot.ts'

await RAPIER.init()
const kept = new Map<string, string>()
const start = Date.parse('2026-12-29')
const days = (n: number) => Array.from({ length: n }, (_, i) => startOf('dare', today(start + i * 3 * 86_400_000)))

test('challenge: targets were driven on this physics, for every car that can take part', () => {
  assert.equal(PHYSICS, game.physics, 'run tools/dares.ts again')
  assert.equal(Object.keys(targets).length, 13)
  for (const [road, by] of Object.entries(targets)) {
    assert.ok(Object.keys(by).length >= 4, road)
    for (const [car, n] of Object.entries(by)) assert.ok(cars[car] && car !== 'bike' && Number.isInteger(n) && n > 1500, `${road} ${car}`)
  }
})

test('challenge: one road, one car, one mark for three days, the same for everyone', () => {
  const year = days(1500).map(dareStage)
  for (const day of days(30)) for (const i of [1, 2]) assert.deepEqual(dareStage(today(Date.parse(day) + i * 86_400_000)), dareStage(day))
  year.forEach((s, i) => {
    assert.equal(s.id, `dare-${days(1500)[i]}`)
    assert.ok(cars[s.only!] && s.target! > 0)
    if (i) assert.notEqual(`${s.name}`, year[i - 1].name, 'not the same road twice running')
  })
  assert.equal(new Set(year.map((s) => s.name)).size, 13)
  assert.equal(new Set(year.map((s) => s.only)).size, 6)
  // Written down: if this changes, today becomes another day for whoever is in the middle of it.
  assert.deepEqual(days(3).map((d) => { const s = dareStage(d); return [s.name, s.only] }), FIRST)
})
const FIRST = [['the coast', 'truck'], ['the pass', 'coupe'], ['the mesa', 'hatch']]

test('challenge: its address, its car, and nobody practises tomorrow', () => {
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }, configurable: true })
  Object.defineProperty(globalThis, 'location', { value: new URL('https://x.test/'), configurable: true })
  kept.set('looseapex:car', 'bike')
  const r = readRoute(new URL(stageUrl('dare', today())))
  assert.deepEqual([r.place, r.day, r.home, r.weather, r.own], ['dare', current('dare'), false, null, 'bike'])
  assert.equal(r.car, cars[r.stage.only!])
  assert.equal(mineAt('bike', r.stage), r.car)
  assert.equal(readRoute(new URL('https://x.test/?dare=2099-01-01')).day, current('dare'))
  assert.equal(readRoute(new URL('https://x.test/')).place, 'dare')
  // A link with any day of it is a link to it.
  assert.equal(readRoute(new URL('https://x.test/?day=2026-12-30')).day, '2026-12-28')
})

test('challenge: its mark is kept once, and a streak is of days with a finished run in them', () => {
  kept.clear()
  const [a, now] = ['2027-01-03', Date.parse('2027-01-05T12:00:00Z')]
  saveDare(a, 4900)
  saveDare(a, 4000)
  assert.deepEqual([loadDares()[a], loadDays()], [4900, {}])
  for (const d of [2, 1, 1, 0]) saveToday(now - d * 86_400_000)
  assert.equal(streak(loadDays(), now), 3)
  assert.equal(streak(loadDays(), now + 86_400_000), 3)
  assert.equal(streak(loadDays(), now + 2 * 86_400_000), 0)
  assert.ok(meets({ target: 100 }, { ticks: 100 }) && !meets({ target: 100 }, { ticks: 101 }))
  const arena = dareStage(days(40).find((d) => dareStage(d).arena)!)
  assert.ok(meets(arena, { ticks: 1, score: arena.target }) && !meets(arena, { ticks: 1, score: arena.target! - 1 }))
})

test('challenge: a good driver gets there, and the server takes only the car of the day', async () => {
  const day = days(20).find((d) => /serpent/.test(dareStage(d).name))!
  const stage = dareStage(day)
  const drive = async (id: string) => {
    const race = new Race(RAPIER, stage, cars[id])
    race.restart()
    const bot = keyboardBot(race, skills.expert, 1)
    while (race.phase !== 'finished') race.step(bot())
    return { trace: race.last!, ticks: race.clock }
  }
  const run = await drive(stage.only!)
  assert.ok(meets(stage, run), `${run.ticks} for ${stage.target}`)
  assert.equal((await verify(stage, await encodeTrace(run.trace))).ok, true)
  assert.equal((await appraise(stage, run.trace)).ok, true)
  const other = await drive(stage.only === 'coupe' ? 'hatch' : 'coupe')
  assert.equal((await verify(stage, await encodeTrace(other.trace))).ok, false)
  assert.equal((await appraise(stage, other.trace)).ok, false)
})

test('challenge: a board for three days, closed afterwards, and none for tuned cars', () => {
  const now = current('dare')
  const board = boardOf(dareStage(now))
  assert.equal(boardOf(stageOf(board)!), board)
  assert.equal(lastOf(board), endOf('dare', now))
  // One day more, for whoever was in the middle of it.
  const end = Date.parse(endOf('dare', now))
  assert.ok(isOpen(board, end + 3_600_000) && !isOpen(board, end + 25 * 3_600_000))
  assert.equal(stageOf(`${board}+`), null)
  assert.equal(stageOf(boardOf(dareStage(endOf('dare', now)))), null)
  // A day in the middle of one is no board.
  assert.equal(stageOf(board.replace(now, today(Date.parse(now) + 86_400_000))), null)
})

test('periods: weeks begin on Monday, everything has an end, and one follows the other', () => {
  for (const kind of ['daily', 'rush', 'dare'] as const)
    for (let i = 0; i < 40; i++) {
      const day = today(Date.UTC(2026, 11, 20 + i, 23, 59))
      const s = startOf(kind, day)
      assert.ok(s <= day && day < endOf(kind, day))
      assert.equal(startOf(kind, endOf(kind, day)), endOf(kind, day))
      if (kind !== 'dare') assert.equal(new Date(s).getUTCDay(), 1)
    }
})
