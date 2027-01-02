# looseapex

one browser game. every loose surface.

rally, drift, offroad, snow and an endless highway in a single link. no download, no install, no gaming pc required. open it, drive, chase the challenge, send the link to a friend and make them beat it.

## the idea

most driving games pick one discipline. looseapex is built around one vehicle physics core that can be re-tuned per surface and per vehicle, so a mountain rally stage, a snow drift arena and a dirt offroad climb are the same game wearing different parameters, not four games glued together.

the model is one short run: one clock, one ghost of your best, one leaderboard for everybody. retention without real-time multiplayer.

## non-negotiables

- **full browser.** a link is the whole distribution. if it needs an install, it failed.
- **anyone can play.** low-end laptops, old phones, school chromebooks. target: stable 60 fps on integrated graphics, graceful 30 fps below that, bundle under 3 mb gzip.
- **physics first.** the game lives or dies on how the car feels. graphics serve the feeling, never the other way round.
- **style over realism.** low poly, strong palette, golden light, fog. a deliberate look that runs everywhere beats attempted realism that runs nowhere.

## stack (decided, see docs/research.md)

- three.js on webgl2 (webgpu only ever as an enhancement with a webgl2 fallback)
- rapier physics (rust/wasm): raycast vehicle controller, determinism for ghosts and leaderboards
- fixed-timestep physics with render interpolation, so the car behaves identically on every machine
- adaptive resolution: render scale drops before frame rate does

## docs

- [research](docs/research.md) — why this stack, what the references teach, honest risks
- [physics](docs/physics.md) — how satisfying driving actually works, layer by layer
- [graphics](docs/graphics.md) — looking beautiful on weak hardware
- [modes and boards](docs/modes.md) — what there is to drive, what changes when, one leaderboard for everybody
- [accounts](docs/accounts.md) — guests, names, passwords, progress on every device, and their limits
- [tracks](docs/tracks.md) — stage design, terrain, surfaces, daily stage system
- [cars](docs/cars.md) — vehicle roster, models, tuning parameters per surface
- [roadmap](docs/roadmap.md) — v1 scope, what is explicitly out, kill criteria
- [implementation](docs/implementation.md) — how v1 is built, tuning table, measurements
- [claude brief](docs/claude-brief.md) — complete handoff brief for the implementing developer

## play

**[forjoa.github.io/looseapex](https://forjoa.github.io/looseapex/)** — pick a road, press play.

| | keyboard | gamepad | touch |
| --- | --- | --- | --- |
| steer | A D / left right | left stick | slide left thumb |
| gas / brake, reverse | W S / up down | RT / LT | gas / brake pads |
| handbrake; boost on the highway | space | A or RB | drift or boost pad (keeps the gas on) |
| first person or behind | F | right stick | eye button |
| last checkpoint (+5 s) | C | Y | flag button |
| restart | R | menu | arrow button |
| leaderboard, also of any road from the menu | L | on screen | chart button |
| settings, pause | Esc | view | sliders button |
| in the menu: road, tab | left and right, up and down | X | on screen |
| back to the menu | M | on screen | on screen |
| change stage: the highway, rush hour, the pass, today, the serpent, the coast, the forest, the mesa, the bowl, the touge, the docks, xalapa, the circuits (before or after a run) | T | X | buttons |
| gears, if you set them to manual | E up, Q down | RB, LB (A is the handbrake) | + and - |
| change car: twelve of them, crossover first (before or after a run) | V | LB | buttons |
| change weather on the pass, the coast and the forest: dry, rain, snow (before or after a run) | B | d-pad up | buttons |

**a steering wheel** works too: plug it in, press something on it, and set it up in settings. it takes a minute, once.

**the highway** never ends, you do. pass close to build the chain and fill the boost, and keep out of everyone's boot. on a phone the gas is always on: steer with the left thumb, boost and brake with the right. a minute on the hard shoulder brings the police, and they take points until you are back in a lane.

**rush hour** is the highway of the week: everyone in the world meets the same cars, and on monday there are others. any finished run, or a kilometre of highway, keeps your streak alive. streaks and highway goals earn paint for your cars.

**the coast** is for going fast. the sea is on your left and there is not always a wall.

**the forest** is narrow and misty. you cannot see the next corner, so read the note at the top: 1 is a hairpin, 6 is barely a corner.

**the bike** turns because it leans, so ask a moment early, and brake before you turn. gas and handbrake in a straight line lift the front; in the air the gas lifts the nose, the brakes drop it and steering throws it sideways. let go before you land.

**yours** in the menu holds what people asked for: the touge and the docks in japan, by day or by night, and xalapa, veracruz. the night has no board of its own, it is only light.

**rain and snow** are other stages on the same road, with their own boards. brake earlier: wet asphalt lets go sooner, wet dirt is soap, and in the snow you start turning before the corner does. the new road of the week picks its own weather.

**the mesa** has no road, only gates. pale ground is soft and slow, red ground is hard. take the truck.

**the bowl** is 60 seconds of sliding for points: hold the slide to raise the multiplier, do it inside the glowing ring for double.

**cruise:** three endless roads, by day's end or by night, with no clock, no score and nothing to lose. put your own playlist on, choose how quiet the car is, and after a few seconds the screen is only road. X holds your speed, B rain, H horn, G lamps, O photo, L music and light ([how](docs/cruise-mode.md)).

**flying laps:** circuits follow the shape of real ones, under names of our own ([how](docs/circuits.md)). road shapes © [openstreetmap contributors](https://www.openstreetmap.org/copyright).

**close your eyes, which car is this?** every engine is a real one: recordings of a flat four on a dyno, a rally boxer, a small turbo, a diesel, three straight sixes, a V8, an electric motor and a single, cut into loops and put back together by the revs. where they come from: [engine recordings](docs/engine-recordings.md).

**apex points:** slides, near misses, pace and clean runs all pay into one wallet, whatever you drive. they buy paint, rims, tyres, points for your cars and engines up to a W16, and every run counts on the global leaderboard ([how](docs/points-and-leagues.md)).

**accounts:** you play as a guest with a name of your own. a name and a password take your points, cars and paints to any other browser ([how](docs/accounts.md)).

**friends league:** a private table for you and whoever you send the link to. points from all driving, bests on every road, a new start every Monday if you like. a nickname and a code ([how](docs/points-and-leagues.md)).

to drift: turn in, tap the handbrake, keep the gas on, and steer into the slide to hold it. more gas opens it, lifting closes it. nothing steers for you: the catch is yours.

## develop

```sh
npm install
npm run dev      # local server
npm test         # handling matrix, race rules, determinism, bots of three skill levels
npm run lab      # handling numbers per surface on a flat pad
npm run build && npm run size
node server/dev.ts   # the leaderboard on localhost:8787, database in memory. VITE_BOARD points the game at it
```

car feel lives in [src/config/car.ts](src/config/car.ts) and [hatch.ts](src/config/hatch.ts) and [truck.ts](src/config/truck.ts) and [bike.ts](src/config/bike.ts), the arena and its scoring in [arena.ts](src/config/arena.ts), the highway, its traffic and its points in [highway.ts](src/config/highway.ts), what driving pays in [economy.ts](src/config/economy.ts), surfaces in [src/config/surfaces.ts](src/config/surfaces.ts), the routes in [src/config/stage.ts](src/config/stage.ts) , [coast.ts](src/config/coast.ts), [forest.ts](src/config/forest.ts) and [mesa.ts](src/config/mesa.ts), rain and snow in [weather.ts](src/config/weather.ts). how the pieces fit: [docs/implementation.md](docs/implementation.md).

## status

v4.25: warm light with the sun in the paint, fifteen vehicles with points to give out, first person everywhere, an endless highway through traffic and a rush hour every week, the pass, a new road every week, a fast road by the sea, a rally in the woods with corner notes, a desert climb without a road, a drift arena, challenge links that carry your run, a vertical video of any run at the press of a button, filmed from the roadside, from the air or cut together by itself, private leagues for friends, and leaderboards that drive every run again before believing it. what changed and when: [changelog](CHANGELOG.md) and [releases](https://github.com/forjoa/looseapex/releases). what comes next: [roadmap](docs/roadmap.md).
