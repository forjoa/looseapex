# surface shake

Owner, 28 dec 2026, about the motorway reel: the car shakes too much on the highway. Shake is right off the road and wrong on asphalt.

## what was wrong

`chase-camera.ts` added a `buzz` that knew the speed and nothing else. It was complete at 151 km/h, 14 mm from behind and 2.2 mm from the seat, on every surface. Asphalt already had a roughness of 0, so on a motorway the buzz was all there was.

## how it works now

`src/render/shake.ts` has one table: for every surface, how far the chase camera moves at 90 km/h and how quick. The mean of the wheels that touch the ground decides, and the change from one ground to the next takes about a tenth of a second.

| ground | mm at 90 km/h | rad/s | meant to feel like |
| --- | --- | --- | --- |
| motorway, cruise | 0.4 | 72 | nothing |
| asphalt, wet asphalt | 1.6 | 70, 68 | barely there |
| snow, deep snow | 5, 9 | 27, 22 | a float, not a rattle |
| gravel | 15 | 66 | felt |
| sand, mud, wet dirt, dirt | 20 to 23.5 | 48 to 61 | rough |
| grass, rock | 41.5 | 56, 52 | very rough |
| kerb, on top, all four wheels | 19 | by speed | teeth going by |

- **speed** is a factor: straight up to 90 km/h, 40 % more by 151 km/h, and then no more.
- **off road** nothing got calmer. `tests/shake.test.ts` has the old formula in it and compares every loose surface at every speed. Sand gained most, because it was close to gravel.
- **gravel** is the narrow verge of a road and the run-off of a circuit. It used to shake more than dirt and is now below it.
- **seat**: 0.27 of the metres. The dashboard is ten times nearer than the car is to the chase camera, so it is still more of the picture.
- **kerbs** are asphalt to the tyres. `onKerb` finds them from the road sample the car is at. Each wheel that climbs one is a knock.
- **landing**: one push on a damped spring. Touches within 0.35 s belong to the same landing.
- **events on the motorway**: a razor pass and the boost shook the camera by up to 5 cm. They are a fifth of that or less, and the boost no longer rattles the seat for as long as it lasts.
- **exported clips** go through the same `view.render`, which reads the wheels itself. Before, game and clip each worked out the roughness and handed it in. The cameras beside the road stand on tripods and do not shake.

It is a picture and nothing else: `surfaces.ts` and the simulation are untouched, so times, boards and replays are too. No random numbers, and nothing is made per frame.

## tuning

Change a number in `rides`, run `node --test tests/shake.test.ts`. The tests hold the order of the surfaces, the still motorway, the old roughness off road, the cap, the single landing and the determinism.
