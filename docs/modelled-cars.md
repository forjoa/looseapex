# modelled cars

The cars are modelled in Blender and fetched as files. Spec: `docs/car-visuals-v2.md` (PR #26). The boxer went first, as a prototype; the owner judged it blind on 28 dec 2026: "están geniales". The other five followed the same route, one by one, and all six are in the game since v4.13.5. The bike keeps the shape it has.

## the cars

| car | triangles on screen | file | outline against the photographs |
| --- | --- | --- | --- |
| boxer | 21.1k | 117 kB | half within 3.6 mm |
| coupe | 20.0k | 100 kB | 3.4 mm |
| crossover | 21.9k | 122 kB | 3.5 mm |
| hatch | 20.4k | 108 kB | 2.9 mm |
| truck | 21.1k | 114 kB | 3.3 mm |
| roadster | 18.4k | 94 kB | 3.8 mm |
| six | 20.0k | 110 kB | 2.8 mm |
| rotary | 20.2k | 105 kB | 3.2 mm |
| fastback | 19.2k | 101 kB | 3.5 mm |
| tourer | 18.4k | 102 kB | 2.8 mm |
| saloon | 21.8k | 114 kB | 3.0 mm |
| pocket | 20.8k | 110 kB | 3.7 mm |
| sedan | 21.8k | 110 kB | 2.5 mm |
| hyper | 21.6k | 114 kB | 3.4 mm |

Second generation, v4.18.0. The first (v4.13) was drawn by eye and read as about 65 % of the real car: the owner's verdict. These were measured: cameras and proportions come out of free photographs, see `tools/models-src/README.md`. Five more joined in v4.19.0 and three in v4.23.0, made the same way. The outline column is of the smooth body, before lamps, mirrors and wheels; four fifths of it lie within 6 to 10 mm.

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

## the look

```mermaid
flowchart TD
  F[car.glb] --> P[paint<br/>flake under lacquer]
  F --> S[parts<br/>rubber, plastic, chrome:<br/>finish in the vertices]
  F --> W[panes<br/>windows and lamp covers,<br/>drawn last]
  E[generated sky: horizon,<br/>dark hills, road] --> P & S & W
  Q{tier} -->|medium, high| A[lacquer, glass one sees through]
  Q -->|minimal, low| O[no lacquer, windows shut and dark,<br/>lamps without covers]
  A & O --> W
```

- wheels have the real car's size. The physics may roll on a bigger one, up to 4 cm: the game hangs the axle that much lower and the car still stands on the ground
- what is behind the glass is one lining, seats, a dashboard and a driver, all in the mesh of the parts: one draw call more than before for the glass, and that is all

## what it costs

v4.18.0 against v4.17.1, low tier, 1366x768, same laptop, four runs each, each build first as often as the other. GPU time a frame:

| car | pass | highway | draw calls | no graphics card, whole frame (two runs) |
| --- | --- | --- | --- | --- |
| crossover | 1.44 → 1.39 ms | 1.09 → 1.06 ms | +1 | 208 → 214 ms |
| boxer | 1.36 → 1.37 ms | 0.98 → 0.97 ms | +1 | 205 → 210 ms |
| hatch | 1.37 → 1.35 ms | 1.06 → 1.04 ms | +1 | 275 → 208 ms |
| coupe | 1.37 → 1.38 ms | 1.10 → 1.08 ms | +1 | 213 → 221 ms |
| roadster | 1.35 → 1.38 ms | 0.99 → 1.01 ms | +1 | 224 → 215 ms |
| truck | 1.43 → 1.40 ms | 1.06 → 1.02 ms | +1 | 237 → 236 ms |

Runs of the same build differ by up to 0.11 ms, and by 15 ms and more without a graphics card: no difference that can be told from noise. High tier, boxer on the pass: 1.89 → 1.82 ms.

### the first generation, against cars built in code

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
