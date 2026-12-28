# modelled cars

The cars are modelled in Blender and fetched as files. Spec: `docs/car-visuals-v2.md` (PR #26). The boxer went first, as a prototype; the owner judged it blind on 28 dec 2026: "están geniales". The other five followed the same route, one by one, and all six are in the game since v4.13.5. The bike keeps the shape it has.

## the cars

| car | triangles on screen | file | since |
| --- | --- | --- | --- |
| boxer | 19.8k | 97 kB | v4.13.0 |
| coupe | 16.5k | 78 kB | v4.13.1 |
| crossover | 21.8k | 102 kB | v4.13.2 |
| hatch | 18.3k | 87 kB | v4.13.3 |
| truck | 20.6k | 108 kB | v4.13.4, wheels closed at the back in v4.13.6 |
| roadster | 15.5k | 74 kB | v4.13.5 |

Made by the scripts in `tools/models-src/`, see the readme there. A CC0 model was looked for once, for the boxer, and none was found; after the owner's verdict the others were modelled here from the start.

## in the game

- `src/render/car-glb.ts` fetches loader, decoder and model after the first picture, and only for a car that has a model. The car built in code is on screen until then, and stays if anything goes wrong on the way.
- the paint shop colours the paint and nothing else: the paint has a mesh and a material of its own, everything else shares one, with roughness and metal in the vertices
- the coach is the same object as before, so roll, pitch and dive drive it. Wheels hang on the same pivots: they steer, spin and travel
- brake lights and the glow of the lamps are the ones from before, moved to where the lamps are
- from the seat only what lies ahead of the windscreen is drawn, so nothing can stand in front of the driver
- an exported clip waits for the model before its first picture
- ghosts keep the simple shape
- lamps that rise are a part of their own, modelled risen; the game sinks them into the bonnet and wakes them when it gets dark

Pictures only: no config, no physics, no collider changed.

## what it costs

1366x768, low tier, AMD Lucienne laptop graphics, `CAR=... node tools/perf.mjs`, mean of three runs each way, against the build before it, in which the same car was built in code. Runs of the same build differ by up to 0.14 ms on the GPU and more on the CPU. From the crossover on it is four runs, each build first as often as the other.

With the crossover all modelled cars got lighter: points are packed into small numbers again after loading (28 bytes each, 44 before), and the low tiers do without lacquer, with a glossier paint in its place. The first two rows are from before that.

| car | pass, GPU | highway, GPU | pass, CPU | highway, CPU | draw calls | no graphics card, whole frame |
| --- | --- | --- | --- | --- | --- | --- |
| boxer | 1.27 → 1.30 ms | 0.91 → 0.97 | 0.57 → 0.73 | 0.49 → 0.50 | +1 | 164 → 140 ms |
| coupe | 1.23 → 1.31 ms | 0.98 → 1.04 | 0.85 → 1.00 | 0.51 → 0.72 | +1 | 142 → 140 ms |
| crossover | 1.27 → 1.29 ms | 0.98 → 0.98 | 0.72 → 1.08 | 0.45 → 0.58 | +0 | 152 → 143 ms |
| hatch | 1.25 → 1.21 ms | 0.95 → 0.94 | 0.87 → 0.73 | 0.51 → 0.51 | +1 | 150 → 137 ms |
| truck | 1.27 → 1.28 ms | 0.94 → 0.93 | 0.72 → 0.83 | 0.52 → 0.43 | -2 | 146 → 144 ms |
| roadster | 1.20 → 1.18 ms | 0.91 → 0.91 | 0.66 → 0.76 | 0.48 → 0.53 | +1 | 150 → 133 ms |

A file is only fetched by whoever drives that car. Loader and decoder are 20 kB, once.
