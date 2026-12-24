# claude brief: looseapex v1

you are implementing looseapex. this brief is complete: you should not need to guess about the product, the player, or the constraints. read readme.md and docs/ first; this file is the contract.

## who this is for

- a solo developer building in public, learning by shipping. explain decisions briefly in commit messages and code comments where a choice is non-obvious.
- players: anyone with a link. low-end laptops, old phones, school chromebooks are first-class targets, not edge cases.

## product in one paragraph

a browser driving game covering rally, drift, offroad and snow through one parametrizable raycast-vehicle physics core. v1 is one awd crossover car on one mountain stage with asphalt, dirt and snow sections, a clock, checkpoints, respawn with penalty, and a ghost of the player's best run. the feeling of the car is the product.

## hard constraints

- full browser, no install, no account required to play
- three.js on webgl2; webgpu only as enhancement with automatic webgl2 fallback
- rapier physics (non-simd build for compatibility), raycast vehicle controller
- fixed-timestep physics (60 hz) with render interpolation; handling identical at any frame rate
- bundle under 3 mb gzip; adaptive resolution (render scale 0.6–1.0 by frame time)
- 60 fps target on integrated graphics, playable 30 fps floor on old phones
- controls: keyboard, gamepad, touch — all three in v1
- original low-poly car model, no licensed brands or badges

## build order

1. project scaffold: vite + typescript + three.js + rapier, static site, no backend
2. flat test ground + raycast vehicle + chase camera; drive it; tune until weight transfer and drift feel right on keyboard
3. arcade layer: speed-sensitive steering, turn assist, drift mode, brake assist, stability help (see docs/physics.md)
4. surfaces: per-wheel material from ground type, asphalt/dirt/snow parameter sets, particles and tyre sound per surface
5. the pass stage: terrain (procedural heightfield is fine for v1), road ribbon, props instanced, checkpoints, start/finish
6. game loop: countdown, clock, checkpoint order, respawn with penalty, best-run ghost recording/playback, restart in one key/tap
7. feedback: engine sound by revs/load, skid marks, dust/snow spray, camera lag and fov by speed
8. performance pass: adaptive resolution, quality auto-detect, test on the weakest device available, bundle size check

do not build: multiplayer, accounts, leaderboards with a backend, motorcycle, destruction, menus beyond start/restart/settings. daily stage and leaderboard are v1.1.

## acceptance criteria

- open link → driving within ten seconds, no instructions needed beyond on-screen controls hint
- first-time keyboard player finishes the stage without spinning out repeatedly
- handbrake drift is provokable and rescuable on asphalt, dirt and snow, and feels different on each
- ghost of best run plays back exactly; restart is instant
- frame rate holds target on integrated graphics; bundle under budget; report both numbers when claiming done

## working style

- small commits, each leaving the game runnable
- car parameters in one readable config file; tuning changes are config diffs with a note on what changed in feel
- when a trade-off appears between visual scope and physics quality or performance, choose physics and performance, and say so
- mermaid diagrams in docs when documenting systems; keep docs in english
