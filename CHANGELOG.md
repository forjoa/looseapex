# changelog

versions follow [semver](https://semver.org), read as a game: major for a new era, minor for new things to drive, patch for feel and fixes. every version is tagged, released on github and live at [forjoa.github.io/looseapex](https://forjoa.github.io/looseapex/).

## v1.1.1 — sense of speed

- 100 km/h no longer looks like 20. the road had no detail, so nothing rushed past: now asphalt, dirt, snow and grass have patches and stains, the verge has grass, stones and twice the marker poles
- the lens opens much more with speed (56 to 87 degrees) and the camera comes down and closer
- streaks of air from 65 km/h, a fine vibration at the top end
- the wind really blows, and poles go past with a rush on their own side
- measured: at 100 km/h the asphalt changes 15 times more per frame than before, at the same 60 fps
- if your system asks for reduced motion: no streaks, no shake, a gentler zoom

only pictures and sound. the car drives exactly as before: times, ghosts and links stay valid.

## v1.1.0 — a road a day

- today's stage: a new road every day at midnight utc, the same for everyone, with its own name, surfaces and light. unlimited attempts, best time counts, streaks for coming back
- challenge a friend: one button copies a link with your run inside. whoever opens it races your ghost, on any device, without accounts or servers
- the challenge link carries the driver's inputs (about 600 characters for a 90 second run) and is driven again on arrival, so the time in it is always real
- the simulation is now bit-identical across browsers
- splits compare against the challenge while it is ahead of you, and against your own best after that

best times from earlier versions are kept. they can be raced as ghosts, but not shared: beat them first.

## v1.0.1 — feel

- corners no longer cut the engine. asking for more turn than the tyres have still costs a little speed, but the car never brakes on its own
- slides open the picture up: the camera drops back, widens and leans with the horizon
- landings hit: the camera sinks and springs back, with a thud that depends on the ground
- dirt pings stones off the wheel arches, snow crunches instead of hissing

lap times from v1.0.0 stay valid; expect to be a little quicker.

## v1.0.0 — one car, one stage

- the crossover: awd, raycast suspension, an arcade layer that makes drifts easy to start and easy to end
- the pass: 1.8 km of asphalt, dirt and snow, one jump, about 90 seconds for a good run
- clock, ordered checkpoints, respawn for 5 seconds, a ghost of your best run, instant restart
- keyboard, gamepad and touch
- synthesised engine, tyre and surface sound, dust, spray and skid marks
- 1.36 MB gzip, 60 fps at 1080p on integrated graphics, quality adapts to the device
