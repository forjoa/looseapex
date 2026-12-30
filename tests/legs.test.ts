// Bug legs: a consolation prize. Earned once, kept, worn or not, and nothing but looks.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const kept = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } })
const { legs } = await import('../src/legs.ts')

test('legs: earned once, worn only by whoever has them', () => {
  legs.wear(true)
  assert.ok(!legs.got && !legs.on)
  kept.clear()
  assert.ok(legs.earn() && legs.got && !legs.on)
  assert.ok(!legs.earn())
  legs.wear(true)
  assert.ok(legs.on)
  legs.wear(false)
  assert.ok(legs.got && !legs.on)
})

test('legs: whatever stands in the store, the game starts', () => {
  for (const junk of ['', 'null', '[]', '7', '{', '{"on":true}']) {
    kept.set('looseapex:legs', junk)
    assert.ok(!legs.got && !legs.on, junk)
  }
})

test('legs: the simulation has never heard of them', () => {
  for (const f of ['vehicle', 'race', 'simulation', 'run']) assert.ok(!/legs|\bbug\b/.test(readFileSync(new URL(`../src/sim/${f}.ts`, import.meta.url), 'utf8')), f)
})
