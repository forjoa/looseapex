# boxer prototype: a modelled car

One car, to decide whether the other five are done the same way. Spec: `docs/car-visuals-v2.md` (PR #26). The owner judged it blind on 28 dec 2026: "están geniales". The other five follow the same route.

## what it is

A mesh modelled in Blender, 19.8k triangles on screen with its four wheels, 97 kB. How it was made: `tools/models-src/boxer/README.md`. No CC0 model of this car was found, see `docs/asset-licences.md`.

## in the game

- `src/render/car-glb.ts` fetches loader, decoder and model after the first picture, and only for a car that has a model. The car built in code is on screen until then, and stays if anything goes wrong on the way.
- the paint shop colours the paint and nothing else: the paint has a mesh and a material of its own, everything else shares one, with roughness and metal in the vertices
- the coach is the same object as before, so roll, pitch and dive drive it. Wheels hang on the same pivots: they steer, spin and travel
- brake lights and the glow of the lamps are the ones from before, moved to where the lamps are
- from the seat only what lies ahead of the windscreen is drawn, so nothing can stand in front of the driver
- an exported clip waits for the model before its first picture
- ghosts keep the simple shape

Pictures only: no config, no physics, no collider changed.

## what it costs

1366x768, AMD Lucienne laptop graphics, `CAR=boxer node tools/perf.mjs`, mean of three runs each way, main (4341c17) and this:

| low tier | main | prototype |
| --- | --- | --- |
| the pass, GPU | 1.27 ms | 1.30 ms |
| the highway, GPU | 0.91 ms | 0.97 ms |
| the pass, CPU | 0.57 ms | 0.73 ms |
| the highway, CPU | 0.49 ms | 0.50 ms |
| draw calls | 135 / 46 | 136 / 47 |

Runs of the same build differ by up to 0.14 ms on the GPU and more on the CPU, so this is level, or a hair above.

Download: 6 kB more at the start; 81 kB more, compressed, for whoever drives the boxer.
