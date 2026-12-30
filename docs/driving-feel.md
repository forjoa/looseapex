# driving feel, third round (v4.21, physics 7)

what players said, and what was measured before anything was changed.

1. "the cars do not turn unless you drift": time attack is no fun when every corner is a slide.
2. "a drift brakes the car": the slide costs too much speed.
3. diana, in the bowl: the ring sometimes does not fill because the car runs out of speed and stops, and a good run goes sideways across it instead of drawing a circle.

all numbers are from `node tools/feel.ts`: same car, same pad, same inputs, no driver.

- **60 degrees**: full lock on the keys, foot down, seconds until the car travels 60 degrees round
- **slide**: thrown in at 80 km/h, held at 35 to 40 degrees on the gas. the speed when it is sideways, and three seconds later
- **full lock**: every key held down for twelve seconds. what the car settles at. below 10 degrees it is not a slide any more

the last three came in v4.23 and have no before.

## asphalt

| car | 60 degrees at 50 km/h | at 80 | at 110 | slide: after 3 s | full lock, on the gas |
|---|---|---|---|---|---|
| crossover | 1.77 → **1.37 s** | 2.50 → **1.97 s** | 2.90 → **2.38 s** | 58 to 61 → **64 to 68 km/h** | 21 km/h at 26° → **32 km/h at 37°** |
| boxer | 1.57 → **1.23 s** | 2.22 → **1.78 s** | 2.65 → **2.23 s** | 59 to 54 → **65 to 66 km/h** | 22 km/h at 18° → **26 km/h at 37°** |
| hatch | 1.53 → **1.23 s** | 2.35 → **1.88 s** | 2.75 → **2.27 s** | 60 to 58 → **66 to 68 km/h** | 23 km/h at 22° → **26 km/h at 38°** |
| coupe | 1.88 → **1.45 s** | 2.53 → **1.93 s** | 2.98 → **2.35 s** | 58 to 74 → **63 to 73 km/h** | 22 km/h at 35° → **40 km/h at 39°** |
| roadster | 1.93 → **1.47 s** | 2.37 → **1.83 s** | 2.78 → **2.23 s** | 56 to 81 → **62 to 71 km/h** | 22 km/h at 38° → **32 km/h at 36°** |
| truck | 2.00 → **1.55 s** | 2.73 → **2.23 s** | 3.23 → **2.78 s** | 59 to 64 → **65 to 70 km/h** | 23 km/h at 29° → **32 km/h at 37°** |
| six | 1.58 → **1.27 s** | 2.32 → **1.82 s** | 2.77 → **2.28 s** | 58 to 66 → **63 to 74 km/h** | 23 km/h at 11° → **25 km/h at 38°** |
| rotary | 1.67 → **1.32 s** | 2.45 → **1.88 s** | 2.88 → **2.32 s** | 56 to 66 → **61 to 74 km/h** | 20 km/h at 12° → **30 km/h at 39°** |
| fastback | 1.70 → **1.32 s** | 2.35 → **1.80 s** | 2.80 → **2.23 s** | 58 to 72 → **62 to 76 km/h** | 22 km/h at 30° → **34 km/h at 39°** |
| tourer | 1.78 → **1.38 s** | 2.53 → **1.92 s** | 2.95 → **2.33 s** | 57 to 71 → **62 to 74 km/h** | 20 km/h at 18° → **39 km/h at 38°** |
| saloon | 1.67 → **1.30 s** | 2.37 → **1.82 s** | 2.83 → **2.27 s** | 56 to 75 → **61 to 75 km/h** | 22 km/h at 27° → **34 km/h at 39°** |
| pocket | **1.32s** | **1.85s** | **2.23s** | **66 to 72 km/h** | **31 km/h at 39°** |
| sedan | **1.27s** | **1.72s** | **2.18s** | **60 to 68 km/h** | **28 km/h at 37°** |
| hyper | **1.33s** | **1.97s** | **2.42s** | **63 to 73 km/h** | **31 km/h at 38°** |

## dirt

| car | 60 degrees at 50 km/h | at 80 | at 110 | slide: after 3 s | full lock, on the gas |
|---|---|---|---|---|---|
| crossover | 2.65 → **2.48 s** | 3.68 → **3.60 s** | 4.57 → **4.33 s** | 63 to 72 → **69 to 80 km/h** | 20 km/h at 39° → **56 km/h at 39°** |
| boxer | 2.08 → **1.98 s** | 2.95 → **2.97 s** | 3.72 → **3.68 s** | 62 to 61 → **68 to 73 km/h** | 20 km/h at 29° → **20 km/h at 32°** |
| hatch | 2.25 → **2.12 s** | 3.45 → **3.42 s** | 4.18 → **4.22 s** | 65 to 64 → **70 to 77 km/h** | 21 km/h at 33° → **20 km/h at 28°** |
| coupe | 2.38 → **2.17 s** | 3.43 → **3.05 s** | 4.38 → **4.25 s** | 63 to 75 → **67 to 82 km/h** | 22 km/h at 43° → **52 km/h at 45°** |
| roadster | 2.10 → **1.98 s** | 2.93 → **2.82 s** | 3.73 → **3.82 s** | 61 to 81 → **65 to 79 km/h** | 19 km/h at 42° → **22 km/h at 36°** |
| truck | 2.15 → **2.18 s** | 3.07 → **3.18 s** | 4.03 → **3.85 s** | 60 to 69 → **68 to 75 km/h** | 22 km/h at 32° → **43 km/h at 38°** |
| six | 2.23 → **2.13 s** | 3.40 → **3.30 s** | 4.15 → **4.28 s** | 63 to 78 → **67 to 83 km/h** | 20 km/h at 34° → **51 km/h at 42°** |
| rotary | 2.12 → **2.03 s** | 3.13 → **2.98 s** | 4.12 → **4.38 s** | 62 to 66 → **66 to 81 km/h** | 18 km/h at 33° → **22 km/h at 35°** |
| fastback | 2.10 → **1.98 s** | 3.05 → **2.87 s** | 3.95 → **4.10 s** | 63 to 73 → **66 to 81 km/h** | 16 km/h at 37° → **23 km/h at 37°** |
| tourer | 2.22 → **2.10 s** | 3.28 → **3.08 s** | 4.30 → **4.47 s** | 62 to 74 → **66 to 82 km/h** | 19 km/h at 33° → **51 km/h at 44°** |
| saloon | 2.03 → **1.93 s** | 2.95 → **2.78 s** | 3.90 → **4.08 s** | 61 to 75 → **66 to 82 km/h** | 17 km/h at 35° → **19 km/h at 35°** |
| pocket | **2.22s** | **3.40s** | **4.12s** | **70 to 82 km/h** | **46 km/h at 42°** |
| sedan | **1.90s** | **2.68s** | **3.70s** | **64 to 73 km/h** | **20 km/h at 18°** |
| hyper | **2.42s** | **3.95s** | **5.02s** | **68 to 84 km/h** | **55 km/h at 42°** |

## snow

| car | 60 degrees at 50 km/h | at 80 | at 110 | slide: after 3 s | full lock, on the gas |
|---|---|---|---|---|---|
| crossover | 3.23 → **3.12 s** | 5.03 → **5.25 s** | 6.98 → **6.43 s** | 66 to 66 → **72 to 81 km/h** | 21 km/h at 43° → **55 km/h at 42°** |
| boxer | 3.13 → **3.05 s** | 4.95 → **5.17 s** | 6.62 → **6.15 s** | 67 to 63 → **72 to 80 km/h** | 20 km/h at 41° → **53 km/h at 42°** |
| hatch | 2.77 → **2.67 s** | 4.53 → **5.00 s** | 6.85 → **6.48 s** | 68 to 62 → **73 to 81 km/h** | 17 km/h at 41° → **30 km/h at 40°** |
| coupe | 3.00 → **3.02 s** | 4.17 → **4.25 s** | 5.32 → **5.23 s** | 66 to 70 → **69 to 81 km/h** | 21 km/h at 45° → **46 km/h at 46°** |
| roadster | 2.85 → **2.78 s** | 3.95 → **4.10 s** | 5.03 → **5.07 s** | 64 to 77 → **68 to 79 km/h** | 16 km/h at 42° → **22 km/h at 38°** |
| truck | 3.25 → **3.25 s** | 4.97 → **5.55 s** | 7.28 → **6.98 s** | 67 to 64 → **72 to 78 km/h** | 20 km/h at 43° → **51 km/h at 42°** |
| six | 2.75 → **2.67 s** | 4.45 → **4.38 s** | 5.73 → **6.08 s** | 66 to 66 → **70 to 82 km/h** | 17 km/h at 41° → **45 km/h at 43°** |
| rotary | 2.55 → **2.43 s** | 3.95 → **3.95 s** | 5.12 → **5.10 s** | 65 to 63 → **68 to 80 km/h** | 13 km/h at 33° → **25 km/h at 39°** |
| fastback | 2.70 → **2.63 s** | 3.85 → **4.03 s** | 5.07 → **5.05 s** | 66 to 68 → **69 to 82 km/h** | 14 km/h at 41° → **24 km/h at 40°** |
| tourer | 2.65 → **2.52 s** | 4.03 → **4.00 s** | 5.20 → **5.12 s** | 65 to 66 → **69 to 81 km/h** | 15 km/h at 41° → **42 km/h at 43°** |
| saloon | 2.70 → **2.63 s** | 3.92 → **4.08 s** | 5.17 → **5.15 s** | 64 to 67 → **68 to 81 km/h** | 13 km/h at 37° → **23 km/h at 38°** |
| pocket | **2.68s** | **4.85s** | **6.28s** | **73 to 82 km/h** | **32 km/h at 41°** |
| sedan | **2.42s** | **3.97s** | **4.58s** | **68 to 76 km/h** | **19 km/h at 36°** |
| hyper | **2.87s** | **4.83s** | **6.63s** | **70 to 87 km/h** | **55 km/h at 45°** |

## what changed

```mermaid
flowchart TB
    A[a tyre that rolls holds 36 % more sideways] --> T[the car turns without sliding]
    A -->|the rear loses part of it once it slides| D[throwing the tail out is as easy as before]
    B[full power takes less grip from the rear] --> C[the slide holds its angle]
    E[on the gas, part of the scrubbed speed comes back] -->|from 3 m/s on tarmac, 10 on loose ground| S[a circle on the spot lives as long as the gas is down]
    E -->|fades out from 14 to 24 m/s| F[fast slides hold their speed and never make any]
    G[steering keys answer a quarter faster] --> T
```

- it is grip, not steering. nothing in `src/sim` knows where the driver wants to go, and the test that looks for help with the steering still passes ([no-steering-assist.md](no-steering-assist.md))
- on dirt and snow a clean line is now the quick way round a hairpin and the slide costs 3 to 10 % more time. it was the other way round only because gripping was so slow: the slide takes as long as it did
- the highway keeps the handling it had
- same inputs, same run, on every device: the physics is as deterministic as it was. it does drive differently, so every board starts again

## the bowl draws circles

```mermaid
stateDiagram-v2
    [*] --> looking
    looking --> drawing: sliding inside the ring
    drawing --> drawing: every degree round the barrel fills the ring
    drawing --> waiting: the slide ends
    waiting --> drawing: sliding again, what is drawn stays drawn
    drawing --> full: once round
    full --> looking: 3000 x multiplier, twice that in one slide
```

- the ring used to be a clock: 2.2 s of sliding anywhere inside. now it is the circle you draw, and the paint follows the car round from where the slide came in
- crossing it sideways still fills it, slowly, so nothing is wasted
- slides count from 13 km/h (it was 18), and there are 1.3 s to change direction (0.9)
- a full circle without letting go is worth double, and says so

drivers of `tools/bot.ts`, one minute in the bowl, points: experts went from 14 to 38 thousand to mostly 35 to 90 thousand with three or four full circles. a circle on the spot outside the rings makes 10 to 17 thousand, so the rings are where the points are.
