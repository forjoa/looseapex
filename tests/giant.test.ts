// Nobody has to find it, but whoever does gets the whole dance.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { danceAt, Giant } from '../src/render/giant.ts'

test('one arm moves on every beat, first one side and then the other, and it ends on the hips', () => {
  for (let b = 1; b < 10; b++) {
    const [was, now] = [danceAt(b - 1), danceAt(b)]
    assert.equal(Number(was.left !== now.left) + Number(was.right !== now.right), 1, `beat ${b}`)
    assert.ok(b % 2 ? was.right !== now.right : was.left !== now.left)
  }
  for (const b of [10, 12, 14]) assert.ok(danceAt(b).hips && danceAt(b).left === 'hip' && danceAt(b).right === 'hip')
  assert.ok(danceAt(15.5).jump > 0.9 && danceAt(14.9).jump === 0)
  assert.equal(danceAt(16).turn, 1)
})

test('it comes up where it is called, dances two rounds, and goes back to sleep by itself', () => {
  const giant = new Giant(new Vector3(0.5, 0.6, 0.6).normalize(), false)
  const beats: number[] = []
  giant.onBeat = (b) => beats.push(b)
  assert.ok(!giant.awake)
  giant.wake(Math.PI / 2)
  giant.update(0, Math.PI / 2)
  assert.ok(giant.group.position.x > 500 && Math.abs(giant.group.position.z) < 1)
  let seconds = 0
  for (; giant.awake && seconds < 60; seconds += 1 / 60) giant.update(1 / 60, Math.PI / 2)
  assert.deepEqual(beats, Array.from({ length: 32 }, (_, i) => i))
  assert.ok(seconds > 20 && seconds < 26, `${seconds}`)
  let triangles = 0
  giant.group.traverse((o) => { const g = (o as { geometry?: { attributes: { position: { count: number } } } }).geometry; if (g) triangles += g.attributes.position.count / 3 })
  assert.ok(triangles < 1200, `${triangles} triangles`)
})

test('whoever keeps turning meets it again, and never sees it move over', () => {
  const giant = new Giant(new Vector3(0, 1, 0), false)
  giant.wake(0)
  let [seen, look] = [0, 0]
  const off = () => { const a = Math.atan2(giant.group.position.x, giant.group.position.z) - look; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) }
  for (let i = 0; i < 60 * 20; i++) {
    look += 0.8 / 60
    const [was, x] = [off(), giant.group.position.x]
    giant.update(1 / 60, look)
    if (Math.abs(giant.group.position.x - x) > 20) assert.ok(was > 1.2 && off() > 1.2)
    if (off() < 0.8) seen++
  }
  assert.ok(seen > 60 * 10, `${(seen / 60).toFixed(1)} s in sight`)
  // And whoever stopped with their back to it.
  giant.sleep()
  giant.wake(0)
  look = Math.PI
  for (let i = 0; i < 60 * 3; i++) giant.update(1 / 60, look)
  assert.ok(off() < 0.5, `${off()}`)
})

test('a hill in the way: it stands in front of it, and looks as large as ever', () => {
  const giant = new Giant(new Vector3(0, 1, 0), false)
  giant.wake(0)
  for (let i = 0; i < 60 * 4; i++) giant.update(1 / 60, 0)
  const large = giant.group.scale.x / giant.group.position.z
  for (let i = 0; i < 60 * 3; i++) giant.update(1 / 60, 0, () => 130)
  assert.ok(Math.abs(giant.group.position.z - 130) < 1)
  assert.ok(Math.abs(giant.group.scale.x / giant.group.position.z / large - 1) < 1e-6)
})
