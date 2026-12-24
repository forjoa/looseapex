# looseapex

one browser game. every loose surface.

rally, drift, offroad and snow in a single link. no download, no install, no gaming pc required. open it, drive, chase the daily stage time, send the link to a friend and make them beat it.

## the idea

most driving games pick one discipline. looseapex is built around one vehicle physics core that can be re-tuned per surface and per vehicle, so a mountain rally stage, a snow drift arena and a dirt offroad climb are the same game wearing different parameters, not four games glued together.

the model is the daily stage: one short stage, one clock, one ghost of your best run, a leaderboard. retention without real-time multiplayer.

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
- [tracks](docs/tracks.md) — stage design, terrain, surfaces, daily stage system
- [cars](docs/cars.md) — vehicle roster, models, tuning parameters per surface
- [roadmap](docs/roadmap.md) — v1 scope, what is explicitly out, kill criteria
- [claude brief](docs/claude-brief.md) — complete handoff brief for the implementing developer

## status

research and design phase. no code yet. v1 is one awd car, one mountain stage, asphalt/dirt/snow, a clock and a ghost.
