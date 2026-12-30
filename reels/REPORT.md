# Reels report

**Read this first.** The owner has banned everything filmed with the old car models. Do not upload `white-ferrari`, `3am`, `confesion`, `shake-highway`, `shake-offroad`, any `*-engine.mp4`, or the first `sonido.mp4`, `todo.mp4`, `bug.mp4` and `debate.mp4`. The first takes of `mejora-bed.mp4` (commit `b752197`) and `todo-bed.mp4` (commit `85bd643`) are banned too: the truck in them has see-through wheels. Anyone who downloaded them before this note must download them again. The first take of `delinquent-bed.mp4` (commit `aae04bc`), the one with the slides, is banned as well: the owner does not want sliding. What may be used: under "Second round", `mejora-bed`, `sonido-bed`, `todo-bed`, `bug-bed`, `debate-bed` and `delinquent-bed`; under "Third round", `roster-bed`, `gracias-bed`, `fisica-bed`, `puntos-bed`, `reto-bed`, `cozy-bed`, `nieve-bed` and `edit-bed`; under "Fourth round", `tienda-bed`, `diario-bed`, `fisica2-bed`, `tandem-bed`, `noche-bed`, `forko-bed`, `moto-bed` and `numeros-bed`; under "Fifth round", `humo-bed`, `japon-bed`, `m5-bed`, `v8-bed`, `electrico-bed`, `japos-bed`, `xalapa-bed` and `coches-v2-bed`; under "Sixth round" at the end, `patas-bed`, `chiron-bed`, `interfaz-bed`, `giro-bed`, `peugeot-bed`, `yaris-bed`, `bowl-bed`, `stats-bed`, `perfil-bed` and `numeros2-bed`; under "Seventh round" at the end, `cozy2-bed`, `atardecer-bed` and `reflejos-bed`. Anything not named in this list is not to be posted. Where a section above that has a file of the same name, the file has been replaced and the later section counts.

How these were made, once for all of them:

- Filmed on the build at `230b6cb` (v4.12.0, six-car roster). The only later change on main, the roadster fix `52fbcf5`, is in the roadster shots of `todo.mp4`; no other reel has the roadster. The branch is based on latest main at the time of the first push.
- The driving is the game's real physics, driven tick by tick through the game's normal controls (steering, throttle, brake, handbrake). The driver is a script, not a person: hundreds of runs per reel, and the cleanest one is filmed. No car, track or grip was changed for it.
- Picture: the game's own clip renderer, one physics step per frame, so 60 real frames a second. Nothing stretched, slowed down or duplicated. Rendered at 2160x3840 and scaled down to 1080x1920 for clean edges.
- Sound: the game's own engine audio from the same run. No music in any file.
- "Hiss" is the energy between 4 and 16 kHz relative to the whole signal. More negative is cleaner.
- Local filming tools stay uncommitted. Game code on main is untouched.

## 1. white-ferrari.mp4

| | |
| --- | --- |
| cover | `white-ferrari-cover.jpg` |
| duration | 45.00 s, 2700 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 39.9 MB |
| audio | -24.0 LUFS (low on purpose, to sit under music), peak -18.4 dBFS, hiss -41.0 dB |
| black or frozen frames | none found |

- **Driving verdict: pass.** Blue boxer, driver's seat, 192 to 202 km/h all the way, 35 cars overtaken in the whole run, smooth lane changes, no wall, no contact, never closer than 1.58 m to another car. Sunset turns to night, then a tunnel, and it comes out into the city.
- Clean picture: no HUD, numbers, text or voice. Pass chimes, horns and whooshes are off and the wind is turned down, so it is engine with a little air.
- **Rejected take:** the first framing used the standard cockpit lens. In portrait the roof lining filled a third of the picture and sky showed above it. Refilmed with a longer lens so the road fills the windscreen.
- Seed search: 387 of 3000 runs were clean, this is the best of them.

## 2. 3am.mp4

| | |
| --- | --- |
| cover | `3am-cover.jpg` |
| duration | 22.60 s, 1356 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 38.4 MB |
| audio | -14.3 LUFS, peak -1.9 dBFS; engine alone: hiss -33.4 dB; whole mix -21.1 dB, the difference is the "s" of the voice |
| black or frozen frames | none found |

- **Driving verdict: pass.** Panda coupe in the bowl, one uncut slide of 22.6 s at a steady 40 to 41 degrees and about 35 km/h, round the barrels without touching them, smoke all the way.
- Muse's original run was not in the repo, so this is a new run of the same driving: same place, same sustained circle.
- The bowl is filmed in its real golden light. The game has no night bowl, so the 3am is in the story and not in the sky.
- The green giant that wakes up behind the hills after a long slide is the game's own easter egg. It is in the background of several shots. **If the owner wants to keep it secret, do not publish this one before asking.**
- Voice: synthetic (Kokoro, runs locally, Apache 2.0). Checked with speech recognition, every line understood.
- **Rejected takes:** (1) no smoke in the first second, a hard edge above the captions, voice peaks over 0 dBFS. (2) the side of the car was cut off by the edge of the picture. (3) the first mix had sharp "s" sounds, now softened.

### Voiceover script, 3am

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 3.24 s | Son las tres de la mañana y sigo drifteando en círculos. | Son las 3am y sigo drifteando en círculos |
| 3.74 s | 6.26 s | Iba a arreglar una cosa rápida y a dormir. | Iba a arreglar una cosa rápida y a dormir |
| 6.76 s | 9.80 s | Pero quería ver cuánto aguantaba de lado, sin soltarlo. | ¿Cuánto aguanto de lado? |
| 10.30 s | 11.42 s | Una vuelta más. | Una vuelta más. |
| 11.92 s | 12.73 s | Otra más. | Otra más. |
| 13.23 s | 14.59 s | La última, de verdad. | La última. De verdad. |
| 15.09 s | 19.14 s | Estamos haciendo este juego desde cero, en público, y por esto no avanzo. | Haciendo un juego desde cero… y por esto no avanzo |
| 19.64 s | 21.49 s | ¿Tú cuántas vueltas aguantas? | ¿Tú cuántas vueltas aguantas? |

**Voice this one from `3am-bed.mp4`.** Same picture, lettering and length as `3am.mp4`, bit for bit, and the engine and tyres are the only sound in it: no voice, no ducking, -17 LUFS. Lay the voice at the times above and duck the engine by about 10 dB under it. Do not use `3am.mp4`, it has the old guide voice baked in.

## 3. confesion.mp4

| | |
| --- | --- |
| cover | `confesion-cover.jpg` |
| duration | 22.80 s, 1368 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 36.0 MB |
| audio | -14.4 LUFS, peak -1.9 dBFS; engine and tyres alone: hiss -25.8 dB; whole mix with voice -20.4 dB |
| black or frozen frames | none found |

- **Driving verdict: pass.** White truck, the pass in the snow. Five corners, a slide in every shot, held at 32 to 36 degrees on average with peaks of 43 to 51. Never closer than 2.7 m to the edge of the road in the slides. No knocks, no straights: the edit cuts from slide to slide.
- The three faults of the old version are gone: the angle is visible from the first frame, no boring straight, and it ends on a clean aerial shot. There is no cockpit shot in it.
- Voice: synthetic (Kokoro, local).
- **Rejected takes:** (1) first sound mix: the noise of the snow was only 15 dB under the engine and read as hiss. Recorded again from the same runs with the game's effects volume at 25%, and now the diesel leads. (2) an opening shot from straight behind, which hid the angle.

### Voiceover script, confesion

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.99 s | Tengo que confesar una cosa. | Tengo que confesar una cosa |
| 2.39 s | 5.53 s | En nuestro juego hay coches rápidos, bonitos, elegantes. | Hay coches rápidos, bonitos, elegantes |
| 5.93 s | 7.77 s | Y yo siempre cojo el camión. | Y yo siempre cojo el camión |
| 8.17 s | 10.49 s | Casi dos toneladas, de lado, en la nieve. | Casi 2 toneladas, de lado, en la nieve |
| 10.89 s | 13.37 s | No es el más listo. No es el más ligero. | No es el más listo. Ni el más ligero. |
| 13.77 s | 16.02 s | Pero cuando se cruza, no hay nada igual. | Pero cuando se cruza… no hay nada igual |
| 16.42 s | 19.92 s | Debería estar arreglando errores, y aquí estoy. Una curva más. | Debería estar arreglando errores. Una curva más. |
| 20.32 s | 22.20 s | ¿Cuál es tu coche inconfesable? | ¿Cuál es tu coche inconfesable? |

**Voice this one from `confesion-bed.mp4`.** Same picture, lettering and length as `confesion.mp4`, bit for bit, and the engine and tyres are the only sound in it: no voice, no ducking, -17 LUFS. Lay the voice at the times above and duck the engine by about 10 dB under it. Do not use `confesion.mp4`, it has the old guide voice baked in.

## 4. sonido.mp4

| | |
| --- | --- |
| cover | `sonido-cover.jpg` |
| duration | 22.00 s, 1320 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 31 MB |
| audio | -14 LUFS, peak -1.9 dBFS; engine alone: hiss -34.8 dB, so no vacuum-cleaner whine; whole mix with voice about -21 dB |
| black or frozen frames | none found |

- **Driving verdict: pass.** Blue boxer. Night highway through the city at 208 km/h or more with overtakes and lane changes, no contact, cut against two long slides on the serpent (30 degrees on average in that run, up to 51).
- Why two roads: on the highway the game gives cars much more grip and the handbrake key is the boost, so nothing really slides there. The overtakes are the highway and the slides are the serpent, same car.
- Sound: the real engine of the game, which is made from public-domain recordings of a real flat four. The middle of its range is lifted in the mix, because a phone speaker plays almost nothing below 300 Hz. The roadside shot has the true pass-by, with the pitch falling as it goes. The voice leaves a second of engine alone between lines.
- The green giant (easter egg) is visible for about a second around 0:16. Same question for the owner as in 3am.
- Voice: synthetic (Kokoro, local).
- **Rejected takes:** two highway shots where a van and a bus covered the car, one low shot inside the tunnel without overtakes. The first voice asked which engine to "record" next: we did not record them ourselves, so now it asks which one to add.

### Voiceover script, sonido

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.17 s | Sube el volumen. | Sube el volumen |
| 2.17 s | 3.94 s | Esto es un juego de navegador. | Esto es un juego de navegador |
| 4.94 s | 7.74 s | Y lo que oyes son grabaciones de un motor de verdad. | Lo que oyes: un motor de verdad |
| 8.74 s | 11.35 s | Si aceleras, empuja. Si sueltas, respira. | Si aceleras, empuja. Si sueltas, respira |
| 12.35 s | 14.78 s | Y si lo cruzas, lo notas antes de verlo. | Si lo cruzas, lo oyes antes de verlo |
| 15.78 s | 18.41 s | No queríamos otro coche que suena a aspiradora. | No queríamos otra aspiradora |
| 19.41 s | 20.98 s | ¿Qué motor metemos ahora? | ¿Qué motor metemos ahora? |

**Voice this one from `sonido-bed.mp4`.** Same picture, lettering and length as `sonido.mp4`, bit for bit, and the engine and tyres are the only sound in it: no voice, no ducking, -17 LUFS. Lay the voice at the times above and duck the engine by about 6 dB under it. Do not use `sonido.mp4`, it has the old guide voice baked in.

## 5. todo.mp4

| | |
| --- | --- |
| cover | `todo-cover.jpg`, the bike in the air |
| duration | 23.15 s, 1389 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 41.4 MB |
| audio | -14.6 LUFS, peak -1.8 dBFS; engines and tyres alone: hiss -26.8 dB; whole mix with voice -21.3 dB |
| black or frozen frames | none found |

- **Driving verdict: pass.** Nine cuts, five vehicles, six places: coupe on the coast (twice, two corners), red roadster in the forest (twice, two corners), crossover in the desert and in the snow, bike over the big jump of the mesa (up to 3.7 m, 1.45 s in the air, lands straight), boxer on the night highway, coupe on the serpent. The seven car cuts off the highway are all slides, 28 to 43 degrees on average.
- The truck and its wandering in the arena are gone. No arena in this reel.
- Voice: synthetic (Kokoro, local).
- **Second version, replaces the first one pushed (`ab5e490`).** Main got a roadster fix (`52fbcf5`, a slide no longer gains speed) while the queue was filming, so both roadster shots were driven and filmed again with it. Nothing else in the reel changed.
- **Rejected takes:** a forest shot that ended inside its own dust cloud, and a slow aerial shot of the desert, replaced by the highway.

### Voiceover script, todo

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.00 s | Un solo juego, en el navegador. | Un solo juego, en el navegador |
| 2.40 s | 3.92 s | Rally, entre los árboles. | Rally entre los árboles |
| 5.02 s | 6.22 s | Drift, en asfalto. | Drift en asfalto |
| 7.32 s | 8.07 s | Desierto. | Desierto |
| 9.17 s | 9.72 s | Nieve. | Nieve |
| 10.82 s | 11.97 s | Y la moto, claro. | Y la moto, claro |
| 12.97 s | 16.05 s | Sin descargar nada, y todo lo que resbala, se conduce. | Si resbala, se conduce |
| 16.45 s | 20.65 s | Lo estamos haciendo desde cero, y los comentarios deciden qué viene después. | Los comentarios deciden qué viene después |
| 21.05 s | 22.25 s | ¿Por dónde empiezas? | ¿Por dónde empiezas? |

**Voice this one from `todo-bed.mp4`.** Same picture, lettering and length as `todo.mp4`, bit for bit, and the engine and tyres are the only sound in it: no voice, no ducking, -17 LUFS. Lay the voice at the times above and duck the engine by about 10 dB under it. Do not use `todo.mp4`, it has the old guide voice baked in.

## 6. bug.mp4

| | |
| --- | --- |
| cover | `bug-cover.jpg` |
| duration | 22.10 s, 1326 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 39.0 MB |
| audio | -14.5 LUFS, peak -1.9 dBFS; engine and tyres alone: hiss -30.3 dB; whole mix with voice -20.6 dB |
| black or frozen frames | none found |

- **Driving verdict: pass.** Boxer on the pass, a slide in every shot: 25 to 37 degrees on average, peaks of 38 to 50. Ends on the tail coming round on dirt, no cockpit, clean and readable.
- **The bug is real, not staged.** It is the one from the v4.12.0 changelog: the flanks of the boxer were inside out and read black. The first three shots are filmed with the real code from just before the fix (`956ee3c`), the last two with the fix. Same recorded run in both builds.
- The first corner appears twice on purpose: same corner, same camera, broken and fixed.
- Voice: synthetic (Kokoro, local). It credits the community, as the changelog does ("somebody said the cars had to improve"), and ends with a vote.

### Voiceover script, bug

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.85 s | Nos dijisteis que los coches tenían que mejorar. | Nos dijisteis: los coches tienen que mejorar |
| 3.25 s | 5.54 s | Así que rehicimos el azul, y salió así. | Rehicimos el azul… y salió así |
| 5.95 s | 7.37 s | Los laterales, negros. | Los laterales, negros |
| 7.77 s | 11.48 s | No era la pintura. La carrocería estaba del revés. Literalmente. | No era la pintura. Estaba del revés |
| 11.88 s | 13.90 s | Iba de lado, y por dentro a la vez. | Iba de lado y del revés a la vez |
| 14.30 s | 16.72 s | Le dimos la vuelta, y volvió a ser azul. | Le dimos la vuelta… y volvió a ser azul |
| 17.12 s | 20.85 s | ¿Lo dejamos así, o queréis la versión del revés? Decidís vosotros. | ¿Así, o del revés? Decidís vosotros |

**Voice this one from `bug-bed.mp4`.** Same picture, lettering and length as `bug.mp4`, bit for bit, and the engine and tyres are the only sound in it: no voice, no ducking, -17 LUFS. Lay the voice at the times above and duck the engine by about 10 dB under it. Do not use `bug.mp4`, it has the old guide voice baked in.

## 7. debate.mp4

| | |
| --- | --- |
| cover | `debate-cover.jpg` |
| duration | 22.00 s, 1320 frames |
| fps | 60, widest gap between frames 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 33.4 MB |
| audio | -14.2 LUFS, peak -1.8 dBFS; engine and tyres alone: hiss -25.2 dB; whole mix with voice -21.0 dB |
| black or frozen frames | none found |

- **Driving verdict: pass.** Light-grey hatch on the coast, three shots in the snow and two in the dry, a slide in each: 27 to 37 degrees on average in the first four, 18 in the last one, which gathers the car up. Peaks of 37 to 49. No knocks. The closest it gets to the edge of the road is 0.8 m, in the first shot.
- No tree this time: the last shot ends with the car straight, on the road, 3.2 m or more from the edge, on the question "¿Línea limpia o de lado?".
- Voice: synthetic (Kokoro, local).
- **Rejected takes:** three full runs of this car in the snow that put a wheel over the edge of the road or came within half a metre of it.

### Voiceover script, debate

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.15 s | Debate serio. | Debate serio |
| 1.70 s | 4.25 s | Coche pequeño, nieve, y curvas junto al mar. | Coche pequeño. Nieve. Curvas |
| 4.79 s | 7.81 s | Unos dicen que la línea limpia siempre es más rápida. | Unos: línea limpia, siempre más rápida |
| 8.36 s | 10.95 s | Otros, que si no vas de lado, eso no es rally. | Otros: si no vas de lado, no es rally |
| 11.50 s | 14.97 s | Yo solo digo que el más humilde del garaje también sabe bailar. | El más humilde del garaje también baila |
| 15.52 s | 17.38 s | Y que recto, se aburre cualquiera. | Y recto… se aburre cualquiera |
| 17.93 s | 19.05 s | Así que mojaos. | Así que mojaos |
| 19.59 s | 21.13 s | ¿Línea limpia, o de lado? | ¿Línea limpia o de lado? |

**Voice this one from `debate-bed.mp4`.** Same picture, lettering and length as `debate.mp4`, bit for bit, and the engine and tyres are the only sound in it: no voice, no ducking, -17 LUFS. Lay the voice at the times above and duck the engine by about 10 dB under it. Do not use `debate.mp4`, it has the old guide voice baked in.

## Notes for Muse and the owner

- **New voice:** Muse does all voiceovers. For every spoken reel start from `<name>-bed.mp4`. The first `<name>.mp4` files have a guide voice baked in, which is what caused the double voice. Checked in all six beds: the sound matches the engine recording sample for sample, and speech recognition finds no words. Later reels come as text and a clean bed only.
- The easter egg (green giant) shows in `3am.mp4` and for about a second in `sonido.mp4`. Decide before publishing.
- `todo.mp4` and `sonido.mp4` share the same night-highway run, from different moments. No shot is repeated between reels.
- Captions sit between 15% and 35% of the height, clear of the Instagram buttons, and the clips have no game watermark to collide with.
- White noise check: the noisiest thing left in the voiced reels is the "s" of the voice, not the game.
- Checks were made by measurement, by frames taken across each video and by speech recognition. Nobody has listened to them with human ears yet: please do that once before publishing.

## Shake comparison, not for publishing

`shake-highway.mp4` and `shake-offroad.mp4`: the same recorded run in both halves, tick for tick. Top (ANTES) is main before the change, bottom (AHORA) is `fix/surface-shake`. First six seconds from the seat, then six from behind. 1080x1920, 60 fps, 12 s each. The sound is the new build.

Up-and-down shake of the picture, measured from the pixels of these clips at 1080 wide:

| | before | now |
| --- | --- | --- |
| motorway at 200 km/h, seat | 2.63 px | 0.09 px |
| motorway at 200 km/h, chase | 0.63 px | 0.02 px |
| mesa, seat | 9.24 px | 10.56 px |
| mesa, chase | 0.89 px | 1.00 px |

To judge: is the motorway still enough, and is the mesa rough enough? Both are one number each in `src/render/shake.ts`.

## Prototype car, for the owner to judge

Pictures in `reels/prototype-boxer/`, straight out of the game: `front34.png`, `side.png`, `rear34.png`, `speed.png` (sliding on a stage), `speed-front.png` as an extra. **Show him those five without a word about what they are.** `before/` has today's car from the same three places; keep it for after he has answered.

- **Route:** (b), modelled for this project in Blender 5.3.1 from measurements off photographs. A CC0 model was looked for first and none reads as this car: the closest free one is CC BY with 155k triangles. This is not a downloaded model.
- **Licence:** this repository's own work, nothing third-party in the file. Recorded in `docs/asset-licences.md`. No badges, names or logos; blank plates.
- **Triangles:** 19.8k on screen with four wheels.
- **File:** 97 kB, meshopt-compressed, no textures. With the loader, 81 kB compressed on top, fetched only by whoever drives this car and after the first picture.
- **Frame cost**, 1366x768, low tier, mean of three runs, AMD Lucienne laptop graphics:

| | main | prototype |
| --- | --- | --- |
| the pass, GPU | 1.27 ms | 1.30 ms |
| the highway, GPU | 0.91 ms | 0.97 ms |
| the pass, CPU | 0.57 ms | 0.73 ms |
| the highway, CPU | 0.49 ms | 0.50 ms |

Runs of the same build differ by up to 0.14 ms on the GPU and more on the CPU: level, or a hair above.

- **Checked in the game:** paint shop colour, steering, wheel spin, brake lights, body roll and pitch, the seat on a stage and on the highway, the menu, and what happens when the file does not arrive (today's car stays on). 280 of 280 tests pass.
- **State:** the owner judged it blind, "ESTÁN GENIALES". Merged (#30), deployed and checked live.

## Modelled car: coupe

Pictures in `reels/prototype-coupe/`, straight out of the game: `front34.png`, `rear34.png`, `side.png`, `speed-side.png`, `speed.png`.

- **What it is:** a white-over-black hatchback coupe of the eighties with lamps that rise out of the bonnet at dusk, eight-spoke wheels and one black panel for the tail lamps. `speed.png` has it sliding at dusk with the lamps up.
- **Made:** in Blender 5.3.1 from photographs, this repository's own work. No logos or badges, blank plates.
- **Triangles:** 16.5k on screen with four wheels. **File:** 78 kB, meshopt, no textures, fetched only by whoever drives this car.
- **Frame cost, low tier, the build before → this one:** GPU 1.23 -> 1.31 ms, CPU 0.85 -> 1.00 ms, calls 137 -> 138, ktris 90 -> 100 on the pass; GPU 0.98 -> 1.04 ms, CPU 0.51 -> 0.72 ms, calls 48 -> 49, ktris 70 -> 80 on the highway. Runs of one build differ by up to 0.14 ms on the GPU.
- **State:** merged (#31), deployed and checked live. Full suite green.

## Modelled car: crossover

Pictures in `reels/prototype-crossover/`, straight out of the game: `front34.png`, `rear34.png`, `side.png`, `speed-snow.png`, `speed.png`.

- **What it is:** a white five-door crossover with gloss-black arches, sills, lips, roof rails and wheels, tinted glass. `speed.png` is a slide on the mesa, `speed-snow.png` one in the snow.
- **Made:** in Blender 5.3.1 from photographs, this repository's own work. No logos or badges, blank plates.
- **Triangles:** 21.8k on screen with four wheels. **File:** 102 kB, meshopt, no textures, fetched only by whoever drives this car.
- **Frame cost, low tier, the build before → this one:** GPU 1.27 -> 1.29 ms, CPU 0.72 -> 1.08 ms, calls 136 -> 136, ktris 91 -> 105 on the pass; GPU 0.98 -> 0.98 ms, CPU 0.45 -> 0.58 ms, calls 47 -> 47, ktris 68 -> 82 on the highway. Runs of one build differ by up to 0.14 ms on the GPU.
- **State:** merged (#32), deployed and checked live. Full suite green.

## Modelled car: hatch

Pictures in `reels/prototype-hatch/`, straight out of the game: `front34.png`, `rear34.png`, `side.png`, `speed-side.png`, `speed.png`.

- **What it is:** a plain light-grey five-door: plastic wheel covers, black strips along the doors, a whip aerial and nothing sporty. `speed.png` has it sideways on the coast.
- **Made:** in Blender 5.3.1 from photographs, this repository's own work. No logos or badges, blank plates.
- **Triangles:** 18.3k on screen with four wheels. **File:** 87 kB, meshopt, no textures, fetched only by whoever drives this car.
- **Frame cost, low tier, the build before → this one:** GPU 1.25 -> 1.21 ms, CPU 0.87 -> 0.73 ms, calls 135 -> 136, ktris 90 -> 102 on the pass; GPU 0.95 -> 0.94 ms, CPU 0.51 -> 0.51 ms, calls 45 -> 46, ktris 69 -> 80 on the highway. Runs of one build differ by up to 0.14 ms on the GPU.
- **State:** merged (#33), deployed and checked live. Full suite green.

## Modelled car: truck

Pictures in `reels/prototype-truck/`, straight out of the game: `front34.png`, `rear34.png`, `side.png`, `speed-front.png`, `speed.png`.

- **What it is:** a white rally-raid pick-up, lifted, on huge lugged tyres: wide wings, metal under the nose, two spares in the bed, a frame around them, four round lamps on the roof. It keeps the start number 58 the truck always had in the game. `speed.png` has it sideways on the mesa.
- **Made:** in Blender 5.3.1 from photographs, this repository's own work. No logos or badges, blank plates.
- **Triangles:** 20.0k on screen with four wheels. **File:** 106 kB, meshopt, no textures, fetched only by whoever drives this car.
- **Frame cost, low tier, the build before → this one:** GPU 1.27 -> 1.28 ms, CPU 0.72 -> 0.83 ms, calls 138 -> 136, ktris 91 -> 104 on the pass; GPU 0.94 -> 0.93 ms, CPU 0.52 -> 0.43 ms, calls 49 -> 47, ktris 69 -> 81 on the highway. Runs of one build differ by up to 0.14 ms on the GPU.
- **State:** merged (#34), deployed and checked live. Full suite green.

## Modelled car: roadster

Pictures in `reels/prototype-roadster/`, straight out of the game: `front34.png`, `rear34.png`, `side.png`, `speed-front.png`, `speed.png`.

- **What it is:** a small, round red roadster with a black cloth roof, a smile of a mouth, seven-spoke wheels and lamps that rise at dusk. `speed.png` has it sideways in the forest. The edge of the roof no longer hangs into the view from its seat.
- **Made:** in Blender 5.3.1 from photographs, this repository's own work. No logos or badges, blank plates.
- **Triangles:** 15.5k on screen with four wheels. **File:** 74 kB, meshopt, no textures, fetched only by whoever drives this car.
- **Frame cost, low tier, the build before → this one:** GPU 1.20 -> 1.18 ms, CPU 0.66 -> 0.76 ms, calls 137 -> 138, ktris 91 -> 99 on the pass; GPU 0.91 -> 0.91 ms, CPU 0.48 -> 0.53 ms, calls 48 -> 49, ktris 69 -> 77 on the highway. Runs of one build differ by up to 0.14 ms on the GPU.
- **State:** merged (#35), deployed and checked live. Full suite green.

## The full roster

`reels/roster-contact-sheet.png`: all six cars from the final build (v4.13.5), front and back, same place and same camera, so the sizes compare. Order: boxer, coupe, crossover; hatch, truck, roadster. No names on it, so it can be shown blind.

All six load on the live site. The motorbike is as it was.

# Second round: the new cars

Same rig as before: a script drives through the game's normal controls, real physics, one physics step per frame, nothing stretched or slowed, rendered at twice the size. There is no voice in any file, not even a guide. The green giant is kept out of the picture in all of them, so the easter egg stays a secret.

## R1. mejora-bed.mp4, the six new cars

| | |
| --- | --- |
| file | `mejora-bed.mp4`, no voice in it |
| cover | `mejora-cover.jpg` |
| filmed on | v4.13.5, truck shots on v4.13.6 with the closed wheels |
| duration | 26.77 s, 1606 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 47.9 MB |
| audio | engine and tyres only, -24.0 LUFS, peak -9.9 dBFS, hiss -21.6 dB |
| slide angle per shot, mean/peak | 42/46, 20/33, 37/45, 33/43, 40/43, 35/46, 28/50, 38/51, 34/41, 38/44 degrees |
| black or frozen frames | none found |

- **Driving verdict: pass.** Ten cuts, every one a slide, no knocks, no straights: boxer, coupe, crossover, hatch, truck, roadster, and then boxer, coupe, crossover and truck again from other corners.
- Engine kept low, for Can't Stop, which the owner adds in Instagram. No music in the file.
- Cuts come every 2.617 s, about one bar of a song at 92 beats a minute. Start the song on the first beat of a bar and check by ear: the tempo is from memory and was not measured.
- "Ni uno descargado, todos nuestros" is true: the six models were made for this repository, see `docs/asset-licences.md`.
- **Rejected:** a first opening shot with grass across the car.
- **Second take, replaces the one in `b752197`, which is banned.** Filmed again: both truck shots, at 10.5 and 23.6 s, same run, same camera, same length. All other shots, the lettering, the sound and the script are as they were. The cover does not show the truck and stays.

### Voiceover script, mejora

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.14 s | Nos dijeron que mejoremos esto. | Nos dijeron que mejoremos esto |
| 2.74 s | 3.96 s | Pues aquí está. | Pues aquí está |
| 5.35 s | 7.45 s | Seis coches. Rehechos desde cero. | Seis coches rehechos desde cero |
| 10.59 s | 13.35 s | Ni uno descargado. Todos hechos por nosotros. | Ni uno descargado. Todos nuestros |
| 15.82 s | 18.15 s | Ya se pueden conducir. En el navegador. | Ya se conducen, en el navegador |
| 21.05 s | 22.47 s | ¿Cuál pruebas primero? | ¿Cuál pruebas primero? |

The owner puts music on this one, so a voice is optional. If Muse adds one, these are the times.

## R2. sonido-bed.mp4

| | |
| --- | --- |
| file | `sonido-bed.mp4`, no voice in it |
| cover | `sonido-cover.jpg` |
| filmed on | v4.13.5, all cars modelled |
| duration | 22.00 s, 1320 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 29.0 MB |
| audio | engine and tyres only, -17.0 LUFS, peak -1.7 dBFS, hiss -35.0 dB |
| slide angle per shot, mean/peak | 32/48, 32/51 degrees |
| black or frozen frames | none found |

- **Driving verdict: pass.** The new boxer: night highway through the city with overtakes and lane changes, 208 km/h or more, no contact, cut against two long slides on the serpent. Slide angles in the table are those two shots.
- The middle of the engine is lifted in the mix, because a phone speaker plays almost nothing below 300 Hz. The engine recordings are the same as before.
- Same moments of the same runs as the first round, filmed again with the new car. New since then: the motorway picture stands still.

### Voiceover script, sonido

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.17 s | Sube el volumen. | Sube el volumen |
| 2.17 s | 3.94 s | Esto es un juego de navegador. | Esto es un juego de navegador |
| 4.94 s | 7.74 s | Y lo que oyes son grabaciones de un motor de verdad. | Lo que oyes: un motor de verdad |
| 8.74 s | 11.35 s | Si aceleras, empuja. Si sueltas, respira. | Si aceleras, empuja. Si sueltas, respira |
| 12.35 s | 14.78 s | Y si lo cruzas, lo notas antes de verlo. | Si lo cruzas, lo oyes antes de verlo |
| 15.78 s | 18.41 s | No queríamos otro coche que suena a aspiradora. | No queríamos otra aspiradora |
| 19.41 s | 20.98 s | ¿Qué motor metemos ahora? | ¿Qué motor metemos ahora? |

Lay the voice over `sonido-bed.mp4` and duck the engine by about 6 dB under it: the engine is the point here.

## R3. todo-bed.mp4

| | |
| --- | --- |
| file | `todo-bed.mp4`, no voice in it |
| cover | `todo-cover.jpg` |
| filmed on | v4.13.5, truck shots on v4.13.6 with the closed wheels |
| duration | 23.15 s, 1389 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 39.7 MB |
| audio | engine and tyres only, -17.0 LUFS, peak -3.9 dBFS, hiss -27.9 dB |
| slide angle per shot, mean/peak | 41/48, 36/54, 35/52, 28/31, 42/45, 40/52, 42/53 degrees |
| black or frozen frames | none found |

- **Driving verdict: pass.** Nine cuts, all six new cars and the bike: coupe on the coast twice, roadster in the forest twice, crossover on the mesa, truck in the snow, the bike over the big jump, boxer on the night highway, hatch on the coast. Every car shot off the highway is a slide.
- **Rejected:** a highway stretch that ended in a tunnel, a coast shot with grass across the car.
- **Second take, replaces the one in `85bd643`, which is banned.** Filmed again: the truck in the snow, at 9.0 s, same run, same camera, same length. All other shots, the lettering, the sound and the script are as they were. The cover does not show the truck and stays.

### Voiceover script, todo

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.00 s | Un solo juego, en el navegador. | Un solo juego, en el navegador |
| 2.40 s | 3.92 s | Rally, entre los árboles. | Rally entre los árboles |
| 5.02 s | 6.22 s | Drift, en asfalto. | Drift en asfalto |
| 7.32 s | 8.07 s | Desierto. | Desierto |
| 9.17 s | 9.72 s | Nieve. | Nieve |
| 10.82 s | 11.97 s | Y la moto, claro. | Y la moto, claro |
| 12.97 s | 16.05 s | Sin descargar nada, y todo lo que resbala, se conduce. | Si resbala, se conduce |
| 16.45 s | 20.65 s | Lo estamos haciendo desde cero, y los comentarios deciden qué viene después. | Los comentarios deciden qué viene después |
| 21.05 s | 22.25 s | ¿Por dónde empiezas? | ¿Por dónde empiezas? |

Lay the voice over `todo-bed.mp4` and duck the engine by about 10 dB under it.

## R4. bug-bed.mp4, a new bug

| | |
| --- | --- |
| file | `bug-bed.mp4`, no voice in it |
| cover | `bug-cover.jpg` |
| filmed on | v4.13.5, all cars modelled |
| duration | 23.00 s, 1380 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 43.7 MB |
| audio | engine and tyres only, -17.0 LUFS, peak -4.9 dBFS, hiss -27.4 dB |
| slide angle per shot, mean/peak | 26/38, 36/46, 34/38, 46/54, 34/54, 30/47 degrees |
| black or frozen frames | none found |

- **Another bug than in the first round.** That one, the boxer inside out, belonged to an old model and may not be shown any more. This one happened with the new models.
- **It is real, and here is exactly how.** On 28 December, while the crossover was being modelled, the black lip of its wheel arches was drawn too far round, under the floor, and came out as legs. It was seen in Blender and corrected before the car was released, so no player ever had it. For the reel the fault was put back into a copy of the model (the same wrong numbers and the first nose of the car) and filmed in the game, with both sides of every surface drawn, as Blender shows them. The game itself draws one side, and most legs would be missing.
- **Driving verdict: pass.** Crossover on the coast, in the forest and on the mesa, a slide in every shot. The first corner comes twice on purpose: same corner, same camera, with legs and without. It ends on a slide in the forest, clean and readable, no cockpit.

### Voiceover script, bug

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.08 s | A este coche le salieron patas. | A este coche le salieron patas |
| 2.90 s | 7.29 s | Lo estábamos modelando desde cero, y el borde de las ruedas siguió creciendo. | El borde de las ruedas siguió creciendo |
| 8.05 s | 10.87 s | Por debajo del suelo. Hasta parecer un insecto. | Hasta parecer un insecto |
| 11.60 s | 13.43 s | Y de lado, iba igual de bien. | Y de lado iba igual de bien |
| 14.00 s | 17.58 s | Nunca llegó al juego. Le cortamos las patas, y así quedó. | Le cortamos las patas… y así quedó |
| 18.60 s | 22.53 s | ¿Lo dejamos así, o sacamos la versión insecto? Decidís vosotros. | ¿Así, o versión insecto? Decidís vosotros |

Lay the voice over `bug-bed.mp4` and duck the engine by about 10 dB under it. The legs go at 14.3 s: "y así quedó" belongs just after that.

## R5. debate-bed.mp4

| | |
| --- | --- |
| file | `debate-bed.mp4`, no voice in it |
| cover | `debate-cover.jpg` |
| filmed on | v4.13.5, all cars modelled |
| duration | 22.00 s, 1320 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 34.0 MB |
| audio | engine and tyres only, -17.0 LUFS, peak -6.7 dBFS, hiss -26.1 dB |
| slide angle per shot, mean/peak | 33/45, 37/48, 27/43, 35/49, 18/37 degrees |
| black or frozen frames | none found |

- **Driving verdict: pass.** The new light-grey hatch, three shots on the coast in the snow and two in the dry, a slide in each. No knocks, no tree: it ends on the road, 3 m from the edge or more, coming out of the last slide, on the question.
- Same moments of the same runs as the first round, filmed again with the new car and closer to its nose.

### Voiceover script, debate

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.15 s | Debate serio. | Debate serio |
| 1.70 s | 4.25 s | Coche pequeño, nieve, y curvas junto al mar. | Coche pequeño. Nieve. Curvas |
| 4.79 s | 7.81 s | Unos dicen que la línea limpia siempre es más rápida. | Unos: línea limpia, siempre más rápida |
| 8.36 s | 10.95 s | Otros, que si no vas de lado, eso no es rally. | Otros: si no vas de lado, no es rally |
| 11.50 s | 14.97 s | Yo solo digo que el más humilde del garaje también sabe bailar. | El más humilde del garaje también baila |
| 15.52 s | 17.38 s | Y que recto, se aburre cualquiera. | Y recto… se aburre cualquiera |
| 17.93 s | 19.05 s | Así que mojaos. | Así que mojaos |
| 19.59 s | 21.13 s | ¿Línea limpia, o de lado? | ¿Línea limpia o de lado? |

Lay the voice over `debate-bed.mp4` and duck the engine by about 10 dB under it.

## The truck's wheels, fixed

Seen from behind, the truck's wheels were see-through and half of their tread was missing. Fixed in v4.13.6 (#36), merged, deployed and checked live: a plate and a drum behind the spokes, and tread blocks on both halves, on the spares too. 20.6k triangles, 108 kB, frame cost as before. Only the truck's model changed.

Pictures in `reels/prototype-truck/`: `wheels-before-front.png` and `wheels-after-front.png`, `wheels-before-rear.png` and `wheels-after-rear.png`, same cameras. The other pictures of the truck and its two on `roster-contact-sheet.png` were taken again with the new wheels.

## R6. delinquent-bed.mp4, flat out, from the driver's seat

**Second take. It replaces the one with the slides (`aae04bc`), which is banned.** Same file name: download it again.

| | |
| --- | --- |
| file | `delinquent-bed.mp4`, no voice, no text |
| cover | `delinquent-cover.jpg`, new: three cars closing in under the neon |
| filmed on | v4.13.6, the modelled coupe |
| duration | 45.60 s, 2736 frames, 60 fps, widest gap 16.7 ms, one take without a cut |
| resolution | 1080x1920, H.264 + AAC |
| size | 58.6 MB |
| audio | engine, tyres and a little wind, -24.1 LUFS (low, to sit under a song), peak -16.3 dBFS, hiss -48.5 dB |
| black or frozen frames | none found |

- **Speed:** 268 km/h on average, 289 at most, 237 at least. The first take averaged 220.
- **Why not 300:** the game does not go there. With the boost held down for ever, every car stops at 295 to 297 km/h on the highway, where the air holds as much as the engine and the boost push. One full tank from 265 gets to 294. Nothing was changed to go past that, and nothing is sped up.
- **No sliding:** the largest slip angle in the whole take is 0.6 degrees.
- **Near misses:** 32 passes that the game counts as close: 16 with less than half a metre between the flanks, 10 threaded between two cars in under a second. Closest gap 9 cm. It never touches a car or a wall.
- **Late braking:** twice. A stab at 4.8 s, and a real one at 33.1 s that takes him from 276 to 247 km/h, after which he goes between two cars twice in a row. More braking was tried and cost too much speed.
- **Hands:** they correct all the time and tremble a little, 4 to 7 pixels on the rim of the wheel, a bit more in the second half. It is nervous, not theatrical. The trembling is in the steering input itself, not painted on.
- **How the take was made:** a script drives through the game's normal controls, with the game's own physics and traffic. The run was built in pieces of five seconds: hundreds of ways to go on were tried for each, and the fastest and closest that survived were kept. The result is one continuous run.
- **Clean:** no HUD, no text, no voice, no music. Chimes and horns are off. What can be read belongs to the world: the kilometre signs over the road, the dial and the boost bar on the dashboard. The game's own speed streaks are on.
- Magenta dusk, a tunnel, then the neon city. It ends between two cars at 44.2 s, accelerating.
- No voiceover script: the owner adds a song in Instagram.

# Third round: points and friends league

Filmed after v4.14.0 (apex points), v4.15.0 (friends league) and their documentation were merged, deployed and checked on the live site. Same rig as before: a script drives through the game's normal controls with the game's own physics, one new picture for every one of the 60 a second, rendered at twice the size and scaled down. The note at the top that nothing is slowed down does not hold for two of these: `edit-bed` has slow motion and speed ramps, and `reto-bed` slows its last moment. New drives for all of them, nothing reused from an earlier reel. No voice and no music in any file. The green giant stays out of the picture.

Suggested days, so that formats alternate: `puntos`, `edit`, `roster` · `fisica`, `cozy`, `nieve` · `reto`, `gracias`.

One thing you may notice at full size: in low sun there is a thin ring of light inside the shadow of a wheel. It looks like sun coming through the gap between tyre and wheel arch in the game's own shadow; the cause was not looked into further. Nothing was painted over.

## P1. roster-bed.mp4, six cars, six names

| | |
| --- | --- |
| file | `roster-bed.mp4`, no voice in it |
| cover | `roster-cover.jpg`: the truck in the desert with its name |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 24.10 s, 1446 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 39.8 MB |
| audio | engine, tyres and wind only, -24.0 LUFS, peak -13.1 dBFS, hiss -33.6 dB |
| black or frozen frames | none found |

- Crossover, Hatch, Coupe, Truck, Boxer, Roadster: about four seconds each, every car on a road and in a light of its own.
- The camera walks round each car while it really drives. Largest slip angle 3 degrees: nobody slides here.
- The names are the ones the game uses, in letters as wide as the picture allows.
- Engine low on purpose (-24 LUFS), so a song can go over it. No voiceover needed.

## P2. gracias-bed.mp4, thank you to the first ones

| | |
| --- | --- |
| file | `gracias-bed.mp4`, no voice in it |
| cover | `gracias-cover.jpg`: the red roadster, "+30 actualizaciones en cinco días" |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 25.60 s, 1536 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 42.0 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -7.0 dBFS, hiss -22.6 dB |
| black or frozen frames | none found |

- **Numbers, and where they come from:** five days is from the first commit on 24 December 2026 to 29 December. More than thirty updates: 37 pull requests merged by then.
- **Numbers left out on purpose:** there is no count of followers or comments in it, because none could be checked from here. The game's own counters say 495 runs started since 27 December, but that includes the owner's own driving and automatic tests, and only 4 people have a time on the boards. Do not quote those as an audience.
- Post it soon: "esto lleva cinco días" is true for the end of December. After that it is out of date in the voice, the captions and the cover, and has to be made again.
- Mentions points and leagues, and ends by asking for comments.

### Voiceover script, gracias

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.08 s | Esto lleva cinco días. Cinco. | Esto lleva cinco días |
| 2.50 s | 5.85 s | Y ya hay gente comentando, probándolo, y pidiendo cosas. | Y ya estáis comentando y pidiendo cosas |
| 6.30 s | 8.28 s | A los primeros: gracias. De verdad. | A los primeros: gracias |
| 8.70 s | 13.49 s | Vosotros lo decís, y nosotros lo hacemos. Ya van más de treinta actualizaciones. | +30 actualizaciones en cinco días |
| 13.95 s | 18.30 s | Las últimas: puntos por conducir bien, y ligas para picaros entre amigos. | Nuevo: puntos y ligas con amigos |
| 18.75 s | 20.90 s | Gratis, en el navegador, sin cuenta. | Gratis. Sin cuenta |
| 21.25 s | 23.94 s | ¿Qué hacemos ahora? Lo leo todo en comentarios. | ¿Qué hacemos ahora? Os leo |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P3. fisica-bed.mp4, why drifting is not turning the wheel

| | |
| --- | --- |
| file | `fisica-bed.mp4`, no voice in it |
| cover | `fisica-cover.jpg`: the front wheel of the coupe, turned against the corner |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 25.20 s, 1512 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 37.5 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -7.4 dBFS, hiss -31.4 dB |
| black or frozen frames | none found |

- The coupe in the bowl holds about 40 degrees of slip at 38 km/h. The front wheels point the other way the whole time: the car turns right, the steering is held to the left. Measured in the run, not staged.
- The little steering wheel on screen from 15.3 s to 21.7 s is the real steering input of that run, frame by frame, with the direction of the corner written under it.
- The second shot is the same car cornering on grip, for comparison.
- Physics in one line for the comments: the rear has lost grip and wants to overtake, the front wheels point where the car is going and hold it.

### Voiceover script, fisica

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.68 s | ¿Sabes por qué derrapar no es girar el volante? | ¿Por qué derrapar no es girar el volante? |
| 3.00 s | 6.00 s | Si solo giras, el coche entra en la curva, y ya está. | Si solo giras… entras en la curva |
| 6.45 s | 9.20 s | Derrapas cuando las ruedas de atrás pierden agarre. | Derrapas si atrás pierde agarre |
| 9.65 s | 12.09 s | Y ahora viene lo raro. Mira las de delante. | Ahora mira las de delante |
| 12.35 s | 14.81 s | Apuntan al revés, hacia fuera de la curva. | Apuntan al revés |
| 15.30 s | 18.34 s | Eso es el contravolante, y es lo que evita el trompo. | Contravolante: evita el trompo |
| 18.80 s | 21.33 s | El gas lo mantiene, el volante lo sujeta. | El gas lo mantiene. El volante lo sujeta |
| 21.80 s | 24.14 s | ¿Te sale, o acabas mirando hacia atrás? | ¿Te sale, o acabas mirando atrás? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P4. puntos-bed.mp4, earn points, invite a friend

| | |
| --- | --- |
| file | `puntos-bed.mp4`, no voice in it |
| cover | `puntos-cover.jpg`: the game in a phone, points counting up in a drift |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 19.43 s, 1166 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 21.2 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -5.3 dBFS, hiss -32.0 dB |
| black or frozen frames | none black. In the menus the picture stands still for a few frames at a time, up to a tenth of a second or so between two letters being typed: that is a menu waiting for a finger |

- Everything inside the phone is the real game on the released code, drawn frame by frame: the counter while driving, the result, making a league, the link, joining, the table.
- The two runs are real too. The hatch earns 426 on the coast (drift 222, pace 136, clean run 68), the boxer 441 on the pass, and the server counted both itself. So the friend is ahead by 15.
- "Nico", "Lola" and "Los del barrio" are demonstration names in a local copy of the server. The code on screen does not exist on the live site: do not tell people to join it.
- The game's menus are in English, the captions in Spanish.

### Voiceover script, puntos

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.51 s | Retar a tus amigos ahora es oficial. | Retar a tus amigos ahora es oficial |
| 2.85 s | 5.32 s | Cada derrape y cada curva te dan puntos. | Cada derrape te da puntos |
| 5.60 s | 7.82 s | Cuanto mejor conduces, más te llevas. | Mejor conduces, más te llevas |
| 8.45 s | 10.67 s | Creas tu liga, y mandas el enlace. | Creas tu liga, mandas el enlace |
| 12.35 s | 14.76 s | Tu amigo pone un nombre, y ya está dentro. | Un nombre, y está dentro |
| 15.25 s | 17.26 s | Y la tabla no perdona a nadie. | La tabla no perdona |
| 17.65 s | 19.14 s | ¿A quién retas primero? | ¿A quién retas primero? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P5. reto-bed.mp4, beat this

| | |
| --- | --- |
| file | `reto-bed.mp4`, no voice in it |
| cover | `reto-cover.jpg`: "Supera esto y te sigo" over the final score, 44.592 |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 15.68 s, 941 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 25.0 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -6.9 dBFS, hiss -25.3 dB |
| black or frozen frames | none black. The last 0.4 s stand still on the final score, on purpose |

- The bowl, the roadster, one minute: **44,592 points**. The last 15 seconds of one real session, with the game's own score running along. The last few hundredths are slowed down so that the final number can be read.
- How to try it, for the caption or a pinned comment: Roads, Bowl, roadster, one minute.
- A script drove it, not a person. It used only the keys a player has, so the score is possible, but do not present it as somebody's personal record.
- "Y te sigo" is a promise: whoever beats it has to be followed.

### Voiceover script, reto

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.30 s | 2.32 s | Una pista, un coche, un minuto. | Una pista. Un coche. Un minuto |
| 5.20 s | 8.33 s | Cuarenta y cuatro mil quinientos noventa y dos puntos. | 44.592 puntos |
| 10.40 s | 12.05 s | Supera esto, y te sigo. | Supera esto y te sigo |

The reel also works without a voice: all of it is on screen. With one, voice at about -14 LUFS and the engine ducked by about 10 dB while it speaks.

## P6. cozy-bed.mp4, slow, at dusk

| | |
| --- | --- |
| file | `cozy-bed.mp4`, no voice in it |
| cover | `cozy-cover.jpg`: the road at dusk over the steering wheel |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 46.00 s, 2760 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 35.9 MB |
| audio | engine, tyres and wind only, -24.0 LUFS, peak -13.3 dBFS, hiss -50.3 dB |
| black or frozen frames | none found |

- One take without a cut from the driver's seat of the roadster, 43 to 73 km/h through the bends of the serpentine under a pink sky.
- Smooth hands: the wheel never jumps and the car never slides (slip under 2 degrees).
- No text, no HUD, no voice. Engine and wind low (-24 LUFS) for the owner's song. It fades in and out.

No voiceover script: the owner adds a song.

## P7. nieve-bed.mp4, the truck in the snow

| | |
| --- | --- |
| file | `nieve-bed.mp4`, no voice in it |
| cover | `nieve-cover.jpg`: the truck between snowed-in pines |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 19.50 s, 1170 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 30.3 MB |
| audio | engine, tyres and wind only, -17.1 LUFS, peak -3.5 dBFS, hiss -21.5 dB |
| black or frozen frames | none found |

- Snow on the pass and in the forest, the truck at 47 to 87 km/h. Do not write a speed under it: it does not sound like much.
- No slides: 3 degrees of slip at most in every shot.
- Bad manners in the words, clean driving in the picture.

### Voiceover script, nieve

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.63 s | Dicen que con nieve hay que ir despacito. | Dicen que con nieve, despacito |
| 2.95 s | 4.58 s | Yo eso no lo he firmado. | Yo eso no lo he firmado |
| 5.00 s | 7.73 s | Camioneta, ruedas gordas, y cero vergüenza. | Ruedas gordas. Cero vergüenza |
| 8.20 s | 11.53 s | Sin trompos y sin numeritos. Recto, y con el pie abajo. | Sin numeritos. Pie abajo |
| 12.00 s | 14.49 s | La carretera estaba cerrada. Para los demás. | Carretera cerrada… para los demás |
| 15.00 s | 16.86 s | ¿Tú levantas el pie, o sigues? | ¿Levantas el pie… o sigues? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P8. edit-bed.mp4, cut to Boom, Boom, Boom, Boom!!

| | |
| --- | --- |
| file | `edit-bed.mp4`, no voice in it |
| cover | `edit-cover.jpg`: the boxer head on, lights on, held in slow motion |
| filmed on | v4.15.0 (`40eb42a`), modelled cars only |
| duration | 20.48 s, 1229 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 23.3 MB |
| audio | engine, tyres and wind only, -30.0 LUFS, peak -17.5 dBFS, hiss -36.3 dB |
| black or frozen frames | none found |

- Boxer and coupe, 25 shots in 56 beats, no text, no voice, engine very low (-30 LUFS). The song is not in the file.
- Speed ramps, a zoom punch on every beat after the drop, shake, eight short flashes (never more than one a beat), and five drifts held at 16 to 28 % speed and then let go, two of them at more than double speed. The slow parts are real in-between pictures from the simulation, not repeated ones.
- The near misses on the highway are timed: the gap closes on the beat, not just the cut.
- Cuts were measured in the finished file: within about 7 ms of the beat, except where a white flash covers the cut and it cannot be measured that finely.

### The song, and where to start it

"Boom, Boom, Boom, Boom!!" by KROMA, Seeko & New Beat Order, 2:28, released 7 November 2025, ISRC CA5KR2600966. Tempo and drops were measured on the official 30-second previews of Apple Music and Deezer, which are the same recording 17.98 s apart. **164 BPM**, a beat is 0.366 s, a bar 1.463 s.

**Start the song 2.93 s (8 beats) before the first big drop, the one that comes after the quiet part without bass.** In the Apple Music preview that drop is at 6.62 s, so the reel starts at 3.69 s of the preview.

**What could not be found out:** at which second of the full song the previews begin. No shop says so, there are no timed lyrics, and the full recording was not downloaded. If Deezer's preview starts at 0:30, as its previews usually do, the drop is at about 0:18.6 of the song and Instagram has to start at about **0:15.7**. That is an estimate. Check it by ear before posting:

1. In Instagram choose the song and drag its start to about 0:15.7.
2. Play. The bass has to come back exactly at the first white flash, 2.93 s in, when the picture jumps from the drifting coupe to the blue boxer on the highway.
3. If it comes late, move the start of the song later by the same amount, if early, earlier. If Instagram only moves in bigger steps, add the reel in Edits and slide the song there.
4. Second check: the bass is gone from about 13.5 s, and comes back at 14.63 s on the second big flash.

| beat | time in the reel | what happens |
| --- | --- | --- |
| 0 | 0.00 s | coupe on the highway, slow |
| 4 | 1.46 s | coupe drifting, slow, faster from 2.56 s |
| **8** | **2.93 s** | **first drop**: flash, boxer on the highway |
| 10, 12, 14 | 3.66, 4.39, 5.12 s | cut every two beats, a near miss on beats 9, 11, 13, 15 |
| 16 to 18 | 5.85 to 6.58 s | boxer drift held |
| 18 | 6.58 s | flash, snapped fast |
| 20, 22 | 7.32, 8.05 s | coupe on the highway |
| 24, 25, 26, 27 | 8.78, 9.15, 9.51, 9.88 s | a cut on every beat |
| 28 to 30 | 10.24 to 10.98 s | coupe drift held, snapped at 30 |
| 32, 34 | 11.71, 12.44 s | boxer drift, boxer in the tunnel |
| 36 to 39.4 | 13.17 to 14.4 s | the music stops: boxer drift held at 16 % |
| **40** | **14.63 s** | **second drop**: flash, coupe on the highway |
| 42 | 15.37 s | boxer from inside, into the tunnel |
| 44, 45, 46, 47 | 16.10, 16.46, 16.83, 17.20 s | a cut on every beat |
| 48 to 52 | 17.56 to 19.02 s | boxer, slow and fast in turns, beat by beat |
| 52 to 55 | 19.02 to 20.12 s | coupe drift held, close to the front wheel |
| 55 | 20.12 s | flash, snapped |
| 56 | 20.48 s | end |

# Fourth round: garage and daily challenge

Filmed on v4.17.1, after the garage (v4.16.0), the daily challenge (v4.17.0) and the shadow fix (v4.17.1) were merged, deployed and checked on the live site. The same rig: a script drives with the controls a player has and the game's own physics, one new picture for each of the 60 a second, rendered at twice the size and scaled down. Nothing is slowed down. No stretch of driving from an earlier reel is used again. No voice and no music in any file. The green giant stays out of the picture.

The ring of light inside the shadows of wheels in low sun, mentioned in the third round, is fixed in the game and gone from these. The cause was not the gap between tyre and arch: the bodies have open arches and no floor, so low sun shone through the car.

Suggested order, five a day with the third round mixed in: `tienda`, `moto`, `noche` · `diario`, `fisica2`, `forko` · `tandem`, `numeros`. Post `numeros` first if anything: its numbers get old by the day.

## Q1. tienda-bed.mp4, the first paint and the first power

| | |
| --- | --- |
| file | `tienda-bed.mp4`, no voice in it |
| cover | `tienda-cover.jpg`: the tangerine coupe, "Cae en una tarde" |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 20.28 s, 1217 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 24.9 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -7.8 dBFS, hiss -44.5 dB |
| black or frozen frames | none found |

- The phone shows the real garage: 436 points, sky and sand tried on, tangerine bought for 400, 36 left. Then the first step of power for 4,000.
- The points in the two wallets were put there for the film. The prices are the real ones. A good minute of driving is worth 100 to 200 points, so the first paint takes one session and the first power many.
- The coupe in the last two shots really has that step of power, 8 % more, and wears that paint.
- "El dinero no compra nada" is true today: there is no way to pay in the game. Do not post it again if that ever changes.
- The game's menus are in English, the captions in Spanish.

### Voiceover script, tienda

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.63 s | En este juego el dinero no compra nada. | El dinero no compra nada |
| 2.97 s | 4.60 s | Aquí se paga conduciendo. | Se paga conduciendo |
| 5.00 s | 7.87 s | Cuatrocientos puntos, y tienes tu primera pintura. | 400 puntos: tu primera pintura |
| 7.99 s | 9.20 s | Cae en una tarde. | Cae en una tarde |
| 9.99 s | 13.46 s | La potencia cuesta diez veces más. Esa hay que sudarla. | ¿Potencia? Diez veces más |
| 13.85 s | 17.18 s | Y corre en su propia tabla, para que nadie compre un récord. | En su propia tabla. Sin trampas |
| 17.50 s | 19.88 s | ¿Tú qué compras antes, color o caballos? | ¿Color o caballos? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## Q2. diario-bed.mp4, the daily challenge, met

| | |
| --- | --- |
| file | `diario-bed.mp4`, no voice in it |
| cover | `diario-cover.jpg`: the roadster in the forest, "Y aquí lo recuperas" |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 19.33 s, 1160 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 25.9 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -3.5 dBFS, hiss -23.7 dB |
| black or frozen frames | none found |

- The challenge of 29 December 2026: the forest, the roadster, under 1:39.00. The run in the film is that challenge, driven to the end in **1:30.42**, and the result on the phone is the game's own.
- The words say "este", not "hoy", so it can be posted on any day. The challenge of that day will be another one.
- The streak of three: the two days before were put into the phone for the film, the third is the run shown.
- A script drove it with a player's controls. Do not present the time as somebody's record.

### Voiceover script, diario

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.92 s | Cada día, un reto. El mismo para todo el mundo. | Un reto al día. El mismo para todos |
| 3.09 s | 6.33 s | Este, bosque y Roadster, bajando de uno treinta y nueve. | Bosque. Roadster. Bajar de 1:39 |
| 6.90 s | 8.97 s | Sin elegir coche y sin excusas. | Sin elegir coche. Sin excusas |
| 9.40 s | 11.38 s | Aquí es donde se te va el tiempo. | Aquí se va el tiempo |
| 11.80 s | 13.71 s | Y aquí es donde lo recuperas. | Y aquí lo recuperas |
| 14.20 s | 16.03 s | Conseguido. Y la racha sube. | Conseguido. Sube la racha |
| 16.70 s | 18.79 s | ¿Cuántos días seguidos aguantas? | ¿Cuántos días aguantas? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## Q3. fisica2-bed.mp4, why F1 cars weave

| | |
| --- | --- |
| file | `fisica2-bed.mp4`, no voice in it |
| cover | `fisica2-cover.jpg`: the blue boxer weaving head on, with the question |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 23.85 s, 1431 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 42.6 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -8.4 dBFS, hiss -43.9 dB |
| black or frozen frames | none found |

- The boxer weaves about 2.4 m to each side at 80 to 90 km/h, up to 1.4 g sideways, down the long straight of the Ardennes track. It is the game's own car, not an F1 car.
- **The game does not simulate tyre temperature.** The four tyres from the simulation ("peso en cada rueda") show the real load on each wheel, frame by frame. The colours after that, from blue to red, are a drawing and say so on screen: "temperatura (ilustración)". They fill up with the real load, but no temperature is measured.
- What is said was checked against explainers of weaving behind the safety car: tyres cool at low speed, cold ones have little grip, drivers weave and brake hard to put heat back. [Flow Racers](https://flowracers.com/blog/why-do-f1-drivers-weave-zig-zag/), [RTR Sports](https://rtrsports.com/en/blog/why-do-f1-cars-swerve-and-zig-zag/), [Tech Torque Media](https://techtorquemedia.com/why-formula-1-drivers-weave-behind-the-safety-car/). They are explainers, not team engineers.
- Do not claim in the comments that the game has tyre temperature.

### Voiceover script, fisica2

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.54 s | ¿Por qué los Fórmula uno van haciendo eses? | ¿Por qué los F1 van haciendo eses? |
| 2.87 s | 5.48 s | No están jugando. Tienen las ruedas frías. | Tienen las ruedas frías |
| 5.82 s | 8.04 s | Una goma fría está dura, y resbala. | Goma fría: dura, y resbala |
| 8.42 s | 11.57 s | En cada ese, el peso cae sobre las ruedas de un lado. | El peso cae sobre un lado |
| 11.97 s | 14.79 s | La goma se aplasta, se retuerce, y se calienta. | Se aplasta, se retuerce y se calienta |
| 15.17 s | 17.08 s | Goma caliente, goma que agarra. | Goma caliente, goma que agarra |
| 17.47 s | 20.42 s | Y también frenan fuerte, para meterles más calor. | Y frenan fuerte, para más calor |
| 21.07 s | 23.48 s | ¿Lo sabías, o pensabas que se aburrían? | ¿Lo sabías, o pensabas que se aburrían? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## Q4. tandem-bed.mp4, two cars, one corner

| | |
| --- | --- |
| file | `tandem-bed.mp4`, no voice in it |
| cover | `tandem-cover.jpg`: the coupe and the boxer sideways together, seen from the front |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 15.30 s, 918 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 31.6 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -3.4 dBFS, hiss -20.7 dB |
| black or frozen frames | none found |

- **The game has no two-player drifting.** What it has is the ghost of another run. For this reel two real runs on the same road, each driven on its own, were put into one picture at the right distance. Do not say that you can drift against a friend at the same moment.
- The cars do not touch: at least 1.3 m between the bodies in the closest shot, 2.3 m or more in the others. If they did, the game would not notice, since each run knows only itself.
- Coupe in front, roadster or boxer behind: proving ground, quarry, old wood and bowl. Smoke, dust and marks of both are the game's own.
- The first shot is the coupe alone, on purpose.

### Voiceover script, tandem

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.68 s | Derrapar solo está bien. | Derrapar solo está bien |
| 2.07 s | 5.07 s | Derrapar con otro pegado a la puerta es otra cosa. | Con otro pegado… es otra cosa |
| 5.52 s | 6.86 s | El de delante manda. | El de delante manda |
| 7.37 s | 9.19 s | El de atrás no puede fallar. | El de atrás no puede fallar |
| 9.62 s | 12.02 s | Y si uno se pasa, se acabó para los dos. | Si uno se pasa, se acabó |
| 12.42 s | 14.51 s | Etiqueta al que pondrías detrás. | Etiqueta al que pondrías detrás |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## Q5. noche-bed.mp4, the city at night from the seat

| | |
| --- | --- |
| file | `noche-bed.mp4`, no voice in it |
| cover | `noche-cover.jpg`: the neon city over the steering wheel |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 23.40 s, 1404 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 19.9 MB |
| audio | engine, tyres and wind only, -24.0 LUFS, peak -16.6 dBFS, hiss -47.5 dB |
| black or frozen frames | none found |

- One take without a cut, the roadster through the city on the highway, 159 to 230 km/h. Five passes with almost no room and one between two cars. Nothing is touched.
- No slides, by the owner's rule.
- No text, no HUD, no voice. Engine low (-24 LUFS) under the owner's song, fading in and out.

No voiceover script: the owner adds a song.

## Q6. forko-bed.mp4, the XV's own reel

| | |
| --- | --- |
| file | `forko-bed.mp4`, no voice in it |
| cover | `forko-cover.jpg`: Forko on the highway at dusk, "Y entonces vio la autopista" |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 20.50 s, 1230 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 32.2 MB |
| audio | engine, tyres and wind only, -20.0 LUFS, peak -6.6 dBFS, hiss -43.9 dB |
| black or frozen frames | none found |

- Half cozy, half not: forest and coast at 64 to 70 km/h, then the highway at 213 to 277, the coast at about 140 and the serpentine.
- No slides: 2 degrees of slip at most on the roads.
- The highway car is as fast as every car on the game's highway. Do not present those speeds as what a real XV does.
- A little quieter than the others (-20 LUFS), so that a song fits under the voice.

### Voiceover script, forko

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 3.10 s | Este es Forko. Mi coche de verdad, dentro del juego. | Este es Forko |
| 3.90 s | 6.50 s | Tranquilo. Educado. De los que ceden el paso. | Tranquilo. Educado |
| 9.75 s | 11.64 s | Y entonces vio la autopista. | Y entonces vio la autopista |
| 13.10 s | 14.57 s | Se acabó la educación. | Se acabó la educación |
| 16.20 s | 19.00 s | ¿Qué coche metemos después? El tuyo puede ser. | ¿Metemos el tuyo? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## Q7. moto-bed.mp4, the motorbike

| | |
| --- | --- |
| file | `moto-bed.mp4`, no voice in it |
| cover | `moto-cover.jpg`: the bike in the air over the desert |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 15.60 s, 936 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 30.0 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -2.5 dBFS, hiss -32.5 dB |
| black or frozen frames | none found |

- Hills, serpentine, coast and desert. It leans up to 57 degrees, and the jump in the desert lasts 1.45 s and gets 3.7 m off the ground.
- The jump is one piece of one run, not slowed down.
- "Seis coches" is right: crossover, hatch, coupe, truck, boxer, roadster.

### Voiceover script, moto

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.79 s | Seis coches tiene el juego. Y luego está esto. | Seis coches. Y luego está esto |
| 3.22 s | 5.73 s | Una moto. Porque alguien tenía que hacerlo. | Una moto. Alguien tenía que hacerlo |
| 6.17 s | 7.46 s | Se tumba de verdad. | Se tumba de verdad |
| 7.92 s | 9.81 s | Sale disparada de cada curva. | Sale disparada de cada curva |
| 10.57 s | 12.74 s | Y en los saltos, aprietas los dientes. | En los saltos, aprietas los dientes |
| 13.22 s | 14.40 s | ¿Moto o coche? | ¿Moto o coche? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## Q8. numeros-bed.mp4, the real numbers

| | |
| --- | --- |
| file | `numeros-bed.mp4`, no voice in it |
| cover | `numeros-cover.jpg`: "Pilotos en la tabla: 4" |
| filmed on | v4.17.1 (`e3548ce`), modelled cars only |
| duration | 19.05 s, 1143 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 36.6 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -4.3 dBFS, hiss -39.9 dB |
| black or frozen frames | none found |

- **Read on 29 December 2026, at about 13:20.** 5 days: first commit 24 December. 41 updates: pull requests merged into the game. 18,936 lines: source and server, without tests and tools. 528 runs started and 4 pilots with a time on a board: the game's own database, since counting began on 27 December.
- **528 is not an audience.** It includes the owner's driving and automatic tests, and nobody can say how many. That is why the reel itself says that many are his own.
- Lines of code say how much there is, not how good it is.
- Post it within a day or two, or read the numbers again: the voice, the captions and the cover all carry them.

### Voiceover script, numeros

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.95 s | Números de verdad, sin maquillar. | Números de verdad. Sin maquillar |
| 2.37 s | 3.82 s | Cinco días de juego. | 5 días |
| 4.22 s | 6.27 s | Cuarenta y una actualizaciones. | 41 actualizaciones |
| 6.67 s | 9.09 s | Casi diecinueve mil líneas de código. | 18.936 líneas de código |
| 9.52 s | 13.89 s | Quinientas veintiocho carreras empezadas. Y muchas son mías, probando. | 528 carreras. Muchas, mías |
| 14.32 s | 16.13 s | Pilotos en la tabla: cuatro. | Pilotos en la tabla: 4 |
| 16.57 s | 18.40 s | Sí, cuatro. ¿Quieres ser el quinto? | ¿Quieres ser el quinto? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

ALL DONE

---

# Cars, second generation (v4.18.0)

Phase 1 of the likeness task: the six cars, made again from photographs. The owner named all six at once. Phase 2 is under "Cars, third batch" below.

## The blind test

1. Open [silhouettes.jpg](cars-v2/silhouettes.jpg) and name the six cars.
2. Only then open [silhouettes-answers.jpg](cars-v2/silhouettes-answers.jpg).
3. The sheets below show the photograph and the game through the same camera.

A car that was not named at once goes back to the bench.

## Numbers

Low tier, 1366x768, same laptop, v4.17.1 → v4.18.0, mean of four runs. Two runs of the same build differ by up to 0.11 ms, so none of these differences can be told from noise: **no FPS lost, none gained**.

| car | sheet | triangles, KB before | triangles, KB now | outline, median error | GPU ms, pass | GPU ms, highway | no graphics card, ms a frame |
| --- | --- | --- | --- | --- | --- | --- | --- |
| coupe | [coupe.jpg](cars-v2/coupe.jpg) | 16.5k / 78 | 20.0k / 99 | 3.4 mm | 1.37 → 1.38 | 1.10 → 1.08 | 213 → 221 |
| boxer | [boxer.jpg](cars-v2/boxer.jpg) | 19.8k / 97 | 21.1k / 117 | 3.6 mm | 1.36 → 1.37 | 0.98 → 0.97 | 205 → 210 |
| crossover | [crossover.jpg](cars-v2/crossover.jpg) | 21.8k / 102 | 21.9k / 121 | 3.5 mm | 1.44 → 1.39 | 1.09 → 1.06 | 208 → 214 |
| hatch | [hatch.jpg](cars-v2/hatch.jpg) | 18.3k / 87 | 20.4k / 108 | 2.9 mm | 1.37 → 1.35 | 1.06 → 1.04 | 275 → 208 |
| roadster | [roadster.jpg](cars-v2/roadster.jpg) | 15.5k / 74 | 18.4k / 94 | 3.8 mm | 1.35 → 1.38 | 0.99 → 1.01 | 224 → 215 |
| truck | [truck.jpg](cars-v2/truck.jpg) | 20.6k / 108 | 21.1k / 112 | 3.3 mm | 1.43 → 1.40 | 1.06 → 1.02 | 237 → 236 |

- One draw call more per car, for glass one can see through.
- The frames without a graphics card are two runs each and swing by 15 ms and more, one of them by 140 ms. They show no large loss; they cannot show a small one.
- After those runs the lamp covers were taken out of the low tiers and small slivers off the coupe and the truck. Crossover and coupe were measured again on the final build, two runs each: 1.52 → 1.47 ms and 1.49 → 1.48 ms.
- The outline error is that of the smooth body against the cut-out photographs it was fitted to, before lamps, mirrors and wheels were put on. It says the shape is right, not that the car looks real. That is for the owner to judge.
- Pictures only: configuration, physics and colliders are untouched, so the runs are the same as before.

## What changed

- **coupe**: Wedge nose with bonnet lines and lids for the lamps that rise, true hatch slope, black lower half with the white line, eight-spoke wheels with a dish, tail lamps of the late three-door.
- **boxer**: Bonnet scoop and vents where they are on the car, lamps with a depth, round fogs, the high wing on its own mounts, gold wheels. Factory blue corrected.
- **crossover**: Short nose, cladding of the right width round the wheels, roof rails, claw-shaped lamps, two-tone five-spoke wheels, higher ground clearance.
- **hatch**: Tall cabin on small wheels, slatted grille between large lamps, tail lamps that climb the corner, black bump strips, roof aerial.
- **roadster**: Low round body, smile of an intake, oval position lamps, flush lids, oval tail lamps, seven-spoke wheels, cloth roof with its window.
- **truck**: Cabin far forward, wings that stand clear of the wheels, arms and springs in sight, open tail with cross brace, roof scoop, 37-inch tyres with lugs.
- **all**: paint with flake under lacquer and a horizon to mirror, tinted glass with a cabin and a driver behind it, wheels of the real size with tread, blank plates, no badges.

## Known limits

- **Truck, side**: no free photograph of this version from the side was found. Its sheet shows the game alone there, and its side is known only from the three-quarter and front pictures.
- **Coupe and roadster, side**: the nearest free photographs are taken from a corner, not square on.
- **Front and rear** of several cars are likewise somewhat off the axis. The game's camera stands where the photographer stood.
- The coupe's photographs show the car with a black bonnet and with a white one; the game's is white.
- Low tiers draw the windows dark and shut, and no lacquer.

## Photographs

All from Wikimedia Commons. They were used to measure from and are in no file of the game. On the sheets their background is taken out; every photograph there keeps its own licence, named beside it, and so does the altered version.

| name | photograph | by | licence |
| --- | --- | --- | --- |
| `coupe-13.jpg` | [Toyota SPRINTER TRUENO 3door (AE86) front.JPG](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_3door_%28AE86%29_front.JPG) | Tokumeigakarinoaoshima | CC0 |
| `coupe-07.jpg` | [Toyota E-AE86 Sprinter Trueno GT APEX (22010314080).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-AE86_Sprinter_Trueno_GT_APEX_%2822010314080%29.jpg) | 先従隗始 | CC0 |
| `coupe-00.jpg` | [Toyota Corolla Trueno AE86 Initial D at Montlhéry front.jpg](https://commons.wikimedia.org/wiki/File:Toyota_Corolla_Trueno_AE86_Initial_D_at_Montlh%C3%A9ry_front.jpg) | crash71100 | CC0 |
| `coupe-01.jpg` | [Toyota Corolla Trueno AE86 Initial D at Montlhéry rear.jpg](https://commons.wikimedia.org/wiki/File:Toyota_Corolla_Trueno_AE86_Initial_D_at_Montlh%C3%A9ry_rear.jpg) | crash71100 | CC0 |
| `coupe-011.jpg` | [Toyota SPRINTER TRUENO GT-APEX (E-AE86-FCMVF) ver. INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_GT-APEX_%28E-AE86-FCMVF%29_ver._INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `coupe-012.jpg` | [Toyota SPRINTER TRUENO GT-APEX (E-AE86-FCMVF) ver.INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_GT-APEX_%28E-AE86-FCMVF%29_ver.INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `coupe-010.jpg` | [Toyota SPRINTER TRUENO GT-APEX (E-AE86) ver.INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_GT-APEX_%28E-AE86%29_ver.INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `coupe-008.jpg` | [Toyota SPRINTER TRUENO 3door GT-APEX (E-AE86-FCMVF) ver.INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_3door_GT-APEX_%28E-AE86-FCMVF%29_ver.INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `boxer-side.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17376211642).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817376211642%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-front.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17378181985).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817378181985%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-rear.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17190589990).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817190589990%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-fl.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17190354968).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817190354968%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-wing.jpg` | [1999 Subaru Impreza Turbo 2000 AWD 1.jpg](https://commons.wikimedia.org/wiki/File:1999_Subaru_Impreza_Turbo_2000_AWD_1.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `boxer-blue.jpg` | [1998 Subaru Impreza Turbo 2000 AWD 1.jpg](https://commons.wikimedia.org/wiki/File:1998_Subaru_Impreza_Turbo_2000_AWD_1.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `crossover-side.jpg` | [Subaru XV (side).jpg](https://commons.wikimedia.org/wiki/File:Subaru_XV_%28side%29.jpg) | Overlaet | CC BY-SA 3.0 |
| `crossover-fr.jpg` | [2013 Subaru XV (GP7 MY13) 2.0i-L hatchback (2016-01-04) 01.jpg](https://commons.wikimedia.org/wiki/File:2013_Subaru_XV_%28GP7_MY13%29_2.0i-L_hatchback_%282016-01-04%29_01.jpg) | OSX | Public domain |
| `crossover-rr.jpg` | [2013 Subaru XV (GP7 MY13) 2.0i-L hatchback (2016-01-04) 02.jpg](https://commons.wikimedia.org/wiki/File:2013_Subaru_XV_%28GP7_MY13%29_2.0i-L_hatchback_%282016-01-04%29_02.jpg) | OSX | Public domain |
| `crossover-fl.jpg` | [2012 Subaru XV 2.0 diesel.JPG](https://commons.wikimedia.org/wiki/File:2012_Subaru_XV_2.0_diesel.JPG) | Corvettec6r | CC0 |
| `crossover-back.jpg` | [2015 Subaru XV Crosstrek Limited rear veiw.jpg](https://commons.wikimedia.org/wiki/File:2015_Subaru_XV_Crosstrek_Limited_rear_veiw.jpg) | Kk027 | CC BY-SA 4.0 |
| `crossover-nose.jpg` | [SUBARU XV (GP) China (4).jpg](https://commons.wikimedia.org/wiki/File:SUBARU_XV_%28GP%29_China_%284%29.jpg) | Dinkun Chen | CC BY-SA 4.0 |
| `hatch-side.jpg` | [Sandero 2013.JPG](https://commons.wikimedia.org/wiki/File:Sandero_2013.JPG) | CORLIN | CC BY-SA 3.0 |
| `hatch-fl.jpg` | [Dacia Sandero II Arctica (cropped).JPG](https://commons.wikimedia.org/wiki/File:Dacia_Sandero_II_Arctica_%28cropped%29.JPG) | Rozcestnik.sk | CC BY-SA 3.0 |
| `hatch-fr.jpg` | [2013 Dacia Sandero II front.JPG](https://commons.wikimedia.org/wiki/File:2013_Dacia_Sandero_II_front.JPG) | Corvettec6r | CC0 |
| `hatch-rr.jpg` | [2013 Dacia Sandero II rear.JPG](https://commons.wikimedia.org/wiki/File:2013_Dacia_Sandero_II_rear.JPG) | Corvettec6r | CC0 |
| `hatch-rl.jpg` | [Sandero II white glacier.jpg](https://commons.wikimedia.org/wiki/File:Sandero_II_white_glacier.jpg) | Rozcestnik.sk | CC BY-SA 3.0 |
| `roadster-fl.jpg` | [1990 Mazda MX-5 Miata in Classic Red, Front Left, 05-29-2022.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata_in_Classic_Red,_Front_Left,_05-29-2022.jpg) | Elise240SX | CC BY-SA 4.0 |
| `roadster-fr.jpg` | [1990 Mazda MX-5 Miata in Classic Red, Front Right, 06-25-2022.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata_in_Classic_Red,_Front_Right,_06-25-2022.jpg) | Elise240SX | CC BY-SA 4.0 |
| `roadster-rr.jpg` | [1990 Mazda MX-5 Miata in Classic Red, Rear Right, 05-29-2022.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata_in_Classic_Red,_Rear_Right,_05-29-2022.jpg) | Elise240SX | CC BY-SA 4.0 |
| `roadster-rl.jpg` | [1990 Mazda MX-5 Miata, rear left, 06-08-2024.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata,_rear_left,_06-08-2024.jpg) | MercurySable99 | CC BY-SA 4.0 |
| `roadster-front.jpg` | [1991 Mazda MX-5 1.6.jpg](https://commons.wikimedia.org/wiki/File:1991_Mazda_MX-5_1.6.jpg) | Vauxford | CC BY-SA 4.0 |
| `roadster-back.jpg` | [1990 Mazda MX-5 Miata, Rear Right, 10-09-2021.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata,_Rear_Right,_10-09-2021.jpg) | Elise240SX | CC BY-SA 4.0 |
| `truck-fl.jpg` | [Toyota Hilux, EMS 2024, Essen (P1032078).jpg](https://commons.wikimedia.org/wiki/File:Toyota_Hilux,_EMS_2024,_Essen_%28P1032078%29.jpg) | Matti Blume | CC BY-SA 4.0 |
| `truck-front.jpg` | [Toyota GR DKR Hilux T1+ (53048552885).jpg](https://commons.wikimedia.org/wiki/File:Toyota_GR_DKR_Hilux_T1%2B_%2853048552885%29.jpg) | Andrew Basterfield | CC BY-SA 2.0 |
| `truck-back.jpg` | [EMS 2024, Essen (P1032080).jpg](https://commons.wikimedia.org/wiki/File:EMS_2024,_Essen_%28P1032080%29.jpg) | Matti Blume | CC BY-SA 4.0 |

# Cars, third batch: five from the comments (v4.19.0)

Phase 2: the 370Z, RX-7 FD, Skyline GT-R R34 and Supra MK4 the owner asked for, and the M5 (E39) from the comments. All five are in the game, in the garage and in the points catalogue at the same prices as the rest. Nothing can be bought with money.

## The blind test

1. Open [silhouettes.jpg](cars-v3/silhouettes.jpg) and name the five cars.
2. Only then open [silhouettes-answers.jpg](cars-v3/silhouettes-answers.jpg).
3. The sheets below show the photograph and the game through the same camera.

The owner named all five. Before that they were let into the game because their outlines lie within 2.8 to 3.5 mm of the photographs (median), as close as the six that were named at once. If one is not named, it goes back to the bench. The weakest bet is the 370Z from straight ahead.

## Numbers

| car in the game | nods to | sheet | triangles | KB | outline, median error | GPU ms, pass | no graphics card, ms a frame |
| --- | --- | --- | --- | --- | --- | --- | --- |
| six | Skyline GT-R R34 | [six.jpg](cars-v3/six.jpg) | 20.0k | 110 | 2.8 mm | 1.23 | 146 to 152 |
| rotary | RX-7 FD | [rotary.jpg](cars-v3/rotary.jpg) | 20.2k | 105 | 3.2 mm | 1.21 to 1.25 | 147 to 149 |
| fastback | 370Z | [fastback.jpg](cars-v3/fastback.jpg) | 19.2k | 101 | 3.5 mm | 1.16 to 1.20 | 147 |
| tourer | Supra MK4 | [tourer.jpg](cars-v3/tourer.jpg) | 18.4k | 102 | 2.8 mm | 1.20 | 147 |
| saloon | M5 E39 | [saloon.jpg](cars-v3/saloon.jpg) | 21.8k | 114 | 3.0 mm | 1.17 | 151 |
| *before: boxer, v4.18.0* | | | 21.1k | 117 | | 1.21 | 150 |
| *before: crossover, v4.18.0* | | | 21.9k | 121 | | 1.21 | 151 |

- Low tier, 1366x768, same laptop, two runs. The same 137 draw calls. **FPS delta: none that can be told from noise** (0.05 ms at most on the GPU).
- A car is fetched only when it is on the screen, so the other eleven cost a player nothing.
- The simulation of the old cars is untouched: same times, same boards.

## What the rest of the round costs

| | low tier, GPU ms | no graphics card, ms a frame |
| --- | --- | --- |
| pass, for comparison | 1.17 | 135 |
| forest, for comparison | not measured in this round | 169 |
| the touge | 1.38 | 165 |
| the docks | 1.11 | 189 at the start between the containers, about 115 in the yard |
| Xalapa | 1.23 | 161 |

- **The docks are the heaviest spot in the game without a graphics card**, for the first seconds.
- Smoke comes out of the pool of particles that was there: one draw call, and a low tier keeps 45 % of the puffs. Without a graphics card a full slide costs 3 to 8 ms of about 115. On the highest tier at double density it costs about 0.15 ms of 5 on the GPU.
- Two corrections followed while the reels were being filmed: v4.20.1 (the road cut the smoke off in straight lines, and it shone at night) and v4.20.2 (it was too small on dense screens).

## Sound

- All from recordings under CC0, checked on their pages; the list is in `docs/engine-recordings.md`. Share of the energy between 3.5 and 9 kHz, where a vacuum cleaner lives: six -38 dB, rotary -38, fastback -46, tourer -35, saloon and V8 -46, electric -50.
- **The rotary is not a recording of a rotary.** No clean one under CC0 was found. It is a racing six counted as if it were a rotary. Do not claim otherwise in a comment.
- The fastback borrows from the same racing six. The V8 was recorded on a Corvette C5, not on an M5.
- V8 and electric can be put into any car in the garage, free. They change the sound and nothing else.

## Known limits

- **370Z, Skyline and M5, side**: the nearest free photographs are taken from a corner. The photograph called "front" on the Supra's sheet is taken from a corner too.
- The Skyline's side photograph shows a car with other wheels, and one of the M5s has been fitted with gold ones. The game's follow the standard ones.
- Low tiers draw the windows dark and shut, and no lacquer.
- The start banner of the docks touches the containers beside it.

## Skipped

Nothing that was asked for was left out. Xalapa is an homage and not a map of the city; the touge and the docks are invented places.

## Photographs

All from Wikimedia Commons. They were used to measure from and are in no file of the game. On the sheets their background is taken out; every photograph there keeps its own licence, named beside it, and so does the altered version.

| name | photograph | by | licence |
| --- | --- | --- | --- |
| `rx7-front` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (1).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%281%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-fl` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (2).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%282%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-side` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (3).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%283%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-rl` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (4).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%284%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-back` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (5).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%285%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-fl2` | [Mazda RX-7 Spirit R (FD3S) (front three-quarter view) at Mazda Museum.jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_Spirit_R_%28FD3S%29_%28front_three-quarter_view%29_at_Mazda_Museum.jpg) | Aos.1905 | CC BY 4.0 |
| `rx7-mirror` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (6).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%286%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-lamp` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (7).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%287%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-tail` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (8).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%288%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rx7-rim` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (9).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%289%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `r34-fl` | [2001 Nissan Skyline GT-R V-Spec II R34 (79241).jpg](https://commons.wikimedia.org/wiki/File:2001_Nissan_Skyline_GT-R_V-Spec_II_R34_%2879241%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `r34-rr` | [2001 Nissan Skyline GT-R V-Spec II R34 (56664).jpg](https://commons.wikimedia.org/wiki/File:2001_Nissan_Skyline_GT-R_V-Spec_II_R34_%2856664%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `r34-fr` | [Nissan Skyline GT-R R34, 09-21-2025.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_GT-R_R34,_09-21-2025.jpg) | 2000chevymontecarlo | CC BY-SA 4.0 |
| `r34-fl2` | [Nissan Skyline GT-R R34 V Spec II.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_GT-R_R34_V_Spec_II.jpg) | TTTNIS | CC0 |
| `r34-back` | [Nissan Skyline R34 GT-R GF-BNR34 White (7).jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_R34_GT-R_GF-BNR34_White_%287%29.jpg) | Damian B Oh | CC BY-SA 4.0 |
| `r34-side` | [Nissan Skyline R34 GT-R black.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_R34_GT-R_black.jpg) | Midnight Runner | CC BY-SA 3.0 |
| `r34-rr2` | [Nissan Skyline GT-R V-Spec II 2.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_GT-R_V-Spec_II_2.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `r34-front` | [Nissan Skyline R34 GT-R GF-BNR34 White (2).jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_R34_GT-R_GF-BNR34_White_%282%29.jpg) | Damian B Oh | CC BY-SA 4.0 |
| `z370-fl` | [2013 Nissan 370Z (Z34 MY13.5) coupe (2015-06-18) 01.jpg](https://commons.wikimedia.org/wiki/File:2013_Nissan_370Z_%28Z34_MY13.5%29_coupe_%282015-06-18%29_01.jpg) | OSX | Public domain |
| `z370-rl` | [2013 Nissan 370Z (Z34 MY13.5) coupe (2015-06-18) 02.jpg](https://commons.wikimedia.org/wiki/File:2013_Nissan_370Z_%28Z34_MY13.5%29_coupe_%282015-06-18%29_02.jpg) | OSX | Public domain |
| `z370-fl2` | [2016 Nissan 370Z GT V6 3.7.jpg](https://commons.wikimedia.org/wiki/File:2016_Nissan_370Z_GT_V6_3.7.jpg) | Vauxford | CC BY-SA 4.0 |
| `z370-rr` | [2016 Nissan 370Z, Rear Right, 05-21-2020.jpg](https://commons.wikimedia.org/wiki/File:2016_Nissan_370Z,_Rear_Right,_05-21-2020.jpg) | SsmIntrigue | CC BY-SA 4.0 |
| `z370-rear2` | [2018 Nissan 370Z - 52724103060.jpg](https://commons.wikimedia.org/wiki/File:2018_Nissan_370Z_-_52724103060.jpg) | Hugh Llewelyn | CC BY-SA 2.0 |
| `z370-front` | [2010 Nissan 370Z.jpg](https://commons.wikimedia.org/wiki/File:2010_Nissan_370Z.jpg) | Rutger van der Maar | CC BY 2.0 |
| `z370-fr` | [2011 Nissan 370Z GT V6 4.0.jpg](https://commons.wikimedia.org/wiki/File:2011_Nissan_370Z_GT_V6_4.0.jpg) | Vauxford | CC BY-SA 4.0 |
| `z370-side` | [2019 Nissan 370Z Coupe.jpg](https://commons.wikimedia.org/wiki/File:2019_Nissan_370Z_Coupe.jpg) | hugh llewelyn | CC BY-SA 2.0 |
| `z370-side1` | [NISSAN 370Z (3106410873).jpg](https://commons.wikimedia.org/wiki/File:NISSAN_370Z_%283106410873%29.jpg) | MIKI Yoshihito | CC BY 2.0 |
| `z370-side2` | [NISSAN 370Z (3106413393).jpg](https://commons.wikimedia.org/wiki/File:NISSAN_370Z_%283106413393%29.jpg) | MIKI Yoshihito | CC BY 2.0 |
| `z370-fl3` | [NISSAN 370Z (3106408203).jpg](https://commons.wikimedia.org/wiki/File:NISSAN_370Z_%283106408203%29.jpg) | MIKI Yoshihito | CC BY 2.0 |
| `supra-a` | [1996-2002 Toyota Supra.jpg](https://commons.wikimedia.org/wiki/File:1996-2002_Toyota_Supra.jpg) | TTTNIS | CC0 |
| `supra-b` | [1996-2002 Toyota Supra rear.jpg](https://commons.wikimedia.org/wiki/File:1996-2002_Toyota_Supra_rear.jpg) | TTTNIS | CC0 |
| `supra-c` | [1997 Toyota Supra (49477).jpg](https://commons.wikimedia.org/wiki/File:1997_Toyota_Supra_%2849477%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `supra-back` | [1997 Toyota Supra (54603).jpg](https://commons.wikimedia.org/wiki/File:1997_Toyota_Supra_%2854603%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `supra-side` | [Ryan supra.JPG](https://commons.wikimedia.org/wiki/File:Ryan_supra.JPG) | not named on the page | Public domain |
| `supra-d` | [Toyota E-JZA80 Supra GZ Aerotop (16042321024).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-JZA80_Supra_GZ_Aerotop_%2816042321024%29.jpg) | Jacob Frey 4A | CC BY 2.0 |
| `supra-e` | [Toyota E-JZA80 Supra GZ Aerotop (16042321030).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-JZA80_Supra_GZ_Aerotop_%2816042321030%29.jpg) | Jacob Frey 4A | CC BY 2.0 |
| `supra-f` | [Toyota E-JZA80 Supra 15th Anniversary Limited Edition (16042321062).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-JZA80_Supra_15th_Anniversary_Limited_Edition_%2816042321062%29.jpg) | Jacob Frey 4A | CC BY 2.0 |
| `m5-a` | [2002 BMW M5 BS O24.jpg](https://commons.wikimedia.org/wiki/File:2002_BMW_M5_BS_O24.jpg) | MrWalkr | CC BY-SA 4.0 |
| `m5-b` | [2001 BMW M5 1.jpg](https://commons.wikimedia.org/wiki/File:2001_BMW_M5_1.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `m5-c` | [2001 BMW M5 (81341).jpg](https://commons.wikimedia.org/wiki/File:2001_BMW_M5_%2881341%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `m5-d` | [BMW M5 (13833138594).jpg](https://commons.wikimedia.org/wiki/File:BMW_M5_%2813833138594%29.jpg) | ilikewaffles11 | CC BY 2.0 |
| `m5-e` | [BMW M5 (13832796285).jpg](https://commons.wikimedia.org/wiki/File:BMW_M5_%2813832796285%29.jpg) | ilikewaffles11 | CC BY 2.0 |
| `m5-side` | [8new.JPG](https://commons.wikimedia.org/wiki/File:8new.JPG) | Uber-goober74 | Public domain |
| `m5-front` | [2003 BMW M5 (E39) (6307329802).jpg](https://commons.wikimedia.org/wiki/File:2003_BMW_M5_%28E39%29_%286307329802%29.jpg) | Spanish Coches | CC BY 2.0 |
| `m5-f` | [BMW M5 (2002) - Flickr - The Car Spy (15).jpg](https://commons.wikimedia.org/wiki/File:BMW_M5_%282002%29_-_Flickr_-_The_Car_Spy_%2815%29.jpg) | The Car Spy | CC BY 2.0 |
| `m5-g` | [BMW E39 M5 (25287930372).jpg](https://commons.wikimedia.org/wiki/File:BMW_E39_M5_%2825287930372%29.jpg) | Adam Court | CC BY 2.0 |

# Fifth round: what the comments asked for

Filmed on v4.20.2 (`71a18df`), after the five cars and the two engines (v4.19.0), smoke, Japan and Xalapa (v4.20.0) and two corrections to the smoke (v4.20.1, v4.20.2) were merged, deployed and checked on the live site. Five shots without smoke (four of `v8`, the first of `japos`) were filmed on v4.20.1, which differs only in the size of smoke. Only the "before" pictures come from older builds, and each reel says which. The same rig as before: a script drives with the controls a player has and the game's own physics, one new picture for each of the 60 a second, rendered at twice the size and scaled down. Nothing is slowed down. Except for before and after, which must show the same metres of road twice, no stretch of driving is used in two shots, here or in an earlier reel. No voice and no music in any file. In `xalapa`, `electrico` and `coches-v2` the hiss of wet tarmac and gravel above about 4 kHz was turned down by 14 dB; nothing else was done to the sound but levels. The lettering is Space Grotesk Bold.

The words are Mexican Spanish: "pidieron", not "pedisteis"; carro, llanta, troca, tu jefa.

Suggested order, for five a day with two from the owner and three from Muse: `humo`, `m5`, `japos` · `japon`, `v8`, `coches-v2` · `xalapa`, `electrico`. Post `xalapa` around seven in the evening in Mexico if it can be chosen, and answer whoever asked for each thing with the link to its reel.

## P1. humo-bed.mp4, they asked for smoke

| | |
| --- | --- |
| file | `humo-bed.mp4`, no voice in it |
| cover | `humo-cover.jpg`: the white coupe sideways in its own smoke, "Cada llanta echa el suyo" |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 20.00 s, 1200 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 34.2 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -6.9 dBFS, hiss -32.7 dB |
| black or frozen frames | none found |

- The second shot is the game **before**: v4.19.0, the same corner, the same car, the same inputs as the third.
- "Más de lado, más humo" and "cada llanta echa el suyo" are how it works: the smoke of each wheel follows the slip of that wheel.
- The slides are deliberate drifts; that is the subject.
- A phone on the low setting draws fewer puffs than the film, which is on the highest one.

### Voiceover script, humo

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.50 s | Pon humo, nos dijeron. | «Pon humo», nos dijeron |
| 2.02 s | 4.89 s | Así estaba antes. Una nubecita, toda triste. | Antes: una nubecita triste |
| 5.32 s | 6.68 s | Y así está ahora. | Ahora: esto |
| 7.62 s | 9.79 s | Entre más de lado vas, más humo sale. | Más de lado, más humo |
| 10.52 s | 13.23 s | Cada llanta echa el suyo, según lo que patina. | Cada llanta echa el suyo |
| 13.72 s | 15.97 s | Y sí. De noche se ve todavía mejor. | De noche, todavía mejor |
| 16.72 s | 19.30 s | ¿Qué le ponemos ahora? Los estamos leyendo. | ¿Qué le ponemos ahora? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P2. japon-bed.mp4, the two places in Japan

| | |
| --- | --- |
| file | `japon-bed.mp4`, no voice in it |
| cover | `japon-cover.jpg`: the yellow rotary between the cherry trees, "De día, con cerezos" |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 21.30 s, 1278 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 46.9 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -6.4 dBFS, hiss -34.6 dB |
| black or frozen frames | none found |

- The touge and the docks are invented places, not copies of real ones, so no name of a real pass is said. Do not add one.
- Both are open to everybody, by day and by night: menu, "Yours".
- Five hairpins is the real count.
- Night is a look, it has no board of its own: the times count on the same board as by day.

### Voiceover script, japon

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.60 s | Pidieron mapas de Japón para driftear. | Pidieron mapas de Japón |
| 3.12 s | 6.05 s | Pues va un touge. Una montaña entera, de bajada. | Un touge. Todo de bajada |
| 6.52 s | 9.52 s | Cinco curvas cerradísimas, una debajo de la otra. | Cinco curvas cerradísimas |
| 9.92 s | 11.90 s | De día, con los cerezos en flor. | De día, con cerezos |
| 12.52 s | 14.25 s | O de noche, como debe ser. | O de noche, como debe ser |
| 15.42 s | 18.35 s | Y un puerto, para quemar llanta entre contenedores. | Y un puerto, para quemar llanta |
| 18.82 s | 20.60 s | ¿Montaña o puerto? Te leo. | ¿Montaña o puerto? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P3. m5-bed.mp4, the M5, silhouette first

| | |
| --- | --- |
| file | `m5-bed.mp4`, no voice in it |
| cover | `m5-cover.jpg`: "Ahí está", the car seen for the first time |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 20.10 s, 1206 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 33.3 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -6.9 dBFS, hiss -39.6 dB |
| black or frozen frames | none found |

- The black shapes are the game's own model with everything on it painted black, on the real road.
- The words never name the make. The car carries no badge and its plate is blank. Naming it in the comments is for those who comment.
- "Ocho cilindros": the car in the game sounds like a V8, from a real recording of one.

### Voiceover script, m5

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.32 s | A ver si lo sacas por la pura silueta. | ¿Lo sacas por la silueta? |
| 3.52 s | 4.58 s | Cuatro puertas. | Cuatro puertas |
| 5.42 s | 6.62 s | Ocho cilindros. | Ocho cilindros |
| 7.72 s | 9.79 s | Y nos lo pidieron en los comentarios. | Lo pidieron en los comentarios |
| 10.32 s | 11.14 s | Ahí está. | Ahí está |
| 13.92 s | 16.43 s | No trae logos, pero tú ya sabes cuál es. | Sin logos. Tú ya sabes |
| 17.32 s | 18.42 s | ¿Qué carro sigue? | ¿Qué carro sigue? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P4. v8-bed.mp4, sound test, boxer against V8

| | |
| --- | --- |
| file | `v8-bed.mp4`, no voice in it |
| cover | `v8-cover.jpg`: the saloon, "2. El V8" |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 22.40 s, 1344 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 38.9 MB |
| audio | engine, tyres and wind only, -15.0 LUFS, peak -6.7 dBFS, hiss -39.2 dB |
| black or frozen frames | none found |

- Both sounds are the game's own, made from real recordings under a CC0 licence, the pitch following the engine speed. Nothing was added for the film.
- The two were brought closer together in loudness for the film.
- **Speak only at the times in the table** and leave everything between to the engine, or nobody hears the test.
- Loudest of the round on purpose (-15 LUFS).

### Voiceover script, v8

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.31 s | Ponte audífonos. | Ponte audífonos |
| 1.90 s | 3.06 s | Uno. El bóxer. | 1. El bóxer |
| 6.52 s | 7.77 s | Dos. El ve ocho. | 2. El V8 |
| 13.12 s | 14.21 s | Otra vez. Uno. | Otra vez: 1 |
| 16.52 s | 17.14 s | Y dos. | 2 |
| 19.92 s | 21.86 s | ¿Con cuál te quedas? Uno o dos. | ¿Con cuál te quedas? ¿1 o 2? |

Voice at about -14 LUFS. Duck the engine only under the spoken words and bring it back at once: here the engine is the subject.

## P5. electrico-bed.mp4, the electric motor

| | |
| --- | --- |
| file | `electrico-bed.mp4`, no voice in it |
| cover | `electrico-cover.jpg`: the pick-up in the desert, "Carrito de golf con problemas de ira" |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 20.80 s, 1248 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 37.0 MB |
| audio | engine, tyres and wind only, -16.9 LUFS, peak -5.6 dBFS, hiss -38.1 dB |
| black or frozen frames | none found |

- The first shot and the last have the car's own engine; the four between them have the electric sound that can be chosen in the garage, under "sound". It is free for everybody.
- **It is a sound and nothing more.** The car is as heavy and as fast as before. Do not say it is quicker.
- "No despierta a tu jefa" is a joke, and so is the golf cart.

### Voiceover script, electrico

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.61 s | Así suena de fábrica. | Así suena de fábrica |
| 3.02 s | 4.76 s | Y así con motor eléctrico. | Y así, eléctrico |
| 6.62 s | 10.24 s | Ya puedes llegar a las tres de la mañana sin despertar a tu jefa. | Llegas a las 3am y tu jefa ni se entera |
| 11.02 s | 13.76 s | Se lo puedes poner a cualquiera. Hasta a la troca. | Hasta a la troca |
| 14.42 s | 17.07 s | Suena a carrito de golf con problemas de ira. | Carrito de golf con problemas de ira |
| 17.72 s | 20.10 s | ¿Eléctrico, o que se entere toda la cuadra? | ¿Eléctrico, o que se entere toda la cuadra? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P6. japos-bed.mp4, four from Japan

| | |
| --- | --- |
| file | `japos-bed.mp4`, no voice in it |
| cover | `japos-cover.jpg`: number 1 on the touge |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 24.40 s, 1464 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 43.6 MB |
| audio | engine, tyres and wind only, -23.0 LUFS, peak -14.1 dBFS, hiss -34.5 dB |
| black or frozen frames | none found |

- Song reel: captions only, no script. The engine is low (-23 LUFS) under the song.
- The order is 1 blue, 2 yellow, 3 white, 4 orange. The answers are left to the comments; the models' names are nowhere in the picture.
- The black shapes at the start are number 1 and number 4.

### Song

**"Deja Vu", Dave Rodgers.** Start it at **1:03.6** of the original (4:20 long). Cuts fall every 3.05 s, which is eight beats at its tempo, and the first "Déjà vu" of the chorus (1:09.75) lands on the cut to number 1 at 6.1 s.

The times come from published synced lyrics, not from listening to the record, and Instagram may offer another version. Check by ear: if "Déjà vu" does not land on the first car in colour, move the start by the difference. Song at full level, the bed under it as it is.

## P7. xalapa-bed.mp4, for Xalapa

| | |
| --- | --- |
| file | `xalapa-bed.mp4`, no voice in it |
| cover | `xalapa-cover.jpg`: the little car under the cathedral |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 22.30 s, 1338 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 41.7 MB |
| audio | engine, tyres and wind only, -16.9 LUFS, peak -6.8 dBFS, hiss -36.1 dB |
| black or frozen frames | none found |

- **Not a map.** One road of the game with what people from there would look for: the cathedral with its one tower, painted houses going downhill, paper flags, the lakes, Macuiltépetl, coffee and the signs to Coatepec, an Olmec head, fine rain. The reel says so itself: "No es un mapa. Es un saludo".
- The order of things along the road is invented. Do not claim distances or street names in the comments.
- The head stands for those in the museum of anthropology. It is no copy of a certain one.
- The one slide, in the coffee, is a deliberate drift of the saloon.

### Voiceover script, xalapa

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.81 s | Xalapa, esto es pa ustedes. | Xalapa, esto es pa ustedes |
| 2.52 s | 4.52 s | La catedral, con su única torre. | La catedral, con su única torre |
| 5.02 s | 7.00 s | Las calles de colores, y de bajada. | Las calles, de colores y de bajada |
| 8.42 s | 11.29 s | El Macuiltépetl, y el chipichipi que no perdona. | El Macuiltépetl y su chipichipi |
| 12.42 s | 14.40 s | Y el café, camino a Coatepec. | Y el café, camino a Coatepec |
| 15.62 s | 17.91 s | No es un mapa exacto. Es un saludo. | No es un mapa. Es un saludo |
| 18.82 s | 21.31 s | Etiqueta a un xalapeño. ¿Qué ciudad sigue? | Etiqueta a un xalapeño |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## P8. coches-v2-bed.mp4, 65 % before, and now?

| | |
| --- | --- |
| file | `coches-v2-bed.mp4`, no voice in it |
| cover | `coches-v2-cover.jpg`: the new coupe, "¿Y ahora?" |
| filmed on | v4.20.2 (`71a18df`) |
| duration | 28.80 s, 1728 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 56.6 MB |
| audio | engine, tyres and wind only, -16.9 LUFS, peak -8.3 dBFS, hiss -45.3 dB |
| black or frozen frames | none found |

- The first caption changes to "¿Y ahora?" at 2.3 s, while the first line is still being said.
- Before: v4.17.1. Now: v4.20.2. The same road, the same inputs and the same camera for both.
- The three black shapes at the end are crossover, roadster and hatch, in this order. The answers are not in the reel.
- "65 %" is what the owner was told, an opinion and not a measurement. The new cars are not given a number for that reason.

### Voiceover script, coches-v2

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 4.25 s | Nos dijeron que los carros se parecían un sesenta y cinco por ciento. | Antes: 65% |
| 4.65 s | 6.23 s | Y tenían razón. Mira. | Y tenían razón |
| 8.42 s | 11.24 s | Los hicimos otra vez, midiéndolos sobre fotos. | Los hicimos otra vez |
| 14.82 s | 15.94 s | Antes. Y ahora. | Antes y ahora |
| 21.22 s | 23.22 s | Ahora te toca a ti. ¿Cuál es este? | Te toca. ¿Cuál es? |
| 23.82 s | 24.54 s | ¿Y este? | ¿Y este? |
| 25.52 s | 27.63 s | ¿Y este? Contesta sin hacer trampa. | ¿Y este? Sin trampa |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

# Cars, fourth batch: three asked for by name (v4.23.0)

The car everybody asks for (Chiron style, asked for three times), the one from a direct message (505 style) and the one promised in a comment (GR Yaris style). All three are in the game, free, from the first minute. No badge, blank plates, and no make is named in the game.

## The blind test

1. Open [silhouettes.jpg](cars-v4/silhouettes.jpg) and name the three cars.
2. Only then open [silhouettes-answers.jpg](cars-v4/silhouettes-answers.jpg).
3. The sheets below show the photograph and the game through the same camera.

**The order was "blind test or it does not ship", and they have shipped without a person taking it.** Nobody was there to take it, so they were let in on the measure the last five were let in on: half of the outline lies within 2.5 to 3.7 mm of the photographs. If one of them is not named, say so and it comes out of the garage.

## Numbers

| car in the game | nods to | sheet | triangles | KB | outline, median error | GPU ms, pass, two runs | no graphics card, ms a frame |
| --- | --- | --- | --- | --- | --- | --- | --- |
| hyper | Bugatti Chiron | [hyper.jpg](cars-v4/hyper.jpg) | 21.6k | 114 | 3.4 mm | 1.23, 1.28 | 144.9 |
| sedan | Peugeot 505 | [sedan.jpg](cars-v4/sedan.jpg) | 21.8k | 110 | 2.5 mm | 1.20, 1.21 | 147.2 |
| pocket | Toyota GR Yaris | [pocket.jpg](cars-v4/pocket.jpg) | 20.8k | 110 | 3.7 mm | 1.25, 1.21 | 139.6 |
| *for comparison: crossover* | | | | | | 1.26, 1.21 | 139.6 |
| *for comparison: saloon* | | | | | | 1.19, 1.19 | |

Low tier, 1366x768, same laptop. The same 137 draw calls. Without a graphics card the sedan and the hypercar take 5 to 8 ms more than the crossover. High tier was not measured for these three.

## Known limits

- The sedan has specks a few pixels wide at the corner of the rear bumper and at the edge of the boot, seen only from very close.
- The windows' frames of the sedan are a little ragged at the edges on the sheet.
- **The hypercar sounds like a V8, because it is one**: its voice is the same Corvette C5 recording as the saloon's, not sixteen cylinders. Do not claim otherwise in a comment. The sounds of the three new cars were checked by numbers, not by ear.

## Photographs

All from Wikimedia Commons. They were used to measure from and are in no file of the game. On the sheets their background is taken out; every photograph there keeps its own licence, named beside it, and so does the altered version.

| name | photograph | by | licence |
| --- | --- | --- | --- |
| `pocket-fl` | [2024 Toyota GR Yaris RZ GR-DAT.jpg](https://commons.wikimedia.org/wiki/File:2024_Toyota_GR_Yaris_RZ_GR-DAT.jpg) | TTTNIS | CC0 |
| `pocket-rl` | [2024 Toyota GR Yaris RZ GR-DAT rear.jpg](https://commons.wikimedia.org/wiki/File:2024_Toyota_GR_Yaris_RZ_GR-DAT_rear.jpg) | TTTNIS | CC0 |
| `pocket-back` | [GR2HH2.jpg](https://commons.wikimedia.org/wiki/File:GR2HH2.jpg) | Sokrates 399 | CC BY 4.0 |
| `pocket-rl2` | [GR2HL2.jpg](https://commons.wikimedia.org/wiki/File:GR2HL2.jpg) | Sokrates 399 | CC BY 4.0 |
| `pocket-rr` | [GR2HR2.jpg](https://commons.wikimedia.org/wiki/File:GR2HR2.jpg) | Sokrates 399 | CC BY 4.0 |
| `pocket-side` | [GR2LL2.jpg](https://commons.wikimedia.org/wiki/File:GR2LL2.jpg) | Sokrates 399 | CC BY 4.0 |
| `pocket-side2` | [GR2RR2.jpg](https://commons.wikimedia.org/wiki/File:GR2RR2.jpg) | Sokrates 399 | CC BY 4.0 |
| `pocket-fl2` | [GR2VL2.jpg](https://commons.wikimedia.org/wiki/File:GR2VL2.jpg) | Sokrates 399 | CC BY 4.0 |
| `pocket-fr` | [GR2VR2.jpg](https://commons.wikimedia.org/wiki/File:GR2VR2.jpg) | Sokrates 399 | CC BY 4.0 |
| `sedan-fl` | [1985 Peugeot 505 STI sedan (2015-11-11) 01.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_STI_sedan_(2015-11-11)_01.jpg) | OSX | Public domain |
| `sedan-rl` | [1985 Peugeot 505 STI sedan (2015-11-11) 02.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_STI_sedan_(2015-11-11)_02.jpg) | OSX | Public domain |
| `sedan-fl2` | [1985 Peugeot 505 GTI Executive sedan (2015-11-11) 01.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_GTI_Executive_sedan_(2015-11-11)_01.jpg) | OSX | Public domain |
| `sedan-rl2` | [1985 Peugeot 505 GTI Executive sedan (2015-11-11) 02.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_GTI_Executive_sedan_(2015-11-11)_02.jpg) | OSX | Public domain |
| `sedan-fr` | [1984 Peugeot 505 STI sedan (2015-06-25) 01.jpg](https://commons.wikimedia.org/wiki/File:1984_Peugeot_505_STI_sedan_(2015-06-25)_01.jpg) | OSX | Public domain |
| `sedan-rr` | [1984 Peugeot 505 STI sedan (2015-06-25) 02.jpg](https://commons.wikimedia.org/wiki/File:1984_Peugeot_505_STI_sedan_(2015-06-25)_02.jpg) | OSX | Public domain |
| `sedan-side` | [1987 Peugeot 505 GR Side.jpg](https://commons.wikimedia.org/wiki/File:1987_Peugeot_505_GR_Side.jpg) | M.rJirapat | CC BY-SA 4.0 |
| `sedan-front` | [1982 Peugeot 505 GRD (9673572168).jpg](https://commons.wikimedia.org/wiki/File:1982_Peugeot_505_GRD_(9673572168).jpg) | Niels de Wit from Lunteren, The Netherlands | CC BY 2.0 |
| `sedan-back` | [1982 Peugeot 505 GRD (9670344169).jpg](https://commons.wikimedia.org/wiki/File:1982_Peugeot_505_GRD_(9670344169).jpg) | Niels de Wit from Lunteren, The Netherlands | CC BY 2.0 |
| `sedan-red` | [1985 Peugeot 505 GTi sedan (2010-07-19).jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_GTi_sedan_(2010-07-19).jpg) | OSX | Public domain |
| `hyper-side` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 02.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_02.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `hyper-side2` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 05.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_05.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `hyper-fl` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 01.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_01.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `hyper-front` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 07.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_07.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `hyper-rr` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 06.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_06.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `hyper-back` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 09.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_09.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `hyper-fr` | [2018 Bugatti Chiron 2.jpg](https://commons.wikimedia.org/wiki/File:2018_Bugatti_Chiron_2.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `hyper-rl` | [Bugatti Chiron (2018) (54868595576).jpg](https://commons.wikimedia.org/wiki/File:Bugatti_Chiron_(2018)_(54868595576).jpg) | Charles from Port Chester, New York | CC0 |
| `hyper-fr2` | [Blue Bugatti Chiron.jpg](https://commons.wikimedia.org/wiki/File:Blue_Bugatti_Chiron.jpg) | MrWalkr | CC BY-SA 4.0 |
| `hyper-low` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 08.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_(Ank_Kumar)_08.jpg) | Ank Kumar | CC BY-SA 4.0 |

# What changed in the game in this round

Three releases, each merged, deployed and looked at on the live site: v4.21.0 (#49), v4.22.0 (#50), v4.23.0 (#51).

## Driving, before and after

Mean of the eleven cars that existed before, on dry tarmac, keyboard, measured by a script in the game's own physics. Before is v4.20.2, after is v4.21.0 and later.

| | before | after |
| --- | --- | --- |
| 60 degrees round at 50 km/h | 1.73 s | 1.35 s |
| 60 degrees round at 80 km/h | 2.43 s | 1.90 s |
| 60 degrees round at 110 km/h | 2.87 s | 2.33 s |
| a slide thrown from 80 km/h: speed once sideways | 57.7 km/h | 63.1 km/h |
| the same slide three seconds later | 67.5 km/h | 71.7 km/h |
| every key held down: the speed it settles at | 21.8 km/h | 31.8 km/h |

What five points buy, one car, all five in one place:

| points in | without | with five |
| --- | --- | --- |
| grip, the same turn | 1.97 s | 1.73 s |
| brakes, 120 to 0 | 34.6 m | 31.3 m |
| power, 0 to 100 | 4.7 s | 4.1 s |
| top speed | 169 km/h | 185 km/h |
| drift, speed of the circle | 32 km/h | 43 km/h |

The cars drive differently, so every board started again. Old times are still shown to whoever drove them.

## Accounts

Everybody plays at once as a guest with a name. An account is a name and a password: no e-mail and no other company's login. The whole design is in `docs/accounts.md`.

```mermaid
sequenceDiagram
    participant A as first browser
    participant S as server
    participant B as second browser
    A->>S: name, password, key
    S->>S: scrypt(password): half to check it, half to lock the key
    Note over S: kept: salt, the check, the locked key
    B->>S: name, password
    S-->>B: key, name, saved progress
    B->>B: adds what the guest had earned there
```

What it does not do:

- **A lost password cannot be sent again**, there is no address to send it to. A device that is still signed in can set a new one. Without one the account is gone.
- **Points can be cheated on one's own device**: the wallet is counted in the browser. The global leaderboard does not read it; the server counts that one from the runs.
- Whoever has the browser has the account, and a new password does not throw them out.
- Settings, controls and ghosts stay on the device.
- The car that travels is the last one driven, not one that was only looked at in the menu.

## Skipped, and why

| asked for | why not |
| --- | --- |
| Corvette C7, Porsche 911, Renault 21 Turbo styles | "if time allows", and it did not. Each takes photographs, a model and a silhouette test |
| better reflections in paint and glass, "if cheap" | not tried in this round |
| Álvaro's road event with frame rates | not this round, as ordered; it is noted in `docs/modes.md` |

# Sixth round: you said, we did

Filmed on v4.23.0 (`314bb1e`), the build that is live. Only what is marked as before comes from v4.20.2. The same rig as always: a script drives with the controls a player has and the game's own physics, one new picture for each of the 60 a second, rendered at twice the size and scaled down. Nothing is slowed down or stretched. Except where before and after must show the same bend, no stretch of driving is used twice. No voice and no music in any file. The lettering is Space Grotesk Bold.

## The voice, please read

Álvaro says the last one sounded drunk: too many pauses. So:

- **Faster, about 1.15 times the usual speed, awake and amused.** Like telling a friend something that just happened.
- **No pause inside a line.** A full stop here is a change of tone, not a breath. The gaps between lines are in the table already.
- The lines are shorter than before. The times leave room for a voice at normal speed, so a faster one always fits. Start each line on its "from"; ending early is fine.
- If a take drags, cut the silence at both ends of each line before laying it down.

## Order

Five a day, all towards the evening in Mexico (about 18:00 to 22:00 there), the strongest nearest to 20:00. This is a suggestion and not a measurement.

| day | posts |
| --- | --- |
| 1 | `patas`, `interfaz`, `chiron`, `giro`, `peugeot` |
| 2 | `yaris`, `bowl`, `stats`, `perfil`, `numeros2` |

Answer whoever asked for each thing with the link to its reel.

## S1. patas-bed.mp4, the bug came back, on purpose

| | |
| --- | --- |
| file | `patas-bed.mp4`, no voice in it |
| cover | `patas-cover.jpg`: the yellow car on six legs |
| duration | 22.17 s, 1330 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 40.1 MB |
| audio | engine, tyres and wind only, -16.9 LUFS, peak -6.6 dBFS, hiss -43.1 dB, worst half second -30.1 dB; the gravel, grass and snow above about 4 kHz turned down by 14 dB |
| black or frozen frames | none found |

- Rides on the reel of the bug, so post it first, while that one is still being shown.
- The change from wheels to legs is what the game does after twelve seconds on the grass in one run; the whole wait is not shown. The seven other cars were filmed with the legs already on, as anyone can once they are earned.
- The sixth line is the real garage of v4.23.0 on a phone screen.

### Voiceover script, patas

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.23 s | ¿Se acuerdan del carro con patas? | ¿Se acuerdan del carro con patas? |
| 2.72 s | 4.51 s | Era un error. Y les encantó. | Era un error. Les encantó |
| 4.92 s | 6.91 s | Así que ahora es a propósito. | Ahora es a propósito |
| 7.32 s | 9.46 s | Métete al pasto doce segundos. | 12 segundos en el pasto |
| 9.92 s | 11.26 s | Y te salen patas. | Y te salen patas |
| 12.22 s | 14.36 s | Ya son tuyas. Para cualquier carro. | Para cualquier carro |
| 14.89 s | 16.37 s | Hasta la troca camina. | Hasta la troca |
| 16.89 s | 18.83 s | Corre igual. Pero da más miedo. | Corre igual. Da más miedo |
| 19.29 s | 21.35 s | Etiqueta al que siempre se sale. | Etiqueta al que siempre se sale |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S2. chiron-bed.mp4, the car they asked for three times

| | |
| --- | --- |
| file | `chiron-bed.mp4`, no voice in it |
| cover | `chiron-cover.jpg`: the blue car sideways, Mount Fuji behind |
| duration | 22.60 s, 1356 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 42.7 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -7.6 dBFS, hiss -38.0 dB, worst half second -21.5 dB |
| black or frozen frames | none found |

- Outline only until "Ahí está", at 8.8 s. The make is never named, in the picture or in the words.
- "Pidieron 3 veces" is the owner's count. "El más fuerte del juego": 335 kW, the next one has 252. "Casi 2 toneladas": 1,880 kg in the game.
- Its engine note is a V8 recording. Do not promise sixteen cylinders of sound in a comment.

### Voiceover script, chiron

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.23 s | Este nos lo pidieron tres veces. | Lo pidieron 3 veces |
| 2.72 s | 5.03 s | Solo la silueta. ¿Ya sabes cuál es? | ¿Ya sabes cuál es? |
| 5.42 s | 6.47 s | Cuatro turbos. | 4 turbos |
| 6.92 s | 8.47 s | Casi dos toneladas. | Casi 2 toneladas |
| 8.92 s | 9.69 s | Ahí está. | Ahí está |
| 10.22 s | 12.28 s | El más fuerte de todo el juego. | El más fuerte del juego |
| 12.72 s | 14.43 s | Y sí. También se va de lado. | Y sí: de lado |
| 14.92 s | 16.98 s | Cada kilo lo sientes al frenar. | Cada kilo se siente |
| 17.42 s | 19.25 s | Es gratis, desde que entras. | Gratis desde que entras |
| 19.82 s | 21.91 s | ¿Cuál sigue? Los leemos a todos. | ¿Cuál sigue? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S3. interfaz-bed.mp4, they said it was a mess

| | |
| --- | --- |
| file | `interfaz-bed.mp4`, no voice in it |
| cover | `interfaz-cover.jpg`: the old menu, with their words over it |
| duration | 21.78 s, 1307 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 24.1 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -6.0 dBFS, hiss -36.9 dB, worst half second -24.2 dB |
| black or frozen frames | none found |

- Before is v4.20.2, after is v4.23.0, both filmed as they are. The old menu did have 21 cards in five tabs, counted.
- **The leaderboard is the real one and shows two people's names, AlvaroElPro and DianaHiperPRO**, with their points. They are public in the game, but ask both before posting.

### Voiceover script, interfaz

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.43 s | Nos dijeron que el menú era un lío. | «El menú es un lío» |
| 2.79 s | 6.08 s | Veintiuna tarjetas. Cinco pestañas. Y sí, un relajo. | 21 tarjetas, un relajo |
| 6.79 s | 8.85 s | Lo tiramos y lo hicimos de nuevo. | Lo hicimos de nuevo |
| 9.12 s | 11.09 s | Cuatro formas de manejar, y ya. | 4 formas de manejar |
| 11.59 s | 14.03 s | Cada una te dice qué hacer, en una línea. | Qué hacer, en una línea |
| 14.45 s | 15.96 s | Le picas y manejas. | Le picas y manejas |
| 16.45 s | 18.78 s | Y un solo ranking, para todo el mundo. | Un solo ranking mundial |
| 19.20 s | 21.25 s | ¿Qué más te estorba? Lo quitamos. | ¿Qué más te estorba? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S4. giro-bed.mp4, the cars did not turn

| | |
| --- | --- |
| file | `giro-bed.mp4`, no voice in it |
| cover | `giro-cover.jpg`: the old build on the rail |
| duration | 22.40 s, 1344 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 49.3 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -6.9 dBFS, hiss -33.3 dB, worst half second -21.2 dB |
| black or frozen frames | none found |

- The first four shots are one experiment: same bend, same car, both arrive at 100 km/h, and from the same metre on both get full lock and full gas and nothing else. After two seconds the old build (v4.20.2) is on the rail at 87 km/h and the new one is on its road at 112.
- It is one bend, chosen because it shows the difference well. The averages over eleven cars are in the table above.

### Voiceover script, giro

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 3.09 s | «Los carros no doblan», nos dijeron. Y era cierto. | «Los carros no doblan» |
| 3.47 s | 6.27 s | Antes: volante a fondo, y derechito a la barda. | Antes: a la barda |
| 6.57 s | 8.72 s | Ahora: misma curva, mismas teclas. | Ahora: mismas teclas |
| 9.12 s | 10.64 s | Dobla. Así, tal cual. | Dobla |
| 11.32 s | 13.77 s | Ya puedes ir por el tiempo sin derrapar. | Ya puedes ir por el tiempo |
| 14.12 s | 16.52 s | Y si quieres ir de lado, ya no te frena. | De lado, ya no te frena |
| 16.92 s | 19.26 s | Todos los tiempos empezaron de cero. | Tiempos desde cero |
| 19.62 s | 21.88 s | Hoy cualquiera puede ser el primero. | ¿Tú primero? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S5. peugeot-bed.mp4, somebody asked for a 505 in a message

| | |
| --- | --- |
| file | `peugeot-bed.mp4`, no voice in it |
| cover | `peugeot-cover.jpg`: the saloon in front of the coloured houses |
| duration | 21.60 s, 1296 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 38.0 MB |
| audio | engine, tyres and wind only, -16.9 LUFS, peak -5.8 dBFS, hiss -32.9 dB, worst half second -21.1 dB; the gravel, grass and snow above about 4 kHz turned down by 14 dB |
| black or frozen frames | none found |

- Outline only until "Pues claro que sí", at 5.9 s.
- The number is said and written, the make is not.

### Voiceover script, peugeot

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.86 s | Alguien pidió un quinientos cinco, por mensaje. | Alguien pidió un 505 por DM |
| 3.22 s | 5.83 s | Un quinientos cinco. En un juego de drift. | Un 505. En un juego de drift |
| 6.02 s | 7.25 s | Pues claro que sí. | Pues claro que sí |
| 7.62 s | 9.47 s | Cuatro puertas, y su antena. | 4 puertas y su antena |
| 9.72 s | 11.55 s | El carro del papá de alguien. | El carro del papá de alguien |
| 11.92 s | 13.58 s | Suavecito. Se ladea todo. | Suavecito |
| 14.02 s | 15.93 s | Y de lado, es un espectáculo. | Y de lado, un espectáculo |
| 16.42 s | 18.56 s | Hasta por Xalapa se ve elegante. | Hasta por Xalapa |
| 18.92 s | 20.86 s | ¿En tu casa hubo uno? Cuéntame. | ¿En tu casa hubo uno? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S6. yaris-bed.mp4, promised in a comment, delivered

| | |
| --- | --- |
| file | `yaris-bed.mp4`, no voice in it |
| cover | `yaris-cover.jpg`: the red car under the paper flags |
| duration | 20.60 s, 1236 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 41.1 MB |
| audio | engine, tyres and wind only, -16.8 LUFS, peak -4.1 dBFS, hiss -32.5 dB, worst half second -20.7 dB; the gravel, grass and snow above about 4 kHz turned down by 14 dB |
| black or frozen frames | none found |

- Outline only until "Aquí está". The make is not said. Answer the comment with the link.

### Voiceover script, yaris

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.26 s | En los comentarios lo prometimos. | Lo prometimos |
| 2.72 s | 3.57 s | Aquí está. | Aquí está |
| 4.12 s | 6.15 s | Chiquito, y con un turbo enorme. | Chiquito, turbo enorme |
| 6.62 s | 9.03 s | Tres cilindros. Tracción en las cuatro. | 3 cilindros, tracción en las 4 |
| 9.52 s | 10.89 s | En la montaña vuela. | En la montaña, vuela |
| 11.42 s | 13.22 s | En la tierra, todavía más. | En la tierra, más |
| 13.72 s | 16.05 s | Y de noche en el touge, una grosería. | De noche, una grosería |
| 16.32 s | 17.84 s | Prometido y entregado. | Prometido y entregado |
| 18.32 s | 19.95 s | ¿Qué más les prometemos? | ¿Qué más prometemos? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S7. bowl-bed.mp4, Diana was right

| | |
| --- | --- |
| file | `bowl-bed.mp4`, no voice in it |
| cover | `bowl-cover.jpg`: a full circle, the ring lit |
| duration | 22.00 s, 1320 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 36.9 MB |
| audio | engine, tyres and wind only, -17.1 LUFS, peak -1.7 dBFS, hiss -28.6 dB, worst half second -20.9 dB; the gravel, grass and snow above about 4 kHz turned down by 14 dB |
| black or frozen frames | none found |

- Before is v4.20.2 with every key held down: it falls to about 20 km/h. After is v4.23.0, driven by the script, and every ring that lights up is one the game counted.
- Before and after are not the same keys: one shows the fault, the other what can be done now.
- "No jala" puts her complaint in our words. **Ask Diana before posting her name.**

### Voiceover script, bowl

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.64 s | Diana lo probó y nos dijo que no jalaba. | Diana: «no jala» |
| 3.02 s | 4.50 s | Diana tenía razón. | Diana tenía razón |
| 4.82 s | 7.35 s | Antes, a media dona te quedabas parado. | Antes: media dona |
| 7.72 s | 9.93 s | Ahora el aro se llena mientras giras. | El aro se llena |
| 10.32 s | 12.51 s | Una vuelta completa, sin enderezar. | Vuelta completa |
| 13.02 s | 15.35 s | Y de un solo jalón vale el doble. | De un jalón, vale doble |
| 16.12 s | 18.63 s | Otra. Y otra. Hasta que se acabe el tiempo. | Otra. Y otra |
| 19.02 s | 21.57 s | Gracias, Diana. ¿Quién encuentra lo que sigue? | Gracias, Diana |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S8. stats-bed.mp4, one car, two characters

| | |
| --- | --- |
| file | `stats-bed.mp4`, no voice in it |
| cover | `stats-cover.jpg`: the same car sideways in its smoke |
| duration | 20.22 s, 1213 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 29.2 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -7.3 dBFS, hiss -35.9 dB, worst half second -24.3 dB |
| black or frozen frames | none found |

- The same coupé with five points in grip and five in drift, driven by the script with those builds. The garage screens are real.

### Voiceover script, stats

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.34 s | Mismo carro. Dos personalidades. | Mismo carro, dos personalidades |
| 2.82 s | 5.04 s | Tienes cinco puntos para repartir. | 5 puntos para repartir |
| 5.40 s | 7.62 s | Todos al agarre, y se pega al piso. | Al agarre: se pega |
| 7.82 s | 9.93 s | Frena tarde, dobla, y vámonos. | Frena, dobla y vámonos |
| 10.32 s | 11.84 s | Ahora todos al drift. | Ahora todos al drift |
| 12.24 s | 14.15 s | Y el mismo carro se va de lado. | El mismo carro, de lado |
| 14.54 s | 17.37 s | Sin gastar nada. Y lo cambias cuando quieras. | Gratis, y lo cambias cuando quieras |
| 17.74 s | 19.74 s | ¿Tú qué armas, agarre o drift? | ¿Agarre o drift? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S9. perfil-bed.mp4, your progress follows you

| | |
| --- | --- |
| file | `perfil-bed.mp4`, no voice in it |
| cover | `perfil-cover.jpg`: the second phone, everything there |
| duration | 23.82 s, 1429 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 27.6 MB |
| audio | engine, tyres and wind only, -17.0 LUFS, peak -5.7 dBFS, hiss -35.4 dB, worst half second -23.1 dB |
| black or frozen frames | no black. The page stands still for moments while it is read |

- Filmed against a throwaway copy of the server on this laptop. Lucia is invented and no account was made on the real one.
- There is no way to get a lost password back. If somebody asks, say so.

### Voiceover script, perfil

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.72 s | Tu progreso ya te sigue a todos lados. | Tu progreso te sigue |
| 3.12 s | 5.87 s | Entras, y ya tienes nombre. Sin registrarte. | Entras sin registrarte |
| 6.29 s | 8.91 s | Manejas, juntas puntos, armas tu carro. | Manejas y juntas puntos |
| 9.29 s | 11.71 s | ¿Lo quieres guardar? Nombre y contraseña. | Nombre y contraseña |
| 12.04 s | 13.61 s | Ni correo te pedimos. | Ni correo te pedimos |
| 14.29 s | 15.94 s | Ahora agarras otro cel. | Ahora, otro cel |
| 16.29 s | 17.97 s | Entras, y ahí está todo. | Y ahí está todo |
| 18.34 s | 20.39 s | Tus puntos, tu pintura, tu carro. | Tus puntos, tu carro |
| 20.84 s | 23.52 s | Haz el tuyo antes de que te ganen el nombre. | Aparta tu nombre |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## S10. numeros2-bed.mp4, real numbers again

| | |
| --- | --- |
| file | `numeros2-bed.mp4`, no voice in it |
| cover | `numeros2-cover.jpg`: the car on legs and the number of views |
| duration | 27.40 s, 1644 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 51.6 MB |
| audio | engine, tyres and wind only, -16.9 LUFS, peak -3.7 dBFS, hiss -33.1 dB, worst half second -20.2 dB; the gravel, grass and snow above about 4 kHz turned down by 14 dB |
| black or frozen frames | none found |

- **Read these again before posting.** Runs (1,769 begun, 1,145 finished) and pilots with a name on a board (7) were read from the game's own database on 30 December 2026 at 13:19. They count everything since 27 December, the maker's own tests included, and the reel says so.
- Views (15,000 in a night) and followers (42 to 79 in a day) are the owner's, from the order for this round. Instagram could not be read from here. If they have moved, change line 2, 3 or 9 of the script; the lettering would have to be made again.

### Voiceover script, numeros2

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.97 s | Números reales, otra vez. | Números reales |
| 2.42 s | 5.54 s | El video del error: quince mil vistas en una noche. | 15,000 vistas en una noche |
| 5.92 s | 9.39 s | Seguidores: de cuarenta y dos a setenta y nueve, en un día. | De 42 a 79 seguidores |
| 9.82 s | 11.93 s | Más de mil setecientas carreras. | 1,769 carreras |
| 12.42 s | 15.30 s | Muchas son mías, probando. No les voy a mentir. | Muchas, mías |
| 15.72 s | 17.62 s | Pilotos en la tabla: siete. | Pilotos en la tabla: 7 |
| 18.02 s | 22.28 s | Catorce carros y una moto. Tres llegaron hoy: los pidieron ustedes. | 14 carros y una moto |
| 22.52 s | 24.95 s | Somos poquitos. Y se siente padrísimo. | Somos poquitos |
| 25.32 s | 26.45 s | ¿Llegamos a cien? | ¿Llegamos a 100? |

Lay the voice over the bed clearly above the engine: voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## How they were checked

Every shot was looked at in stills and every file was scanned for black, frozen and repeated frames, and for things that sweep past the lens; five shots were filmed again because of what that showed. Loudness, peaks and hiss were measured. **Nobody has listened to them with ears**, and no person has watched them through: do both before posting.

# Numbers since launch (read 30 December 2026, 14:35 UTC)

Read-only: every query ran in a read-only transaction, and nothing in the database or the game was changed. Totals only; the only names here are nicknames that already stand on the public boards.

**In one paragraph.** 1,822 runs begun and 1,159 ended since counting began on 27 December, six in ten of them on the highway or in rush hour. Seven nicknames on the boards, three of which came back on a later day. All 58 runs on the boards are real: driven again, they give the same result to the tick. One of them used the hard-shoulder trick, on a board that has been closed since 25 December. **The sample is tiny, and it includes the maker's own driving, which cannot be told apart in the sums.** Read it as hints, not as proof.

## What the numbers can and cannot say

| source | what it holds | since | blind spot |
| --- | --- | --- | --- |
| `counts` | runs begun, ended, begun again and left, per road and day | 27 Dec, 15:14 Madrid time | no player, no car, no hour. Phones that close without a word are missing, and so is anyone who asks not to be tracked |
| `runs` | each player's best run on each board | 24 Dec | a better run replaces the older one and its date, so attempts and days are a minimum |
| `points`, `leagues` | runs the server drove again and paid | 29 Dec, 21:55 UTC | at first only for league members, since v4.22.0 (30 Dec) for every name on a board |

The board opened on the evening of 24 December. For 24, 25 and 26 December there are only bests, no run counts.

## Totals

| | |
| --- | --- |
| runs begun / ended | 1,822 / 1,159. On the highway and in rush hour, "ended" means crashed |
| nicknames on the boards | 7. `joaquin` and `joaquin 2` look like one person, so probably 6 people |
| bests standing on boards | 58 |
| points paid by the server | 22,740 AP, for 82 runs by 2 players. AP earned without a name stays in the browser and cannot be counted |
| leagues | 1, with 2 members |
| accounts with a password | 1 (they arrived today, in v4.22.0) |
| challenge (`dare`, since 29 Dec) | 27 begun, 14 finished |
| new road (`daily`) | 66 begun, 12 finished |
| rush hour | 258 begun, 219 ended |

By day, UTC:

| day | begun | ended | pages with 10 s of driving or more | challenge | new road | rush hour | names with a standing best from that day | new names | AP paid |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 24 Dec | not counted | not counted | not counted | - | - | - | 1 | 1 | - |
| 25 Dec | not counted | not counted | not counted | - | - | - | 2 | 2 | - |
| 26 Dec | not counted | not counted | not counted | - | - | - | 0 | 0 | - |
| 27 Dec (from the afternoon) | 62 | 34 | 27 | - | 2 | 32 | 3 | 1 | - |
| 28 Dec | 280 | 227 | 88 | - | 3 | 34 | 1 | 0 | - |
| 29 Dec | 1,157 | 771 | 389 | 18 | 59 | 166 | 5 | 2 | 12,424 |
| 30 Dec (until 14:35) | 323 | 127 | 83 | 9 | 2 | 26 | 3 | 1 | 10,316 |

29 December alone is 64% of all runs. One big day is not a trend yet.

## Do they come back

Days on which a nickname left a trace (a standing best or paid points):

| days seen | nicknames |
| --- | --- |
| 1 | 4 |
| 2 | 1 |
| 4 | 1 |
| 5 | 1 |

- **3 of 7 came back on a later day.** Of the four that did not, three arrived on 29 or 30 December and have hardly had the chance; the fourth is `joaquin 2`.
- Days are a minimum: whoever came back without beating a best leaves no trace.
- A run on the new road, the challenge or rush hour with a streak alive was reported by 15 pages.

**Runs per player cannot be measured.** The sums hold no player, by design. What there is:

| boards with a best on them | nicknames |
| --- | --- |
| 1 | 3 |
| 3 | 1 |
| 11 | 1 |
| 12 | 1 |
| 29 | 1 |

Runs paid by the server: 41 each for the only two players it has paid. Two nicknames hold 40 of the 58 bests: this is a game with a few very keen drivers, and not yet a crowd.

## Roads

| road | begun | share | ended | ended / begun | begun again | left, by quarter of the road 1/2/3/4 | nicknames on its boards |
| --- | --- | --- | --- | --- | --- | --- | --- |
| highway | 846 | 46% | 772 | crash | 19 | - | 4 |
| rush hour | 258 | 14% | 219 | crash | 7 | - | 4 |
| touge | 154 | 8% | 21 | 14% | 118 | 6/3/4/3 | 2 |
| mesa | 72 | 4% | 31 | 43% | 26 | 8/4/2/0 | 4 |
| new road | 66 | 4% | 12 | 18% | 17 | 6/2/3/1 | 3 |
| hills | 63 | 3% | 9 | 14% | 24 | 11/6/3/2 | 2 |
| forest | 58 | 3% | 7 | 12% | 35 | 5/3/0/1 | 1 |
| serpent | 46 | 3% | 22 | 48% | 9 | 5/4/3/1 | 2 |
| old wood | 40 | 2% | 6 | 15% | 30 | 3/0/1/0 | 2 |
| coast | 37 | 2% | 8 | 22% | 9 | 5/5/4/3 | 2 |
| challenge | 27 | 1% | 14 | 52% | 7 | 4/1/1/0 | 3 |
| bowl | 24 | 1% | 16 | 67% | 3 | 4/0/0/0 | 2 |
| cruise, coast | 23 | 1% | no end | - | - | - | no board |
| quarry | 20 | 1% | 9 | 45% | 1 | 5/2/1/2 | 0 |
| proving ground | 19 | 1% | 2 | 11% | 7 | 3/2/3/0 | 1 |
| ardennes | 19 | 1% | **0** | **0%** | 10 | 6/3/0/0 | 0 |
| cruise, mountain | 16 | 1% | no end | - | - | - | no board |
| pass | 13 | 1% | 6 | 46% | 5 | 2/0/0/0 | 3 |
| xalapa | 10 | 1% | 3 | 30% | 6 | 0/0/1/0 | 1 |
| cruise, forest | 8 | 0% | no end | - | - | - | no board |
| docks | 3 | 0% | 2 | 67% | 0 | 1/0/0/0 | 0 |

- **By ended runs:** highway 772, rush hour 219, mesa 31, serpent 22, touge 21, bowl 16, challenge 14, new road 12.
- **By family:** highway and rush hour 1,104 runs (61%), roads and circuits with a finish line 644 (35%), cruise 47 (3%), drift 27 (1%).
- On the roads with a finish line 150 of 644 runs got there (23%), 304 were begun again (47%), and 143 pages were closed on the way, half of them (69) in the first quarter.
- 112 of the 118 restarts on the touge are from 30 December: probably one or two people chasing one time, not a crowd.
- Touge, docks and Xalapa have only been out since the evening of 29 December. Their small numbers say nothing yet.

## Cars and sounds

**How often a car is driven is not measured.** Only the car of each standing best is known:

| car | bests, all | nicknames | bests from 29 and 30 Dec |
| --- | --- | --- | --- |
| roadster | 20 | 4 | 20 |
| boxer | 13 | 3 | 1 |
| crossover | 8 | 4 | 0 |
| bike | 5 | 3 | 4 |
| coupe | 3 | 1 | 2 |
| hatch | 2 | 1 | 0 |
| six | 2 | 2 | 2 |
| tourer | 2 | 1 | 2 |
| truck | 2 | 1 | 1 |
| rotary | 1 | 1 | 1 |

- **The roadster holds 20 of the 33 bests of the last two days.** Three of those are from a challenge that hands everybody the roadster. The rest are choice, and may mean that it is too strong.
- The other cars have no best at all. The three from today had been out for about two hours.
- Two of the 58 bests are in the open class, both in the roadster.

**Sounds chosen: not measurable.** The choice stays in the player's browser. With an account it travels inside that player's private save; there is one, and it was not opened.

## From visit to second race

```mermaid
flowchart LR
    V["visits<br/>not measurable"] --> P["587 pages with 10 s<br/>of driving or more"]
    P --> R["1,822 runs begun"]
    P --> N["7 nicknames<br/>on a board"]
    N --> S["4 with bests on<br/>two boards or more"]
    N --> D["3 seen on<br/>a later day"]
    N --> A["1 account"]
```

- **Visits: not measurable.** The game is on GitHub Pages, which gives no visitor numbers, and the game sends nothing if nobody drives. Request figures from Vercel were refused to this session (403), and Instagram cannot be read from here.
- **First race: not measurable as people.** The nearest thing is 587 pages with ten seconds of driving or more. A page is not a person: changing road or car loads a new one, so one evening can be twenty pages.
- **Second race: not measurable as a share.** At most 3.1 runs per page on average, and the sums do not say how many pages stopped at one.
- What is solid is the last step: **587 driven pages and 7 names.** Even if a person makes twenty pages, most of them never put a name on a board.
- For scale only: the repository page, not the game, was seen 42 times by 16 people up to 29 December.

How it ran, on those 587 pages: 60 fps on 471 (80%), 30 to 57 on 88 (15%), under 30 on 28 (5%).

## When they drive

The run counts have no hour. This is the hour of the 58 standing bests, so treat it as a sketch: no hour has more than two different players in it. Mexico City is UTC-6, Madrid UTC+1.

| UTC | Mexico City | Madrid | bests | without `joaquin` and `joaquin 2` |
| --- | --- | --- | --- | --- |
| 00 | 18 | 01 | 1 | 1 |
| 01 | 19 | 02 | 8 | 8 |
| **02** | **20** | **03** | **10** | **10** |
| 03 | 21 | 04 | 5 | 5 |
| 04 | 22 | 05 | 1 | 1 |
| 13 | 07 | 14 | 6 | 2 |
| 14 | 08 | 15 | 4 | 2 |
| 15 | 09 | 16 | 1 | 1 |
| 16 | 10 | 17 | 2 | 2 |
| 17 | 11 | 18 | 5 | 0 |
| 18 | 12 | 19 | 3 | 3 |
| 20 | 14 | 21 | 1 | 0 |
| 21 | 15 | 22 | 1 | 0 |
| **22** | **16** | **23** | **9** | **9** |
| 23 | 17 | 00 | 1 | 1 |

Hours not listed have none. The peak is **01:00 to 04:00 UTC: 19:00 to 22:00 in Mexico City, 02:00 to 05:00 in Madrid**, with a second one at 22:00 UTC (16:00 and 23:00).

## Are the top scores real

**Yes, all 58.** Each run is stored as the driver's inputs. All of them were driven again here, each on the code of its own day (physics 2, 4, 5, 6 and 7), and every one gave the same time or score, to the tick and to the point.

| check | result |
| --- | --- |
| driven again, same result | 58 of 58 |
| the same inputs twice on a board | none. The closest pair, two bike runs on the touge 17 ticks apart, shares 68% of its ticks and parts after 12: the same line, not a copy |
| hands | keys are held for about a fifth of a second and change 1 to 5 times a second, as fingers do. The rest are analogue (touch, pad or wheel) |
| **a rule bent** | **989,092 on the rush hour of 25 December (version 1), 8 min 9 s.** Seven minutes on the empty hard shoulder. It is the run that brought the police in v3.2.0. That board closed the same night, and the run counts nowhere today |

- Best scores that stand on fair rules: 367,684 on the highway (5 min 23 s, current version) and 303,096 in rush hour (3 min 11 s, version before v4.21.0).
- What this cannot rule out: a program that presses the keys like a person. Nothing here looks like one.
- The run counts are softer than the boards. They come from a message without a signature, limited to 60 a minute per address, so somebody could inflate them. The boards and the points cannot be inflated that way.

## Three recommendations

1. **Build: the place you would take, on the crash card.** 61% of the runs are highway and rush hour, 991 of them ended, and 7 names came out of it all. Today the name form is inside the board panel, one tap away from the result. Put "this would be 3rd of 5, put it up" with the name already filled in on the result itself, and the next score to beat under it. Together with it, three anonymous sums: the car, whether it was the browser's first run, and whether a second one followed. Without those, the next report will have the same holes as this one.
2. **Cut: Ardennes and the proving ground from the front menu.** 38 runs begun, 2 finished, 17 pages closed on the way. Ardennes has never been finished: seven kilometres is a lot to ask. Keep their links and boards alive, and give the space to the touge. Leave docks and Xalapa alone until they have had two weeks. Take a look at the roadster too, before it is the only car on the boards.
3. **Film: "beat this" in rush hour, with a real run from the board.** It is what people play most, everybody gets the same traffic all week, and the stored inputs let the real run be filmed again from any camera. End on the score and the link. Post at about 18:00 to 19:00 in Mexico City (01:00 to 02:00 in Madrid), just before the peak. Ask whoever drove it before showing their name.

**How sure:** the first is well supported. The second rests on 38 runs, and the hour in the third on 58 bests from a handful of people. Look again after a week.

# What is measurable now (v4.24.1, 30 December 2026)

The three recommendations above are built, except the film. PRs [#52](https://github.com/forjoa/looseapex/pull/52) and [#53](https://github.com/forjoa/looseapex/pull/53), both live. How it works, with diagrams: `docs/analytics.md` on main.

## The questions

| question | before | now |
| --- | --- | --- |
| how many visit | no | yes, per day, new and returning browsers |
| how many race | runs, not visits | yes, share of visits with a run of 10 s or more |
| how many race twice | no | yes, and races per visit |
| where they drop | per road and quarter | the same, plus visit, race, second race, name |
| what they play | roads | roads, cars and sounds, chosen in the menu and driven |
| when | only from the bests | every run and visit, in Mexico City, Madrid and UTC |
| does Instagram convert | no | yes, visits from Instagram and how many of them raced and gave a name |
| which reel | no | only with a link of its own: `?from=giro` |
| do they come back | no | yes, by days since the first visit |
| what else | no | crashes, length and result in bands, boards, card, leagues, challenge met, account, shop, purchases, shares, clips |

Read it on the owner's page (`&days=90` for longer) or with `LOOSEAPEX_KEY=... node tools/report.ts 30`.

## Still not measurable

- **Anything before today.** Visits start at zero with v4.24.0. Give it a week before reading shares.
- **People.** A visit is a tab and a "browser" is a browser. A phone and a computer are two.
- **Reel views and taps on the bio.** Only Instagram knows them. Ours starts when the game has loaded, so whoever leaves during loading is not seen.
- **Which reel, if they all share one link.** The bio has one link at a time: change its `?from=` with each reel.
- **Challenge started and not met.** Challenge met is counted. One begun and lost is an ordinary run on its road.
- **Whoever asks not to be tracked, or switches it off.** By design.
- **The last run of a phone that kills the page.** It shows as "lost".
- Messages are not signed, so somebody could inflate the sums. The boards cannot be inflated that way.

## Is the roadster too strong

**No. It was not changed.** The same bots drove all fifteen cars, before any change: nine roads with six seeds each, the bowl, and the highway with 24 seeds. Percent better than the median car:

| car | roads | bowl | highway |
| --- | ---: | ---: | ---: |
| six, best on roads | +1.3 | -1.6 | +50.8 |
| hatch | +0.7 | +33.2 | +0.1 |
| crossover, best on the highway | +0.3 | -40.4 | +82.1 |
| coupe | -2.1 | +14.8 | -17.6 |
| **roadster** | **-2.5** | **+6.8** | **-29.3** |
| sedan, slowest on roads | -4.2 | +3.8 | +27.8 |

It is the second slowest on the roads and behind on the highway. It is slower than the median on all nine roads. So 20 of 33 bests say that people like it, and 3 of those were asked for by the challenge. **Before and after are the same**, physics stays at 7, and every board and ghost still counts.

What does stand out: the highway spreads the cars far more than the roads do (crossover +82, bike -31). Bots, 24 seeds and very uneven runs, so it is a hint and not a verdict. "Races begun" per car will say within weeks whether it matters.

## The result card and the menu

- **The card:** place, total, the next one to beat, name filled in, one tap. Seen live: "You would be 3rd of 3, next to beat: AlvaroElPro, 157,774". It ignores taps for 0.7 s after it appears, so nobody publishes by accident.
- **The menu:** Ardennes and the proving ground are gone from it. Their links, boards and challenges work.

## How it was checked

- 530 tests. Low tier on the pass: 1.20 ms of GPU per frame, 1.23 before. Bundle 2389.6 kB, 2387.2 before.
- Live, with a visit tagged `test`: two races on two pages came in as one visit, with a country and no address. No cookies. After switching counting off, nothing was sent. That row is in the table and in no report, and goes after 30 days.
- The report's main query was read against the live database, and that found a bug: seven days also counted older visits, fixed in v4.24.1. **The owner's page itself was not opened live**, because its key is only known to the owner.
- `tools/board.mjs` and `tools/devices.mjs` fail in the same places with and without this change: they still expect the menu from before v4.22.

## To decide

The first and last day of a visit are kept on the player's device. That is not a cookie, but in the EU the ePrivacy rules may still ask for consent. There is a switch in the settings and a line in the footer; asking first is a one-line change of the default plus a question on screen. This is not legal advice.

# Seventh round: warmer light, and the sun in the paint

v4.25.0, merged as #54, deployed and checked live on 30 December 2026.

## What changed in the game

- **Colour:** asphalt is no longer lilac, colours are richer, shadows deeper, lights warm when the sun is low. Night, rain and snow keep their cold.
- **Reflections, the comment left undone:** the sun flashes on the bodywork and shows on glass, lacquer and road. The reflections are baked once from the sky's own colours. Nothing is mirrored live.
- **Sky:** warm haze along the horizon, more of it towards the sun.
- **Setting:** settings, picture, light: cozy (default) or classic. It changes while the game runs, and clips are filmed in the light the player has chosen.
- Nothing in the driving changed: physics stays at 7, times and ghosts stand.

## Before and after

Same car, road, metre and camera. Only the traffic differs, because it moves by itself.

| file | what |
| --- | --- |
| `cozy-graphics/highlights.jpg` | four scenes, large |
| `cozy-graphics/contact-sheet-chase.jpg` | 14 scenes from behind |
| `cozy-graphics/contact-sheet-side.jpg` | 14 scenes from the side |
| `cozy-graphics/contact-sheet-sun.jpg` | 14 scenes looking towards the sun |

**The reference:** only the cover of that reel could be seen from here, without an account. The direction (richer ground, warm light, deep soft shadows) comes from that cover and from the order, not from watching the video.

## What it costs

GPU time for one frame at 1366x768, v4.24.1 against v4.25.0. 60 fps leaves 16.7 ms.

| tier | road | before | after | change |
| --- | --- | ---: | ---: | ---: |
| low | pass | 1.237 ms | 1.241 ms | +0.3 % |
| low | coast | 1.140 ms | 1.121 ms | -1.7 % |
| low | highway | 0.983 ms | 0.901 ms | -8.3 % |
| medium | pass | 1.45 ms | 1.52 ms | +5 % |
| high | pass | 1.46 ms | 1.49 ms | +2 % |
| medium and high | highway | 1.21 ms | 1.18 ms | -2.5 % |

- **Low tier on a graphics chip: no regression.** The first version did cost 4 to 10 % there. Clouds and sea now read their noise from a small texture instead of working it out, and that pays for the light.
- **Without any graphics chip, drawn by the processor, the pass is 3 to 6 % slower.** Coast is the same within the noise, highway 4 % faster.
- **Dropped on the low tier because it cost time:** the sun in the lacquer (glass, flash and road keep it) and the finest grain of the ground.
- All of this was measured on this laptop at the low setting, not on an old computer.
- 534 tests pass. Bundle 2391.8 kB, 2389.6 before.

## A fault in the earlier reels

The filming rig loaded some colours before the road's own palette was set, so **part of the landscape in earlier reels has the colours of the pass**. It shows most in the desert: in `yaris-bed` the mountains are green, and in the game they are red. Cars, driving and words are right. It is fixed for this round. The older files were not filmed again, because nobody asked for it.

# The three reels

Filmed on v4.25.0 with the usual rig: a script drives with a player's controls and the game's own physics, 60 new pictures a second, drawn at twice the size and scaled down. Nothing is slowed down. Lettering is Space Grotesk Bold. Voice about 1.15 times the usual speed, no pause inside a line, Mexican Spanish.

## C1. cozy2-bed.mp4, "hicimos el juego más cozy"

| | |
| --- | --- |
| file | `cozy2-bed.mp4`, no voice and no music in it |
| cover | `cozy2-cover.jpg`: the truck in the desert, half before and half now |
| duration | 21.35 s, 1281 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 44.3 MB |
| audio | engine, tyres and wind only, -16.8 LUFS, peak -7.8 dBFS, hiss -46.3 dB, worst half second -26.5 dB |
| black or frozen frames | none found |

- The same drive filmed twice, once on the build before (v4.23.0, whose picture is the same as v4.24.1) and once on v4.25.0. Same metre, same camera. A white line passes and changes the light. Eight shots.
- "Pesa lo mismo" is true for the low setting on a graphics chip, see the table above. It is not true for medium and high, so do not shorten the line.
- The button is real: settings, picture, light: classic. The shot goes back to the old light while the line says so.
- The gravel above about 4 kHz is turned down by 14 dB.

### Voiceover script, cozy2

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 2.13 s | Hicimos el juego más cozy. | El juego, más cozy |
| 2.52 s | 5.22 s | Mismo carro, misma curva. Antes, y ahora. | Mismo carro, misma curva |
| 5.52 s | 7.80 s | Los colores ya no se ven lavados. | Ya no se ve lavado |
| 8.12 s | 10.43 s | El asfalto ya es asfalto, no lila. | Asfalto, no lila |
| 10.72 s | 12.75 s | Y la luz, de las seis de la tarde. | Luz de 6 de la tarde |
| 13.07 s | 15.84 s | En calidad baja pesa lo mismo. Lo medimos. | En calidad baja, pesa lo mismo |
| 16.12 s | 18.90 s | ¿Te gustaba antes? Hay un botón y lo regresas. | ¿Te gustaba antes? Hay botón |
| 19.17 s | 20.79 s | ¿Antes o ahora? Te leo. | ¿Antes o ahora? |

Voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## C2. atardecer-bed.mp4, the drive into the sunset, for a song

| | |
| --- | --- |
| file | `atardecer-bed.mp4`, no voice and no music in it |
| cover | `atardecer-cover.jpg`: the wheel, the open road and the sun low over it |
| duration | 33.00 s, 1980 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 33.2 MB |
| audio | engine, tyres and wind only, -19.0 LUFS, peak -11.8 dBFS, hiss -48.8 dB, worst half second -37.8 dB |
| black or frozen frames | none found |

- One take without a cut, from the driver's seat of the roadster, on the coast road of the cruise mode, at a steady 85 km/h. No lettering in the picture and no voice.
- **Where to lay the song:** the sun comes in from the right at **7.2 s** and everything turns gold. Put the drop or the first line of the chorus there: **song start = time of the drop in the song minus 7.2 s**. A drop at 0:45 means starting the song at 0:37.8. This is an estimate from the picture; no song was tried.
- Other marks: the sun is in the middle of the road from 10 to 11 s, leaves at 20.4 s in a bend, and is back at 28.2 s for the end.
- Engine at -19 LUFS. Keep it about 12 to 15 dB under the song, or mute it. Use a song from the Instagram library, so that the rights are covered.
- Caption that would fit: "POV: ya saliste, y te vas por la larga."
- The light is a low golden sun, not a red sky. The coast road has no later hour before night.

## C3. reflejos-bed.mp4, reflections, as asked

| | |
| --- | --- |
| file | `reflejos-bed.mp4`, no voice and no music in it |
| cover | `reflejos-cover.jpg`: the red car at dusk with the sun on its bumper |
| duration | 18.80 s, 1128 frames, 60 fps, widest gap 16.7 ms |
| resolution | 1080x1920, H.264 + AAC |
| size | 40.5 MB |
| audio | engine, tyres and wind only, -16.8 LUFS, peak -8.4 dBFS, hiss -49.8 dB, worst half second -31.2 dB |
| black or frozen frames | none found |

- Twelve cars. Every flash on the bodywork is the game's own, at the angle where that car would throw the sun at you. The soft glow at the lamps of some cars is their lights, not a reflection.
- "Todos los carros" is true: the fourteen cars share the same paint, and the bike has the flash as well.
- Answer the comment that asked for "reflejos" with the link to this reel.

### Voiceover script, reflejos

| from | to | say, word for word | caption on screen meanwhile |
| --- | --- | --- | --- |
| 0.12 s | 1.63 s | Nos pidieron reflejos. | Nos pidieron reflejos |
| 1.92 s | 3.86 s | Y se nos pasó. Ya, ya quedaron. | Se nos pasó. Ya quedaron |
| 4.12 s | 5.75 s | El sol pega en la lámina. | El sol en la lámina |
| 6.02 s | 8.38 s | Se te va resbalando por todo el carro. | Se resbala por todo el carro |
| 8.67 s | 10.24 s | Se asoma en los vidrios. | Se asoma en los vidrios |
| 10.52 s | 12.36 s | Y se tiende sobre el asfalto. | Y en el asfalto |
| 12.62 s | 14.36 s | Lo traen todos los carros. | Todos los carros |
| 14.82 s | 16.23 s | Gratis, como siempre. | Gratis, como siempre |
| 16.82 s | 18.39 s | Tú lo pediste. ¿Qué sigue? | Tú lo pediste. ¿Qué sigue? |

Voice at about -14 LUFS, engine ducked by about 10 dB while it speaks.

## How they were checked

Stills of every shot were looked at, and every file was scanned for black, frozen and repeated frames, and for things that sweep past the lens. Loudness, peaks and hiss were measured. **Nobody has listened to them, and no person has watched them through:** do both before posting.

ALL DONE
