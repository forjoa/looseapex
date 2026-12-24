# research

december 2026. question: can one browser game cover rally, drift, offroad and snow, feel great, and run for anyone without a gaming pc?

short answer: yes, if it is one parametrizable vehicle core, not four games.

## references

- **rally vendetta** — solo dev, free on mobile and browser, a new stage every day, compete with friends. this is the product model: daily stage, clock, leaderboard, no real-time multiplayer.
- **countersteer** — supermoto sim, 8 km of real pyrenean pass above baqueira rebuilt from public terrain data. lesson: real elevation data makes mountains beautiful for free.
- **hardpack rally** — rally on steam. lesson: small rally games find an audience; scope discipline wins.
- **beamng (offroad mods)** — soft-body destruction physics. lesson: what not to attempt in a browser on low-end hardware. destruction is out.
- **browser motocross / gamelarp-style games** — console-feeling games in a tab. lesson: the link is the distribution; zero install is a feature players feel immediately.

## rendering: three.js + webgl2

- webgl2 runs in every current browser, including safari/ios and old chromebooks. webgpu is faster and prettier in new chrome/edge but excludes people; use it only as an enhancement with an automatic webgl2 fallback, never as a requirement.
- bundle budget: under 3 mb gzip total. real examples exist at 2.4 mb gzip running 60 fps on integrated gpus (three.js + cannon-es racer), and whole browser cities at 2.9–3.4 mb.
- low-end toolkit: adaptive resolution (render scale 0.6–1.0 driven by frame time), instancing for trees/rocks/cones, one directional light plus ambient, shadows only near the car or a fake blob shadow, fog to cut draw distance.

## physics: rapier (rust/wasm)

options compared:

| engine | size | vehicle | verdict |
| --- | --- | --- | --- |
| rapier | ~1.4 mb | raycast vehicle controller built in | **chosen**: fastest in browser, ccd, deterministic — determinism is what makes ghosts and leaderboards trustworthy |
| cannon-es | ~55–150 kb | raycast vehicle | fine for a prototype, pure js, easy debugging, weaker with many bodies |
| ammo.js (bullet) | 1–2 mb | vehicle + soft bodies | only if destruction were required; it is not |

notes:

- use the non-simd rapier build for compatibility; simd is faster but narrows browser support.
- with one vehicle, the physics engine is not the bottleneck; rendering is. choose rapier for determinism and headroom, not raw speed.
- fixed timestep (60 hz, substeps if needed) with render interpolation. physics must not depend on frame rate, or the car behaves differently on weak machines and leaderboards become meaningless.

## the all-in-one trick

one raycast vehicle, re-tuned:

- **rally car**: awd, medium suspension, grip split by surface
- **offroad**: longer suspension travel, softer springs, more ground clearance, lower gearing feel
- **snow/drift**: same car, surface parameters drop lateral grip; handbrake drops rear grip further
- **motorcycle**: two wheels plus lean is effectively a second game. explicitly v2, not v1. putting it in v1 is how this project dies.

surfaces are parameter sets applied per wheel from the material under the raycast: asphalt, dirt, gravel, snow, mud. that is the whole all-in-one mechanism.

## honest risks

- good physics is weeks of tuning numbers, not picking an engine. the tuning is the game.
- motorcycle done well is a second project.
- beamng-style destruction in a low-end browser: no.
- real-time multiplayer: expensive and fragile; ghost + leaderboard gives 90% of the social loop for 5% of the cost.
- scope creep across disciplines is the main failure mode. v1 is one car and one stage, excellent, before anything else exists.
