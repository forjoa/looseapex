// Key-only drivers of different skill must get down the mountain. Several seeds each.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { keyboardBot, skills } from '../tools/bot.ts'
import { newRace } from './helpers.ts'

// Nothing slows a novice down or turns the car for them: they go off once or twice more than they used to.
for (const [name, seeds, maxTime, maxRespawns, maxSpins] of [['expert', 2, 95, 0, 0], ['average', 5, 135, 1, 0], ['novice', 6, 200, 3, 1]] as const)
  test(`${name} driver finishes`, () => {
    const race = newRace()
    let [time, respawns, spins] = [0, 0, 0]
    for (let seed = 1; seed <= seeds; seed++) {
      race.restart()
      const bot = keyboardBot(race, skills[name], seed)
      let missed = false
      let idle = 0
      let spun = false
      race.onEvent = (e) => { if (e.type === 'missed') missed = true }
      while (race.phase !== 'finished' && race.clock < 60 * 420) {
        race.step(bot())
        const v = race.vehicle
        const speed = Math.hypot(v.forwardSpeed, v.sideSpeed)
        const angle = Math.abs(Math.atan2(v.sideSpeed, v.forwardSpeed))
        if (speed > 3 && angle > 1.75 && !spun) { spins++; spun = true }
        if (angle < 0.5) spun = false
        idle = race.phase === 'racing' && speed < 1 ? idle + 1 : 0
        if (missed || idle > 180) { race.respawn(); missed = false; idle = 0 }
      }
      assert.equal(race.phase, 'finished', `seed ${seed} got stuck at gate ${race.next}`)
      time += race.clock / 60 / seeds
      respawns += race.penalties / seeds
    }
    const line = `${time.toFixed(1)} s, ${respawns.toFixed(1)} respawns, ${(spins / seeds).toFixed(1)} spins per run`
    console.log(`${name}: ${line}`)
    assert.ok(time < maxTime && respawns <= maxRespawns && spins / seeds <= maxSpins, line)
  })
