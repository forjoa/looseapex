# engine recordings: where the voices come from

every recording is **cc0 1.0** (public domain dedication), checked on its own freesound page on 27 december 2026. no attribution is required; it is given anyway. nothing from youtube, nothing bought.

| car | recording | by | what of it |
| --- | --- | --- | --- |
| boxer | [WRX - Exhaust sounds, 273334](https://freesound.org/people/ulose2piranha/sounds/273334/) | ulose2piranha | the voice under load and at idle |
| boxer | [subaru impreza start up-idle-launch limiter, 369797](https://freesound.org/people/t33kno/sounds/369797/) | t33kno | off the gas |
| coupe, crossover | [DynoJet Scion FR-S, 183654](https://freesound.org/people/dezoris/sounds/183654/) | dezoris | a full pull from 2,300 to 7,400 rpm, and the way down |
| crossover | [Forester idle, 397351](https://freesound.org/s/397351/) | Ykropiw | idle |
| hatch | [Mini Cooper S 2019, gear shift, 669623](https://freesound.org/people/TheLittleCrow/sounds/669623/) | TheLittleCrow | pulls to 6,400 rpm, a long run in gear off the gas |
| truck | [3008gtrevving, 865222](https://freesound.org/s/865222/) | Mihacappy | idle, a pull to 3,900 rpm, the way down |
| six | [skyline int drive skids, 194701](https://freesound.org/s/194701/) | martian | a straight six of that family from the inside: two pulls to 5,000 rpm |
| six, fastback, rotary | [6-cylinder vintage race car, 185151](https://freesound.org/s/185151/) | Ears68 | idle, a pull to 6,500 rpm, the way down |
| tourer | [Import car revs on Chassis Dyno with Turbo, 496171](https://freesound.org/s/496171/) | editboy23 | a turbo six on a dyno, 3,200 to 8,400 rpm and back |
| saloon, hyper, and the V8 in the garage | [Corvette C5, 360451](https://freesound.org/s/360451/) | Galarne | idle, a pull to 5,500 rpm, two ways down |
| the electric motor in the garage | [Acceleration of an electric car, 761685](https://freesound.org/s/761685/) | justVova | the whine from standstill, 0.4 to 2.7 khz |
| bike | [Single Cylinder Motorcycle, 361407](https://freesound.org/people/richwise/sounds/361407/) | richwise | idle, pulls to 6,000 rpm, the way down |

**the rotary is not a rotary.** no cc0 recording of one was found that has a clean pull in it. two rotors fire twice per turn, like a four, so its voice is the racing six counted as a four: the same note stands for half as many turns again, brighter and thinner. it will be replaced when somebody records the real thing.

**the electric motor** has nothing to idle and nothing to change. its loops follow the speed of the road and not the revs. the road noise under the recording was filtered out below 330 hz, and the whine is played at half its pitch: nothing of it lies above 2.8 khz. wind and tyres do the rest.

the crossover has no recording of its own under load that is clean enough. it uses the flat four of the fr-s, the closest relative of its engine: taken from higher revs and slowed down, which makes it deeper and lazier, with the top cut and at half the loudness.

## from a recording to a voice

1. `tools/voices/trace.py` finds the revs at every moment from the harmonics
2. `tools/voices/loops.py` cuts pieces of a few engine cycles near the revs wanted, straightens them to steady revs, and lays them over each other in step. what belongs to the engine adds up, the room does not. each loop is a whole number of cycles, about 1.2 s, every 300 to 700 rpm
3. `tools/voices/publish.py DIR six,v8` puts those in the game

in the game (`src/audio/engine.ts`) all loops of a car run at once and in step, and the two nearest to the revs are heard. one set under load, one off the gas. synthesised around them: turbo, pops, gearbox, tyres, wind.

mp3 and not ogg, as the spec had it: safari only plays opus in ogg since 2025. a click at the start of the file says how much silence a decoder adds, so loops start on the right sample everywhere.

## any engine in any car

the garage has a sound tab: a car's own engine, the V8 or the electric motor. free, kept per car on the device, and only heard: neither the simulation nor the server knows about it. the borrowed engine runs its own range over the car's.

```mermaid
flowchart LR
  C[car: revs, load, speed] --> M{garage: sound}
  M -->|its own| O[its loops, its revs]
  M -->|V8| V[V8 loops,<br/>the car's range laid over 700 to 6,800]
  M -->|electric| E[motor loops,<br/>driven by road speed]
  O & V & E --> B[engine bus] --> S[speakers]
  C --> T[tyres and wind] --> S
```

`node tools/listen.mjs` records eleven seconds of each car without a picture: the blind test.

## the whistle

the sound of a vacuum cleaner is what is left between 3.5 and 9 khz, and any lone tone above 1.5 khz. measured on the engine alone over those eleven seconds:

| | share of the energy between 3.5 and 9 khz |
| --- | --- |
| crossover | -55 dB |
| coupe | -40 dB |
| boxer | -39 dB |
| hatch | -39 dB |
| truck | -35 dB |
| bike | -33 dB |
| tourer | -35 dB |
| six | -38 dB |
| rotary | -38 dB |
| fastback | -46 dB |
| saloon, V8 | -46 dB |
| electric | -50 dB |
