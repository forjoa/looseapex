# remove steering assist — the car goes where you point it

Owner decision, 26 dec 2026: "habría que quitar del juego la dirección
asistida en la carretera, lo vuelve poco realista y satisfactorio" — the
steering assist on the highway makes it unrealistic and unsatisfying.
Remove it.

## what goes

- any auto-centering, lane magnetism, trajectory correction or
  straight-line stabilisation that steers the car for the player, in
  highway mode first and audited across every mode (daily, stages, drift,
  cruise when it lands). if a mode quietly helps the car hold a line, that
  help is deleted, not tuned down.
- no hidden countersteer: if the rear steps out, the player catches it or
  spins. that catch is the satisfaction the owner is asking for.

## what stays (this is physics and input, not assist)

- natural self-aligning behaviour that comes out of the raycast vehicle
  model itself (caster, tyre grip, weight transfer). the car may settle
  because physics settles it, never because code steers it.
- speed-sensitive steering lock: less lock at highway speed is how real
  cars feel, not an assist. keep it, tune it so lane changes at speed are
  precise and small inputs do small things.
- input smoothing / rate limiting for keyboard and touch, so a key tap is
  not an instant full lock. smoothing shapes the player's input; it must
  never add steering the player did not ask for, and never remove steering
  they are holding.
- wheel and gamepad analogue input stays 1:1 with the calibrated range
  (PR #5). a wheel player feels exactly what their hands did.

## feel targets

- highway: holding a lane is a continuous small job, like a real motorway.
  drifting toward the shoulder because you stopped paying attention is
  correct behaviour now.
- overtaking: the car goes where pointed, no rubber-band back to lane
  centre, no wobble correction after the lane change.
- rally cars stay rally cars (PR #2): soft, loose, catchable by hand.
  removing assist must not make cars nervous — if a car feels twitchy,
  fix lock curve and damping, do not re-add assist.
- cruise mode (PR #7) inherits this: calm comes from the road and the
  music, not from the game steering.

## acceptance criteria

- code audit note in the PR: every assist-like term found, where it lived,
  and confirmation it is removed in all modes, not just highway.
- hands-off test: at highway speed with no input, the car follows physics
  only — no invisible force returns it to lane centre.
- countersteer test: provoke a slide, recover only with manual opposite
  lock; no automatic catch.
- keyboard, touch, gamepad and wheel all still playable: a new player can
  hold a lane and overtake on keyboard, it just asks for their attention.
- optimisation unchanged: this deletes code, it must not add systems.
  bundle and low-end fps budgets hold; if removing assist changes
  leaderboard-relevant behaviour, note it in the changelog. determinism
  for ghosts/leaderboards intact.

## second round (v4.7)

taking the help off the highway also took the car's quickness: full lock moved it 0.6 m in half a second where it used to be 1.6 m, and half a thumb needed 1.7 s for a lane. the lock at speed is now larger and the highway tyres bite sooner: a lane in 0.8 s, 1.0 s with half a thumb, as in v3.4. nothing follows the road or straightens the car.
