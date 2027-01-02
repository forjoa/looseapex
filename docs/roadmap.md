# roadmap

## v1: one car, one stage, excellent (shipped)

- three.js webgl2 + rapier, bundle under 3 mb gzip, adaptive resolution
- the crossover (awd), raycast vehicle + arcade layer, keyboard/gamepad/touch
- the pass: one mountain stage, asphalt/dirt/snow, 60–120 second runs
- clock, checkpoints, respawn with penalty, best-run ghost
- camera, engine/tyre sound, particles, skid marks — the feedback layer is in v1, not after it
- runs at 60 fps on integrated graphics, playable at 30 fps on an old phone

v1 is done when a first-time player opens the link, drives within ten seconds, finishes a run, and immediately restarts to beat their ghost. not before, and nothing else ships before that is true.

## v1.1: the loop (shipped)

- daily stage (seeded), share link per day
- challenge links with the run inside, no server

## v1.2: more to drive (shipped)

- second car (rally hatch)
- drift arena + scoring
- v1.1.1 on the way: the sense of speed

## v1.3: the board (shipped)

- leaderboard for the daily stage. needs a server and a database; the server replays the submitted inputs instead of trusting a time

## v2.0: off the road (shipped)

- offroad climb (the mesa) + baja truck

## v2.1: the coast (shipped)

- coastal road

## v2.2: the forest (shipped)

- forest rally, corner notes on every road, the boxer

## v2.3: the coupe (shipped)

- drift coupe, rear-wheel drive with power slides

## v2.4: rain and snow (shipped)

- weather variants with their own boards; dusk and mist were already the light of some daily stages and of the forest

## v2.5: the bike (shipped)

- motorcycle. the gate for the prototype was: no falls on flat ground at full lock, and expert times within eight seconds of the hatch on every stage

## v3.0: the highway (shipped)

- endless highway with traffic, chains, boost and goals; first person in every mode; a front page

## v3.1: rush hour (shipped)

- one highway a day with the same traffic for everyone, streaks across both daily modes, paint earned by driving

## v3.2: the police (shipped)

- a fine for living on the hard shoulder, and drivers who change lane without looking. both came out of the first evening with real players

## v3.3: legs (shipped)

- rally suspension on every car, a rider for the bike, and models a car person can name. from [suspension.md](suspension.md), [bike-physics.md](bike-physics.md) and [car-models.md](car-models.md)

## v3.4: the wheel (shipped)

- steering wheels with guided setup, from [wheel-support.md](wheel-support.md)

## v4.14 and v4.15: points and friends (shipped)

- apex points for all driving, and private leagues with a code. how they work and what they lead to: [points-and-leagues.md](points-and-leagues.md)

## v4.16: the garage (shipped)

- paints and power for points, tuned cars on boards of their own

## v4.17: the daily challenge (shipped)

- one road, one car, one mark a day, with a streak, a world board and the league's

## v4.21: the driving, third round, and the workshop (shipped)

- cars that turn without sliding, slides that keep their speed, a bowl that counts circles: [driving-feel.md](driving-feel.md)
- five to fifteen points per car, and engine swaps: [points-and-leagues.md](points-and-leagues.md)
- v4.26: rims, tyres, the W16 and something to save for, on the same page

## next, in this order

- more to buy, then seasons, in the order and with the limits of [points-and-leagues.md](points-and-leagues.md)

- tuning the highway with real players: how long they last, whether they go again, where it annoys
- a new car taken from the traffic, earned like the paint. it needs a chassis, a cockpit and tests of its own
- installable, and playable without a connection
- oncoming traffic, rain and fog on the highway, only if the highway proves to be what people come back for

## explicitly out

- real-time multiplayer (ghost/leaderboard instead)
- destruction / soft-body deformation
- licensed cars or brands
- installs, accounts required to play, energy systems, pay-to-retry
- webgpu as a requirement

## kill / pivot criteria

- if the car does not feel good after a focused tuning phase on the v1 stage, stop adding content and fix feel or stop; content cannot rescue handling
- if low-end performance cannot hold a playable floor with adaptive resolution, cut visual scope before cutting physics quality
- if nobody replays the daily stage after sharing it with real friends, the loop is wrong; change the loop before building more stages

## v4.22: one menu, one leaderboard, one profile (shipped)

- four modes with a line each, the challenge above them, one board for everybody ([modes](modes.md))
- names that belong to one player, accounts with a password, progress on every device ([accounts](accounts.md))
