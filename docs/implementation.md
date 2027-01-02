# implementation: how v1 is built

the simulation knows nothing about the browser. everything under `src/sim` runs in node, which is how the car is tuned and tested; everything under `src/render`, `src/audio` and `src/ui` only reads it.

```mermaid
flowchart LR
    I[keyboard / gamepad / wheel / touch] -->|Controls| R
    subgraph sim [src/sim, 60 hz, no DOM]
        R[Race<br/>countdown, clock, gates, penalty] --> S[Simulation]
        S --> V[Vehicle<br/>rapier raycast controller]
        A[Tyres<br/>slip angle to force] --> V
        T[Terrain + props<br/>from stage.ts] --> S
        R --> G[Recorder / ghost]
    end
    sim -->|state of the last two steps| W[View<br/>interpolated]
    sim --> H[HUD]
    sim --> AU[Audio]
    Q[Quality] -->|render scale, tier| W
```

## one physics step

```mermaid
flowchart TD
    A[read body: speed, slip, yaw rate] --> B[smooth the steering, speed-dependent lock]
    B --> C[per wheel: slip angle, load and surface]
    C --> D[tyre force sideways and along,<br/>together never more than the grip]
    D --> E[rapier updateVehicle: suspension only]
    E --> F[add what rapier leaves out:<br/>roll moment, rolling resistance per wheel, drag]
    F --> G[drag, brake help and yaw damping, then world.step]
```

things about rapier's vehicle controller worth knowing:

- it only holds the car up. its friction and side stiffness are set to zero, because its side force does not depend on the slip angle and it fades nothing once a wheel slides
- a new body needs one `world.step()` before the first `updateVehicle`, or the first impulse is NaN.

## tyres and sliding (v4.0)

`src/sim/tyres.ts` turns the angle between where a wheel points and where it goes into a force. it grows to the full grip at `peak`, then fades to `slide` of it. asphalt lets go early and keeps less, dirt and snow late and keep nearly all. what a wheel uses to drive or brake it does not have for cornering.

nothing in the code steers. what makes a slide start, hold and end:

- **handbrake**: the back wheels are locked and drag against the way they travel, so they hold nothing sideways and the car comes round
- **gas**: wheels that spin lose more of their side grip (`spin`), so gas keeps the tail out and lifting brings it back
- **weight**: load moves between the wheels through the springs, and grip follows load
- **countersteer**: the wheels turn further when you steer into the slide (`steering.counter`), so there is enough lock to catch it. only the range changes: with the hands off, they stay straight

### what was removed

the audit of every term that steered or held the car, in all modes:

| term | where it was | now |
| --- | --- | --- |
| turn assist: a torque towards the turn rate the steering asked for | `arcade.ts` | removed |
| drift controller: held a target angle, countersteered by itself | `arcade.ts` | removed |
| power slide and `sustain`: pushed a sliding car along | `arcade.ts`, `coupe.ts` | removed, the tyres do it |
| stability brake on the outer front wheel | `arcade.ts` | removed |
| sideways speed instead of an angle on the highway, straightening after a lane change | `sim/highway.ts` | removed, the wheels follow the hands |
| nose turned along the barrier after touching it | `sim/highway.ts` | kept: the answer of a wall, only while touching it |
| speed-dependent lock, eased keys | `vehicle.ts` | kept: they shape what the player asks for |
| yaw damping (`calm`, `steady`, `whirl`, `deep`) | `vehicle.ts` | new: slows any rotation, whichever way, and never starts one |
| extra braking, traction limit, drag of ploughing front tyres | `vehicle.ts` | kept: straight against the travel or along it, no turning |
| the rider's balance | `sim/rider.ts` | kept: without it a bike falls over. it leans where the bars say |

`tests/drift.test.ts` holds the hands-off test, the countersteer test, a full drifting lap of a bowl zone in five cars on keys and on a wheel, and drift against grip through a hairpin. `tools/feel.ts` measures turning and sliding.

## gears by hand (v4.1)

`vehicle.manual` is off unless the driver asks for it, and with it off not a bit of the physics changes. with it on, the pull depends on the revs (`TORQUE` in `vehicle.ts`): the average between two well-timed shifts is what the automatic gets, so 0 to 120 km/h is within 8 % either way and boards need no split. the clutch slips in the first two gears, higher ones bog down, the limiter stutters, short gears brake. a downshift that would over-rev is refused.

shifts are events in the trace (`BY_HAND`, `SHIFT_UP`, `SHIFT_DOWN`), like a respawn: they take no tick and replay exactly.

## engine sound (v4.1)

real recordings, looped at steady revs and crossfaded: see [engine-recordings.md](engine-recordings.md). `src/audio/engine.ts` only reads the car. the file of the car in use is fetched after the page, 185 to 229 kb; no other is.

## clock and ghost

the ghost is one frame per tick of the *clock*. a respawn adds 5 s to the clock and 5 s of standing still to the recording, so playback always shows where the best run was when its clock read the same as yours. frames are raw floats in localStorage: playback is exact, and a stage version in the key discards ghosts from an older route.

## daily stage

since v4.22 the road is new every monday instead of every day, and the rush hour as well: `config/periods.ts` maps a day to the first of its period, the generators stayed as they were.

```mermaid
flowchart LR
    D[utc date] --> H[seed: generator version, date, salt]
    H --> P[lay phrases: bend, sweep, esses,<br/>hairpin, jump, straight]
    P -->|runs into itself| H
    P --> C[check the real centreline:<br/>length, gap and cliff between legs, extent]
    C -->|fails| H
    C --> S[StageConfig, same shape as the pass]
    B[check-days: bots drive<br/>every coming day] -->|bad day| F[daily-fixes.ts: salt]
    F --> H
```

the generator writes the same config a person would, so terrain, props, gates and rules do not know the difference. the light (`moods.ts`) never touches grip. `GENERATOR` in `daily.ts` changes every road at once, past ones included: bump it only for a reason.

## challenge links

```mermaid
sequenceDiagram
    participant A as driver
    participant L as link
    participant B as friend
    A->>A: every tick: controls packed to 14 bits, then driven
    A->>L: run lengths, deflate, base64url after #r=
    Note over L: the part after # never reaches a server
    L->>B: decode, reject anything malformed
    B->>B: drive it again in a second world, a few ms per frame
    B->>B: finishes in the claimed time? ghost. otherwise refused
```

this works because the simulation is deterministic to the last bit in every browser. rapier's wasm already is; `Math.sin`, `exp` and `pow` are not, so `src/sim` uses [dmath.ts](../src/sim/dmath.ts) instead, built from operations ieee 754 defines exactly. **never call `Math.sin` and friends inside `src/sim`.**

`game.physics` names the version of the driving physics. inputs only mean something on the physics they were recorded on, so any change that moves the car must bump it, and links from older versions then say so instead of driving into a wall. the test `physics fingerprint` fails when that was forgotten.

the same property is what a leaderboard needs: a server can drive the submitted inputs itself and trust nothing else.

## the bowl

a `StageConfig` with an `arena` block: the short approach road is a normal stage, and `Terrain` presses a flat, rimmed bowl into the ground at its end. there are no gates; `DriftScore` runs inside the simulation step, so a replay scores exactly what the run did.

points per second = 100 x angle x speed x multiplier (1 to 6, one step per 1.6 s of sliding) x 2.6 inside the live ring. a pause of 1.3 s or hitting a barrel ends the chain; that is long enough to change direction. sliding once round the barrel closes the ring for 3000 x multiplier, twice that in one slide, and lights the next: [driving-feel.md](driving-feel.md). going back to the start costs 5 s of the 60.

what bots make of it (`node tools/arena-run.ts`): driving straight 0, donuts in one place 10 000 to 17 000, good drivers in the rings mostly 35 000 to 90 000. if donuts ever win, the zones pay too little.

## adding a car

a config next to `hatch.ts`, an entry in `cars.ts`, a `CarShape` in `src/render`. the start screen, ghosts and links pick it up. then: `CAR=id node tools/lab.ts`, `CAR=id node tools/sweep.ts '{}' 8`, `CAR=id node tools/check-days.ts`. a new car does not touch `game.physics`; changing an existing one does.

## leaderboard

when the handling changes every road gets a new board. the older ones stay in the database, and `GET /api/board` sends the best of each player on them as `before`: shown under the new rows, to read and not to race (v4.7.1).

```mermaid
sequenceDiagram
    participant G as game (github pages)
    participant F as function (vercel, frankfurt)
    participant D as postgres behind its gateway (neon)
    G->>F: board, name, key, inputs of the run
    F->>F: same src/sim: drive the inputs, about half a second
    Note over F: does not finish in the claimed ticks? refused
    F->>D: keep it if it beats this player's best
    F->>G: top ten and your place
```

the server never reads a time from the request; it reads one from its own simulation. what this proves is that the inputs give that time, not that a human pressed the keys: a bot can still post an honest run.

- **who you are**: a random key made in the browser. the database holds only its hash, which also marks your row. lose the browser's storage and you are a new player
- **what is stored**: name, car, result, inputs, date. no accounts, no email, no addresses (the limit of 20 posts a minute counts them in memory only)
- **boards**: `pass:1`, `bowl:1`, `day-2027-01-05:1`. a new stage version is a new board. days accept runs until the end of the next day
- **a stolen run**: posting inputs that are already on that board is refused
- **physics version**: the function and the game deploy from the same push. during the minute in between, the server answers `version` and the game asks for a reload

`server/handler.ts` takes a request and a query function, so tests run it against postgres in memory (pglite). `server/build.mjs` bundles it for vercel. there is no database password to keep: vercel signs an identity token for every request, and `server/gateway.mjs`, a small neon function next to the database, checks signature, project and environment before running a query. preview deployments are refused, so only `main` writes to the real boards. when a crowd finds that function asleep neon refuses the first requests, and `server/patient.ts` asks again for up to eight seconds: nothing had run, so nothing is written twice. the gateway is deployed by hand (`neon functions deploy db --src server/gateway.mjs --no-bundle`) and rarely changes. a new database needs `server/schema.sql` once. removing a name by hand: `delete from runs where name = '...'`.

## tuning table

numbers from `npm run lab` and `npm test`. keep this up to date when `car.ts` changes.

| 0-100 km/h / 100-0 | asphalt | dirt | snow |
| --- | --- | --- | --- |
| crossover | 4.7 s / 24 m | 4.8 s / 32 m | 5.5 s / 42 m |
| boxer | 5.0 s / 23 m | 5.2 s / 29 m | 5.9 s / 42 m |
| hatch | 4.3 s / 23 m | 4.6 s / 30 m | 5.4 s / 41 m |
| coupe | 4.5 s / 23 m | 4.8 s / 33 m | 5.8 s / 41 m |
| truck | 5.0 s / 26 m | 5.0 s / 28 m | 6.4 s / 45 m |

in the pass the expert bot needs about 90 s, the average one 105 to 115 s and the novice 130 to 230 s, with a respawn or two.

a hairpin on dirt or snow, drifted against gripped: from 2.7 % faster to 1.2 % slower, depending on the car. on asphalt gripping stays 0.6 to 3.4 % ahead.

what changed during tuning, and why:

| change | feel |
| --- | --- |
| steering key curve 1.0 to 1.8, release rate 7.5 to 10 | a tap at 110 km/h is a nudge instead of a lunge; straights stopped being a fight |
| yaw damping that grows with the turn rate and the angle (v4.0) | half a second of handbrake is a slide, not a spin |
| `steady` 1.8 to 0.6 (v4.0) | more of it kept fast corners from being taken at all |
| off-road grip up about 6 % | leaving the road costs time, not the run |

## sense of speed

speed is optical flow: things of a known size crossing the edges of the picture. a clean low-poly road has none, however fast the car goes. `node tools/speed-feel.mjs` measures it as the mean change per pixel between frames on the lower half of the picture.

| asphalt | 20 km/h | 60 | 100 | 140 |
| --- | --- | --- | --- | --- |
| v1.1.0 | 0.2 | 0.3 | 0.5 | 0.6 |
| v1.1.1 | 2.4 | 5.4 | 7.3 | 8.5 |

where it comes from: ground marks (`ground-detail.ts`), verge (`roadside.ts`), lens and height (`chase-camera.ts`), streaks (`speed-lines.ts`), wind and passing poles (`audio.ts`). marks stay one to three metres long: smaller ones move further than their own size per frame and flicker instead of flowing.

## performance

measured on a ryzen 5 5500u with integrated radeon, chromium. slower machines are simulated on it: no real one has been tried yet.

| simulated machine, 1366x768, the pass | v2.1.0 | v2.1.1 |
| --- | --- | --- |
| cpu 6x slower | 57 fps, scale 0.6 | 60 fps, full picture |
| gpu asked to draw every frame 30 times | 30 fps | 51 fps |
| no gpu at all (swiftshader) | 7 fps, never adapts | 22 fps |

| gpu time per frame, 1920x1080 | v2.1.0 | v2.1.1 |
| --- | --- | --- |
| the pass, high | 4.1 ms | 2.1 ms |
| the coast, high | 3.7 ms | 1.9 ms |

what made the difference:

- the ground marks worked out eight random numbers per pixel. they are now a 128x128 texture (`ground-detail.ts`)
- near things are drawn first (`renderOrder` in `view.ts`): car, props, verge, road, ground, peaks, sky. what is covered is skipped instead of painted over
- the clock and speed change 30 times a second, not 60: each change makes the browser lay out text
- static groups are placed once; three no longer walks through them every frame

`src/render/governor.ts` decides what to give up, from frame times alone. first render scale (1.0 to 0.5), then a tier: shadows, draw distance, particles. over twice the budget it does both at once. if none of it helps (a 30 hz display) everything is given back. a level that held for 15 s is remembered for 14 days, then guessed again. below 12 fps the game runs in slow motion rather than changing how the car handles.

when measuring: compare two builds in turns, never against an old number. an idle gpu lowers its clock and makes everything look equally expensive, so `tools/perf.mjs` draws 20 frames per sample. materials that share a shader hook share the program too: a constant baked into it comes from whichever is drawn first.

## checks

- `npm test`: the matrix from [cars.md](cars.md), race rules, determinism, bots pressing keys only
- `node tools/play.mjs [url]`: a full run in chromium with real key events, frame times, ghost after reload
- `node tools/devices.mjs [url]`: touch, gamepad, a make-believe steering wheel, pause, adaptive quality
- `node tools/check-days.ts [from] [days]`: bots drive every daily stage in advance
- `node tools/board.mjs`: the leaderboard end to end with its own server: post, get beaten, race the leader, leave
- `node tools/cruise.mjs`: a cruise from the menu: the screen empties, the speed holds, rain, photo, radio, nothing kept
- `node tools/gracias.mjs names.txt [word]`: the thank-you picture ([analytics](analytics.md))
- `node tools/board-live.mjs [query]`: the same on the real site with a run called "test", removed at the end
- `node tools/tour.mjs [url]`: screenshots of every place, car and screen, desktop and phone
- `node tools/arena-run.ts [seeds]`: what bots score in the bowl, per car
- `node tools/clip.mjs [url] [outDir] [cases]`: exports a clip in every mode, on a phone, without a gpu and in firefox, and takes the files apart (needs ffprobe)
- `node tools/loop.mjs [url]`: daily stage, sharing, and the same run replayed in chromium and firefox
- `tools/release.sh`: tag, push and publish the changelog section as a github release
- `node tools/speed-feel.mjs [url]`: how much the picture moves at 20, 60, 100 and 140 km/h
- `node tools/police.mjs [url]`: the police on a laptop, a phone both ways up and with reduced motion
- `node tools/highway-run.ts [runs] [minutes]`: how far bots of three skills get on the highway and what they score. `CAR=bike` picks the car
- `node tools/ride.ts ['{"suspension.stiffness":20}']`: whoops, a kerb, a hole, drops and weight transfer on a rig, per car. `CAR=a,b` picks them
- `node tools/bike.ts [wheelie|stoppie|whip|corner]`: the bike's moves, tick by tick
- `node tools/models.mjs [url] [outDir] [cars]`: every car from four sides
- `node tools/cards.mjs [url]`: takes the pictures on the front page again. build afterwards
- `node tools/slow.mjs url rate [phone|laptop] [n|software]`: frame rate on a simulated weak machine: slower cpu, every frame drawn n times, or no gpu
- `node tools/perf.mjs [url] [size] [stages] [tiers] [parts]`: what a frame costs, and which part of the picture costs it. `VIEW=inside` measures first person
- `node tools/mix.mjs [url] [out.raw]`: how loud wind, tyres and boost are next to the engine, by band. fails when they come within 8 dB of it on asphalt, 5 with the boost on
- `node tools/sound.mjs [url with ?stage=pass]`: the master bus is audible and follows the car
- `node tools/surface-sound.mjs [url]`: loudness and brightness of each surface, rolling and sliding
- `node tools/map.ts out.svg`: the route from above, and how close its legs get

## export clip (v4.9)

```mermaid
flowchart LR
    T[inputs of the run<br/>soFar] --> A[scout: driven without a picture<br/>length, best part, same last tick?]
    A --> P[partOf: which ticks]
    P --> F[film: driven again, picture by picture<br/>own world, own View, own Feel]
    F -->|canvas + hud| V[video encoder]
    F -->|when, how loud| S[offline audio, played at the end]
    V --> M[mp4 in memory]
    S --> M
    M --> O[share sheet or download]
```

- everything is in `src/clip`, one lazy chunk of 74 kB (the muxer is [mediabunny](https://mediabunny.dev), MPL-2.0). `src/clip/plan.ts` knows nothing of the browser and is tested in node
- `Rerun` in `sim/replay.ts` drives a trace one tick at a time; the challenge ghost and the server use the same one through `Replay`
- `src/feel.ts` holds dust, knocks, chimes and slow motion for the game and the clip alike. what is added to one is in the other
- a cruise keeps its inputs now, about ten a second and in memory only, and rounds them as every other mode always has. after an hour of cruising, the export first drives that hour again without a picture
- the sound is laid out before it is played: an offline context whose `currentTime` says what it is told. pausing the context on the way would be simpler, and firefox cannot
### cameras (v4.10)

```mermaid
flowchart LR
    S[scout: every tick of the run<br/>where the car was, what happened] --> T[track.ts]
    T --> C[cuts: where one shot ends<br/>moments in one piece]
    C --> D[direct: which camera, from where<br/>tries places, counts what it sees]
    W[set.ts: hills, trees, rocks,<br/>walls, traffic] --> D
    D --> P[pose: tick in, camera out]
    P --> V[picture]
    P --> H[hearing: loud, dull, left or right, higher or lower]
```

- all of it is in `src/clip` (`track.ts`, `set.ts`, `shots.ts`), about 5 kB of the lazy chunk, and runs in node: `tests/clip.test.ts`
- the scout has driven the whole run before the first picture, so a camera knows where the car is going to be. `pose` remembers nothing between pictures: the same at 30 and at 60 fps, and in slow motion
- places are tried out, about fifty for a tripod and four for anything that travels: what is seen along the line to the car, against the land, the crowns of the trees, rocks, houses and banners. a travelling camera that is blocked twice is not used
- a tripod waits where the car will come from, goes with it and lets it go. its lens keeps the car about the same size
- the pitch is the real one, 343 m/s against how fast the distance changes. it is applied to the engine recordings; the noise of tyres only gets louder and duller
- on the highway nothing flies: lamps, signs and tunnels. tripods stand at the barriers, 340 m of road are kept behind the car and the haze is nearer, because the road is only ever built around the car
- slow motion is 1.6 seconds of the run at half speed. the physics stay at 60 steps a second and the pictures fall between them, as they do on a fast screen
- `path` in the result is a number made from where the car was at every step: `tools/clip.mjs` checks that it is the same for every camera

`node tools/clip.mjs [url] [outDir] [cases]` exports every mode in a real browser and counts the pictures with ffprobe

## data and credits

terrain is procedural (seeded noise around the route), models, textures and sounds are generated in code. no third-party assets, so nothing to attribute beyond the libraries: three.js (mit), rapier (apache 2.0), mediabunny (mpl 2.0) and, only where the browser has no aac encoder of its own, ffmpeg's in wasm (lgpl 2.1).

## courses without a road (v2.0)

a stage with a `wild` block (`src/config/mesa.ts`) is built by the same code as a road, with four differences:

- the centreline is still there for gates, progress, respawns and bots, but nothing draws it. poles 24 m apart mark the edges of a 20 to 24 m wide course
- `Terrain.obstacles` adds what there is to drive over: waves across the sand (16 m apart, calm in bends), humps in the dirt, steps in the rock. all of it fades out within 7 to 20 m of a gate, because cars are put down there
- `Terrain.patch` lays sand on dirt and dirt on sand with the stage's noise. physics and colours read the same function, so what looks soft is soft
- `Terrain.cliffs` raises layered walls beside the course; `placeWild` puts boulders inside it but never within 2.5 m of the middle, so the middle always goes through

a surface can be marked `offroad`. each car has two multipliers for those, `tyres.offroad.grip` and `.rolling`: 1 for the crossover and the hatch, 1.27 and 0.32 for the truck. that is all the special treatment it gets; the rest is suspension, weight and tyres.

tyre smoke is `WheelEffects.smoke`: on dry asphalt, per wheel, `heat = slip of the tyre x angle of the car`, and heat sets how many puffs, how big, how long. puffs go into the same ring buffer as dust (700 slots, one draw call, animated in the vertex shader), a negative gravity marks them as smoke, and the quality tier keeps a share of them (0.3 to 1).

```mermaid
flowchart LR
    V[vehicle: slip, wheel slip] --> H[heat 0..1]
    H --> N[puffs per second, size, life]
    N --> D{quality tier<br/>keeps a share}
    D --> R[ring buffer, 700 slots]
    R --> G[one draw call]
```

fixed stages live in `src/config/stages.ts`. adding one there gives it a link, a button and a leaderboard; the server deploys from the same commit and can drive it at once.

expert bot, average of three runs, seconds:

| | crossover | hatch | truck |
| --- | --- | --- | --- |
| the pass | 87.8 | 87.1 | 89.8 |
| the mesa | 88.1 | 87.6 | 85.3 |

the first version had waves of 34 cm and ledges of 50. they threw the low cars on their roof about once every two runs, so they came down to 22 and 36, and heavier sand does the work of telling the cars apart. `STAGE=mesa node tools/rollover.ts` lists every rollover and where the car left the ground; a test keeps it at zero for a good driver.

## roads by the sea (v2.1)

a stage with a `sea` block (`src/config/coast.ts`) has water on the left of its road from start to finish. that only works if the route keeps heading roughly along +Z, so no hairpins.

- `Terrain.shore` lets the land end 11 m left of the road: a cliff where the road is high, a gentler slope to a beach where it is low. the side is the signed distance to the nearest piece of road, so it stays continuous past both ends
- under water `Race.checkStuck` slows the car hard, and after 50 ticks puts it back at the gate with the usual penalty. it is part of the rules, so replays and the server do the same
- `src/render/sea.ts` is one plane that follows the camera and a shader; ground that is deep under water is not built at all
- walls stand on the water side of every bend to the right wider than 1/260. they use the same colliders as the rails of the pass

expert bot: 79 s in the crossover, 78 s in the hatch, 83 s in the truck.

## the forest and the notes (v2.2)

a stage with a `woods` block (`src/config/forest.ts`) has trees along both sides. `room` is the distance to the first trunks, with up to 6 m more on the outside of corners. `mist` shortens the view, but never below 130 m: a slow machine must not see less of the road than it needs.

- `placeWoods` in `props.ts` lines the road first and fills the hills behind thinly. only trunks within 15 m of the road collide
- mist is what pays for the trees: 1.3 ms of gpu time at 1366x768 on high, the same as the pass
- mud is a surface like any other: grip 0.64, rolling 0.16

`src/sim/pace-notes.ts` reads the notes off the curvature and the slope of the road. a note shows 2.8 seconds ahead (40 m at least) and goes half way round the corner. a second one shows smaller when it follows within 30 m.

| grade | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| tightest radius up to | 26 m | 40 | 55 | 78 | 120 | more |

the bots used to stand against a tree with the throttle open until the clock ran out, which made the stage look much harder than it is. `backingOff` in `tools/bot.ts` lets them reverse. expert bots need about 87 s in all four cars; novices finish most runs, in 150 to 280 s.

## the coupe (v2.3)

`src/config/coupe.ts` sends four fifths of the drive to the back. the fifth at the front lets a held slide pull itself along; with none, it died on asphalt. it was all to the back until v4.0, with a set of numbers that pushed the car through its slides.

- 3 cm more suspension travel ended the last rollovers on the mesa (12 expert runs, none)

## rain and snow (v2.4)

`inWeather(stage, weather)` in `src/config/weather.ts` returns another stage: same seed, same route, other surfaces, light and id. everything that hangs from the id (board, ghost, link) follows without knowing about weather. `allStages` lists every stage with a board and the server verifies against that list. heights and gates are identical in all three, and a test checks it.

| surface | grip | rolling | |
| --- | --- | --- | --- |
| wet asphalt | 0.98 | 0.015 | lets go earlier and more gently than dry |
| wet dirt | 0.75 | 0.045 | |

- in the snow asphalt, dirt and mud all become `snow`, and the fields `deepSnow`. in the rain, snow that is already there stays
- `src/render/weather.ts` keeps about 1,200 drops or flakes in a box around the lens, in one draw call moved by the vertex shader. with reduced motion there are 60 % fewer
- the shorter view pays for it: at 1080p the pass costs 1.9 ms in the rain and 1.8 in the snow; the forest is 2.0 with snow and 2.1 without
- daily stages have weather from 2026-12-28 on, thrown with dice of their own so that no road or name before that day changes. bots drove all 242 wet or white days up to the end of 2028; two needed another road

expert bot in the hatch, seconds:

| | dry | rain | snow |
| --- | --- | --- | --- |
| the pass | 87 | 90 | 100 |
| the coast | 78 | 82 | 94 |
| the forest | 87 | 91 | 99 |

novice bots need two to four and a half minutes and up to four respawns, and one in thirty did not finish.

## the bike (v2.5)

`src/config/bike.ts` runs on the same vehicle as the cars: four rays, in two pairs 54 cm apart. a real single-track model has to be balanced by steering against the fall, and keys cannot do that. two optional numbers make the difference:

- `balance`: while a wheel touches the ground, a torque about the long axis holds the bike square to it. without it the prototype toppled on verges and side slopes, and novice bots needed up to 25 respawns
- `leans`: the most it leans, rad

cars have neither number. since v3.3 a third block, `rider`, does the riding: see [legs](#legs-v33).

| | asphalt | dirt | snow |
| --- | --- | --- | --- |
| 0-100 km/h | 4.3 s | 4.4 s | 6.2 s |
| 100-0 km/h | 25 m | 29 m | 35 m |
| handbrake drift peak from 65 km/h | 56 deg | 47 deg | 47 deg |

expert bot, seconds: the pass 88 to 91, the coast 79 to 81, the forest 85, the mesa 84 to 85. limits worth knowing:

- novice bots put it back on the road two to nine times a stage, and two of three did not finish the forest in five minutes
- daily roads are checked with the crossover. on 24 of them the bike finished every one, but four were outside the limits: an expert respawn, or over two minutes

## the highway (v3.0)

`src/config/highway.ts` holds every number: lanes, traffic, points, boost, medals.

- `sim/highway-path.ts` grows the road as you go, from a seed: straights and long bends, radius 630 m or more, never turning back on itself. the simulation is flat; hills are only drawn (`lift` in `render/highway-land.ts`)
- `sim/traffic.ts` moves the other cars. they keep their distance, signal before changing lane, and never close all four lanes: one that would complete a wall hangs back. a lane that is faster than the player fills from 170 m behind, any other from the horizon, so a player who stops is overtaken instead of left alone
- `sim/highway.ts` is the run itself. it has the same shape as a `Race`, and `sim/run.ts` picks one or the other; `race.terrain` is null on the highway
- steering is steering (v4.0): the wheels follow the hands and nothing brings the car back to its lane. the lock shrinks with the square of the speed (`rush.pull`), so a key is the same push sideways at any speed. all cars are levelled: the choice is taste, not an advantage

**fair and repeatable.** the first tick of a run carries a random number that seeds the traffic, and every change of the controls stirs it. so no two runs meet the same cars, but the inputs alone replay a run to the last bit, in chromium, firefox and on the server. a run ends after 15 minutes at the latest.

**points.** a pass under 1.25 m is close, under 0.5 m a shave, and passing cars on both sides within 0.9 s threads the needle. exact values are in `rush`.

**cost.** the land comes in chunks of 120 m written into buffers that are used again, a slice per frame, so there is no moment when a slow phone has to build a whole chunk. cars, lamps and glows are instanced.

| 1366x768 | highway | the forest | the pass |
| --- | --- | --- | --- |
| gpu per frame, high | 0.9 ms | 1.2 ms | 1.0 ms (first person) |
| draw calls, high | 57 | 102 | 214 (first person) |
| no gpu, cpu 4x slower | 34 fps | | 20 fps |

on a simulated phone with a cpu six times slower it holds 60 fps.

**first person.** `render/cockpit.ts` has a seat per car: where the eye is, the dashboard, the wheel, the mirrors. it cuts the roof and the inside of the doors out of the car's own model instead of loading another one. the view never touches the simulation.

**the front page** (`ui/home.ts`) is drawn over the real game with the chosen car on the road, at half the frame rate. a link with a stage, a day or a run in it skips the page.

## the police and the careless (v3.2)

- `patrol` in `sim/highway.ts` counts seconds with the middle of the car more than 7.1 m off the centre, on either side. the count goes down as fast as it goes up, so a second in a lane does not reset it. at 60 the police come; two seconds off the shoulder and they leave
- the fine per second is the speed in km/h (60 at least) times one, plus one for every full second of this chase, up to ten. while it runs there are no points for distance or passes, and the score stops at zero. a bot that holds the shoulder at full throttle for ten minutes made 956,000 points before and ends with none now
- `cutIn` in `sim/traffic.ts` waits 28 to 75 seconds of driving, then for a car in the next lane that the player reaches in 1.9 to 3 seconds, with a lane left free around it. it changes lane without its indicator. the better bots met one every 80 to 120 seconds, and in 30 runs none of them crashed into one
- `RULES` in `config/highway.ts` is the version of both boards. raise it when the same inputs would be worth something else. it does not touch the seed of the rush hour (`GENERATOR` in `sim/rush.ts`), so the day keeps its road

## rush hour and paint (v3.1)

`sim/rush.ts` makes a `StageConfig` out of a date (utc): seed of the road, where on it the run starts, and `cars`, the number that decides the traffic. everything else is the ordinary highway.

- on the highway one random source decides who turns up and what they do, and the controls stir it. in the rush hour the arrivals have a source per lane that nobody can stir: the same cars in the same order, whatever you do. when they change lane still depends on how you drive
- it starts as busy as an ordinary run is after 2.5 km
- the board is called `rush-2026-12-25:2`. like the daily stage it takes runs that day and the next
- `src/days.ts` keeps the best result per day for both modes. a streak needs either of them. the longest one is worked out from the days, so it cannot get lost
- `src/paints.ts` lists the paints and what they cost. a paint replaces the main colour of a car (and its darker sister) when the model is built: no extra material, no extra draw call. it is stored on the device and never sent anywhere: rivals are ghosts and have no colour

## legs (v3.3)

the specs are [suspension.md](suspension.md), [bike-physics.md](bike-physics.md) and [car-models.md](car-models.md). everything runs on the same raycast vehicle.

### suspension

- the spring is soft and the static sag is `g / (4 * stiffness)`, 11 to 20 cm. that is also how far a wheel can drop into a hole
- damping has two stages: `firm` raises compression and rebound with the square of the travel used, so small bumps go unnoticed and landings do not
- the last 40 % of the travel meets a progressive bump stop. the rebound damping grows with it, or the stop would throw the car back up
- `antiRoll` moves load between left and right, only while both wheels of the axle touch. it holds the roll, so the springs stay soft
- rapier turns unstable with damping above about 12, so `DAMPING_MOST` caps it
- `rideHeight(cfg)` and `standing(cfg)` in `car.ts` are where the body and the wheels are drawn at rest

before, a two metre drop threw the cars back up 40 to 70 cm, and the hatch and the coupe ended the whoops at 60 km/h on their roof. now nothing bounces and the body moves back up less than 10 cm.

expert bot, seconds, before and after:

| | crossover | boxer | hatch | coupe | truck | bike |
| --- | --- | --- | --- | --- | --- | --- |
| the pass | 87.6 / 87.5 | 88.4 / 88.2 | 87.1 / 86.8 | 88.6 / 89.0 | 89.8 / 89.5 | 88.7 / 86.1 |
| the coast | 79.5 / 79.1 | 81.0 / 80.8 | 78.3 / 77.9 | 77.5 / 77.4 | 83.5 / 83.1 | 80.1 / 77.0 |
| the forest | 87.3 / 87.2 | 87.5 / 87.3 | 86.5 / 86.3 | 90.6 / 89.7 | 87.3 / 86.9 | 85.2 / 85.8 |
| the mesa | 88.4 / 83.5 | 86.8 / 85.9 | 87.6 / 85.0 | 91.0 / 87.7 | 84.9 / 81.3 | 84.3 / 84.0 |

### the rider

`src/sim/rider.ts` is numbers in, numbers out, like the tyres. it is not a second rigid body: a joint costs solver time in every step, and a rider who can fall off needs a way back on. what the spec wanted to feel is there without it.

- **lean first**: steering asks for a lean, a spring takes an eighth of a second to get there, and the front wheel is given the angle that holds the lean it has. below 3.5 m/s the bars steer directly. on loose ground the rider adds bar when the bike runs wide, or it would push its front wheel straight on
- **wheelie**: a tug (handbrake and gas, straight on) gives a short push, then the gas holds it. too far, and the rider shuts the gas and stamps on the back brake
- **stoppie**: full brake in a straight line on ground that grips, for as long as there is speed
- **air**: gas, brakes and bars aim for an attitude. the rider looks down, works out when and where the ground comes, and takes most of a whip back before that
- **landing**: compared with the slope and with the way it travels. what is off costs up to 30 % of the speed and a wobble, never a fall
- **ground**: a bank under a leaning bike and the rut it digs hold it; full gas takes some of that away at the back

since v3.3.1 the highway rides the same bike. there full steering is `rush.pull` (13 m/s², 53 degrees) of lean. above 30 m/s the bike tips over more slowly (`lean.heavy`). the extra bar for running wide is felt over a tenth of a second: answered at once, it shook the bars at 100 km/h and up.

bots of three skills last about as long on it as in the truck and the coupe if they are average or novice, and shorter than in any car if they are experts. a bike needs more time to change lanes.

### pictures

- `bodywork.ts` has the hull, the cabin and the small parts; every car is one file on top of it. a car is one mesh plus lights, as before
- the rider is one skinned mesh with eleven stiff bones, so one draw call. hands and feet are solved every frame from where grips and pegs are. it costs 0.2 to 0.4 ms of cpu per frame; the cars cost what they did
- fork, swingarm and bars move on their own. ghosts have no recorded pose, so theirs is worked out from how the bike turned
- the coupe's lamps come up on the highway at night, in tunnels, and under a low or weak sun

## steering wheels (v3.4)

the spec is [wheel-support.md](wheel-support.md). `src/input/wheel.ts` has no browser in it, so `tests/wheel.test.ts` can push it around.

- a `WheelMap` says which axis steers and where left and right are, and gives every pedal and button a `Source`: a button, or an axis with the value at rest and the value pushed. two pedals on one axis are two sources that go opposite ways, nothing special
- `Calibration` asks for one control at a time. pedals and buttons are pushed **and let go**, which shows both ends whatever the driver calls rest. the wheel is turned and held, and how far is up to the driver: that is full lock
- browsers report 0 for a pedal that has not moved yet, which would be half gas. a pedal that rests elsewhere counts as released until it says something else
- `GamepadInput` reads a device through its map if it has one, and as a standard gamepad if not. maps live in `localStorage` under the id of the device
- a run stores steering in 31 steps to each side and pedals in 7, as for any stick. finer would change the format of every link
- a wheel and pedals that plug in as two devices are not supported

## the menu in tabs, and what sleeps behind the hills (v4.8)

- the menu had 27 buttons in sight, and four circuits hidden behind the card of the fifth. `groups` in `src/ui/home.ts` is now the one list: four tabs, and only the cards of the open one are in the page. every tab fills the same room, so nothing under it moves. a new road is one line there
- one button for the board, of the road that is chosen, in place of one per card
- `src/render/giant.ts`: four and a half seconds sideways, with at most half a second between slides, wake it, once a run, on any road with hills. it is a ground-up design of ours and stays that way: no name and no face that belongs to a film
- it hangs from the sky like the painted peaks: no shadow, no light, no physics, about 700 triangles in six draw calls, built the first time it is needed. nothing in the simulation knows about it, so ghosts and boards do not either
