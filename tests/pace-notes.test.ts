import assert from 'node:assert/strict'
import { test } from 'node:test'
import { straight, thePass, turn, type Piece } from '../src/config/stage.ts'
import { stages } from '../src/config/stages.ts'
import { dailyStage } from '../src/sim/daily.ts'
import { currentNotes, paceNotes, type Note } from '../src/sim/pace-notes.ts'
import { buildRoad } from '../src/sim/road.ts'

const road = (...pieces: Piece[]) => buildRoad({ ...thePass, sections: [{ surface: 'dirt', width: 10, pieces: [straight(100, 0), ...pieces, straight(150, 0)] }] })
const say = (n: Note) => (n.kind === 'corner' ? `${n.side > 0 ? 'L' : 'R'}${n.grade}${n.extra && ` ${n.extra}`}` : n.kind)

test('corners are graded by how tight they are, and by which way they change', () => {
  assert.deepEqual(paceNotes(road(turn(160, 20, 0))).map(say), ['L1'])
  assert.deepEqual(paceNotes(road(turn(-60, 34, 0), straight(80, 0), turn(50, 100, 0))).map(say), ['R2', 'L5'])
  assert.deepEqual(paceNotes(road(turn(-45, 90, 0), turn(-60, 35, 0))).map(say), ['R2 tightens'])
  assert.deepEqual(paceNotes(road(turn(60, 35, 0), turn(45, 90, 0))).map(say), ['L2 opens'])
  assert.deepEqual(paceNotes(road(turn(5, 150, 0))), [])
})

test('crests are called, gentle hills are not', () => {
  assert.deepEqual(paceNotes(road(straight(14, 14), straight(50, -9))).map(say), ['jump'])
  assert.deepEqual(paceNotes(road(straight(60, 4), straight(60, -3))).map(say), [])
})

test('every road has notes: in order, one direction at a time, and in time to brake', () => {
  for (const stage of [stages.pass, stages.coast, stages.forest, ...['2026-12-24', '2026-12-25', '2027-01-06'].map(dailyStage)]) {
    const r = buildRoad(stage)
    const notes = paceNotes(r)
    assert.ok(notes.length > 6, stage.name)
    for (const [i, n] of notes.entries()) {
      assert.ok(n.to > n.from && (!i || n.from >= notes[i - 1].from))
      if (n.kind === 'corner') assert.equal(Math.sign(r.curvature[(n.from + n.to) >> 1]), n.side)
    }
    // From 100 km/h down to what a hairpin takes needs about 45 m.
    for (const n of notes.filter((x) => x.grade === 1)) assert.ok(currentNotes(notes, n.from - 22, 28).includes(n), `${stage.name} ${n.from}`)
  }
  assert.deepEqual(currentNotes(paceNotes(road(turn(90, 40, 0))), 0, 10), [])
})
