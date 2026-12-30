# modes, boards and what changes when

players said it: too many modes, nobody understands them, five hundred leaderboards. this is what replaced that in v4.22.

```mermaid
flowchart TB
    F["challenge: one road, one car, one mark, three days"] --> P
    subgraph P[four ways to drive]
      A["time attack: you against the clock"]
      D["drift: slide for points"]
      H["highway: weave through traffic"]
      C["cruise: just drive"]
    end
    A --> R[8 roads, one of them new every monday]
    A --> K[5 circuits]
    D --> D2[bowl, docks]
    H --> H2[endless, rush hour: new every monday]
    C --> C2[coast, mountain, forest]
    P -->|every finished run| G[(global leaderboard: points, this week and ever)]
```

- a mode says what it is in one line in the menu (`src/config/modes.ts`), and what to do once more while the lights count down
- **one board for everybody.** every finished run of any mode adds its points. `POST /api/drive` gets the inputs and counts them on the server; `GET /api/world` adds up the days. whoever has put a run on a public board is in it, whoever only plays in a friends league is not
- the board of a road is still there, one tap further, with this week and all time
- **what changes on its own** is in `src/config/periods.ts`: the challenge every three days, the new road and the rush hour every monday, utc. a board of one day was empty most of the day. any day of a period leads to the same road, its first day names it, and the board takes runs for one day more
- a streak is days in a row with a finished run, whatever it was. on the highway a kilometre counts
- music is everywhere: the game makes its own up as it goes, another tune per mode (`src/audio/music.ts`), or a youtube playlist plays. it goes on from road to road, and its picture can be hidden. youtube's terms would like their player to be seen: it starts visible, and hiding it is up to whoever is listening

noted for later, not planned: road events with fights in first person (álvaro's idea).
