# suspension upgrade: every car is a rally car

reference: beamng trophy truck reel (609k views): long-travel suspension soaking desert whoops at speed, launching, barrel-rolling, landing on its wheels and driving on. we cannot and should not copy beamng soft-body, but the suspension language is the lesson: wheels travel a lot, independently, and the body stays composed while the wheels do the work.

product decision from the owner: **every car in looseapex is a rally car.** no stiff road-car setups. even the coupe and the crossover get long travel, soft initial response and proper rebound control. personality comes from how much travel and how it is damped, not from one car being a track car.

## what to improve

1. **more travel, visible.** increase suspension rest length and travel on all cars; wheel meshes must move through that travel. a wheel dropping into a hole and the body staying level is the money shot.
2. **two-stage damping.** soft in the first part of travel (small bumps disappear), firmer near full compression (landings and big hits do not bottom out harshly). rebound slower than compression so the car settles in one movement, no pogo.
3. **bump stops.** progressive resistance in the last part of travel instead of a hard limit; bottoming out should thud, not bounce or clip through terrain.
4. **anti-roll without stiffness.** keep body roll readable (it communicates weight transfer) but controlled: roll bars tune roll, springs stay soft. do not fix roll by stiffening everything.
5. **landing behaviour.** jumps land with compression, a beat, then rebound to ride height. landing on one wheel first should not flip the car by itself; the other wheels catch it.
6. **whoops and washboard.** at speed over repeated bumps the car should skim with wheels cycling, body calm. if it porpoises or swaps ends, rebound is wrong.
7. **per-car character within rally:**
   - crossover: balanced gravel setup, medium travel.
   - hatch: shorter travel, quicker rebound, nervous and alive.
   - coupe: lowest ride height of the set but still rally-soft; drift comes from rear grip, not stiff springs.
   - truck: maximum travel, softest, trophy-truck language; wallows on asphalt by design.
   - boxer/bike: bike follows docs/bike-physics.md; boxer keeps its own tune but rally-soft.

## acceptance criteria

- driving over the roughest section of each stage at full speed: wheels cycle visibly, body stays composed, no porpoising, no random flips from single-wheel hits.
- big jump landing: compress, settle once, drive on. no second bounce, no terrain clipping.
- body roll and pitch still communicate weight transfer in corners and braking.
- lap/stage times stay comparable: determinism and ghost/leaderboard integrity unchanged; if suspension changes alter times materially, note it in the changelog.
- bundle and fps budgets unchanged; tuning lives in car config files with feel notes per change.

## out of scope

- soft-body deformation, damage, suspension breakage, adjustable setup menus for players. fixed rally tunes per car.
