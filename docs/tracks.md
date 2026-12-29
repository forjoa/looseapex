# tracks and stages

## design principle

a stage is a question the physics answers. every stage must teach or test one thing: braking into hairpins, holding a drift on snow, climbing loose dirt without losing momentum. if a stage is just scenery, cut it.

short beats long: 60–120 seconds per stage. a daily stage a player can attempt ten times in fifteen minutes creates the loop; a ten-minute stage creates tourists.

## how a stage is built

```mermaid
flowchart LR
    A[real elevation data<br/>or procedural heightfield] --> B[terrain mesh<br/>low poly, vertex colours]
    B --> C[road ribbon<br/>spline over terrain]
    C --> D[surface segments<br/>asphalt / dirt / gravel / snow / mud]
    D --> E[props instanced<br/>trees, rocks, barriers, signs]
    E --> F[checkpoints + start/finish<br/>ghost recording points]
    F --> G[daily stage config<br/>seed, weather, palette, car]
```

- **terrain**: real elevation data for hero stages (pyrenean passes, alpine switchbacks), procedural heightfields for arenas and daily variants. heightfield collider in rapier; visual mesh can be lower resolution than the collider where it does not affect driving.
- **road**: a spline ribbon draped on the terrain, width varying by section (wide fast sweepers, narrow hairpins). banking on selected corners. edge treatment (gravel strip, snow bank, drop) communicates risk before the player feels it.
- **surfaces**: every road segment and off-road area carries a surface type. physics, particles, sound and skid marks all read from it. mixed-surface stages (asphalt into dirt into snow) are the signature of the game.
- **props**: instanced trees, rocks, barriers, marshal posts, signs. props near the road are collidable (simple shapes); far props are decoration only. a corner's braking reference should be a visible object, not a guess.
- **checkpoints**: ordered gates for timing integrity and respawn points. falling off the mountain respawns at the last checkpoint with a time penalty, never a full restart.

## stage roster (in build order; all in the game)

1. **the pass** (v1) — pyrenean-style mountain stage: asphalt hairpins up top, dirt section mid-way, snow near the summit. one stage that shows all surfaces and the whole physics range. 90 seconds for a good run.
2. **daily stage** — generated/variant stage from a seed: same terrain family, different route, weather and palette each day. this is the retention engine; build the generator after stage 1 feels right, not before.
3. **drift arena** — open snow/dirt bowl with cones and scoring zones. pure sliding practice, teaches the handbrake.
4. **offroad climb** (the mesa) — loose dirt and rock, long-travel suspension setup, momentum management, no road at all.
5. **coastal road** — fast asphalt sweepers, sea on one side, golden hour. the speed stage.
6. **forest rally** — narrow dirt between trees, fog, pace-note style corner indicators.

7. **the highway** (v3.0) — four lanes of traffic without an end. not a stage against the clock but one life for points.
8. **rush hour** (v3.1) — the highway of the day, the same for everyone.
9. **the serpent** (v4.8) — asphalt that never stops turning, 900 degrees to the kilometre. asked for by álvaro, 27 dec: the roads were "very straight", and boring for it. he was right about the coast (244) and half right about the pass (627). gates stand on the short straights between bends, never where the last corner throws a beginner out.
10. **the touge** (v4.20) — a mountain road in japan, driven downhill. asked for in the comments. its question is weight: every hairpin arrives with the hill still pushing. 727 degrees to the kilometre, five hairpins of 20 m, 87 m down. day or night
11. **the docks** (v4.20) — the rules of the bowl on asphalt: a container terminal, six zones, a few boxes to go round, the sea behind a low wall. day or night
12. **xalapa** (v4.20) — xalapa, veracruz, asked for by people who live there. inspired by the place, not a map of it: the cathedral with one tower, streets of painted houses, los lagos, macuiltépetl, coffee on the way to coatepec. the climb is `wet`, because the chipichipi never lets it dry

## places

what belongs to one place in the world hangs from `land` in the stage. the simulation decides where things stand, since a car can hit them; the picture only draws them.

```mermaid
flowchart LR
    S[StageConfig.land<br/>japan, port, xalapa] --> T[terrain<br/>quay, lake, higher hills]
    S --> P[placeThings<br/>src/sim/things.ts]
    T --> P
    P --> C[box colliders<br/>same on the server]
    P --> M[ThingsMesh<br/>one draw call per kind and block]
    S --> K[mountains people know<br/>on the skyline]
    H[day or night<br/>chosen in the menu] --> M
    H --> L[light and sky]
    H -. never .-> B[board, ghosts, clock]
```

- a new thing is a shape in `src/render/things-mesh.ts` and, if a car should feel it, a box in `src/sim/things.ts`
- nothing thin that collides stands right behind a rail: a car over the rail would be caught between the two. bots of all levels drive every stage in the tests to find such traps
- night costs no lights: discs on the ground under the lamps, and lamps that glow by themselves

## daily stage system

- one stage per day, same for everyone, seeded so it is identical on every device
- attempts unlimited, best time counts; ghost of your best run and optionally the leaderboard leader's ghost
- share link encodes the day; a friend opens it and is driving the same stage in seconds
- streaks and weekly totals for retention; no energy systems, no pay-to-retry, ever

## open world: not v1, semi-open instead

decision: no true open world in v1. a full open world multiplies terrain streaming, collision, props, respawn and performance problems before the car even feels good, and it dilutes the daily-stage loop that makes people come back.

instead, stages are **semi-open corridors**: the road is the racing line, but the terrain around it is drivable, shortcuts and off-road lines exist where the terrain allows, and checkpoints (not walls) define a valid run. the drift arena and offroad climb are fully open bowls. it feels free without paying open-world costs.

open world becomes a v2 question only if the daily loop proves people return; then it is built as streamed terrain chunks around the car, reusing the same stage pieces, never as one giant loaded map (that breaks the low-end promise).

## real roads

decision: real terrain, real road geometry where public data allows, fictional names and branding.

- elevation from public terrain datasets; road centreline from openstreetmap geometry for hero stages (a real pyrenean pass is the dream stage)
- the stage is presented as inspired-by, with invented name and signage; no real place branding, no copied maps artwork
- geometry is simplified and widened where gameplay needs it: a real 4 m road is miserable at game speed, so hairpins get room, braking references get added, surfaces can change where the real road does not
- attribution for open data sources lives in the repo and in-game credits, per their licences (odbl for osm)

real data is a starting point for beauty and believable corners, never a constraint that makes the driving worse.

## fairness and integrity

- fixed-timestep deterministic physics makes times comparable across devices
- checkpoint order enforced; cutting a corner that skips a gate invalidates the run, cutting within the gates is racing
- respawn penalty fixed and visible
- leaderboard entries store the ghost/input trace so suspicious times can be replayed
