import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { loops } from '../src/audio/voices/loops.ts'
import { cars } from '../src/config/cars.ts'

test('voices: every car has its own, small, and never stretched far', () => {
  for (const { id, drivetrain: d } of Object.values(cars)) {
    // The roadster sings with the coupe's recording until it gets its own.
    const file = `src/audio/voices/${id === 'roadster' ? 'coupe' : id}.mp3`
    assert.ok(existsSync(file) && statSync(file).size < 300 * 1024, file)
    for (const [layer, most] of [['on', 0.23], ['off', 0.29]] as const) {
      const set = loops[id][layer]
      for (const [i, [rpm, from, length]] of set.entries()) {
        assert.ok(length > 0.5 && from > 0.05)
        // Whole engine cycles, or it would tick once per loop.
        const cycles = (length * rpm) / 120
        assert.ok(Math.abs(cycles - Math.round(cycles)) < 0.002, `${id} ${rpm}: ${cycles}`)
        if (i) assert.ok(Math.log(rpm / set[i - 1][0]) / 2 < most, `${id} ${layer}: ${set[i - 1][0]} to ${rpm}`)
      }
      assert.ok(set[0][0] <= d.idleRpm * 1.15 && set.at(-1)![0] >= d.maxRpm * 0.92, id)
    }
  }
})
