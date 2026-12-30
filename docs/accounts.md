# names, guests and accounts

everybody plays at once, as a guest with a name of their own (`Driver 4821`, or whatever they call themselves). an account is for whoever wants the same progress on another browser. it is a name and a password, nothing else: no e-mail, no other company's login.

```mermaid
stateDiagram-v2
    [*] --> Guest: first visit, a name is made up
    Guest --> Named: puts a run on a board or joins a league
    Guest --> Account: name + password
    Named --> Account: password, same name and runs
    Account --> Guest: signs out, once all is safe on the server
    Guest --> Account: signs in, what the guest earned is added
```

## who owns what

a player is a random key made in the browser. it signs runs, and the server has only ever kept its hash. an account does not replace that, it carries the key to other devices.

```mermaid
sequenceDiagram
    participant A as first browser
    participant S as server
    participant B as second browser
    A->>S: name, password, key
    S->>S: scrypt(password) gives 64 bytes: 32 to check, 32 to lock the key with (aes-256-gcm)
    Note over S: kept: salt, the check, the locked key.<br/>thrown away: password and key
    B->>S: name, password
    S->>S: scrypt again, compare, unlock
    S-->>B: key, name, saved progress
    B->>B: puts what the guest had earned on top
```

## names

one owner each, however it is written: `José Luis`, `jose-luis` and `JOSELUIS` are the same name (`handleOf`). whoever is there first keeps it. two players had the same name before this rule; the newer one got a number. a name that is given up is free at once.

## progress

wallet, builds, engines, paints, sounds, goals, days and the chosen car travel. settings, controls and ghosts stay on the device: what suits a phone does not suit a desk, and ghosts are large.

every save says which one it was built on. if another device saved meanwhile, the server refuses and sends that one, and the browser puts both together:

```mermaid
flowchart LR
    O[what both last agreed on] --> D
    M[here now] --> D[earned and spent here since then]
    T[on the server now] --> R
    D --> R[result: theirs + what is new here]
    R -->|built on their number| S[(server)]
```

points are added, never taken from one side. the same thing bought on two devices is paid once. goals and days are the sum of both. for a choice (paint, build, car) the last change wins. every save carries a mark, so one whose answer got lost on the way is recognised and not counted twice. `tests/account.test.ts` does all of this with two browsers and a bad connection.

## limits, honestly

| | |
| --- | --- |
| a forgotten password | nobody can send a new one, there is no address to send it to. a device that is still signed in can set another. without one the account is lost |
| the wallet can be edited | it is counted in the browser, so somebody can write points into their own. it buys paint, cars and points in the open class. the global leaderboard does not read it: that one is counted by the server from the runs themselves |
| a stolen browser | whoever has the browser has the key, as with any game that stays signed in. a new password does not throw them out: the key stays the same |
| guessing | ten wrong passwords in a quarter of an hour and the name rests, on every server. ten tries per address in ten minutes, counted in memory. somebody could keep a name resting on purpose; whoever is signed in does not notice |
| look-alike letters | a cyrillic `а` is not a latin `a` here |
| signing out | personal best ghosts stay in that browser. their runs cannot be posted again by somebody else: the server knows copies |
| removing everything | settings, profile, danger zone: runs, points, leagues, name, password and saved progress go at once. the wallet stays on the device |

code: `server/accounts.ts`, `src/account.ts`, `src/ui/profile.ts`. tables `handles`, `accounts`, `saves`, `tries` make themselves.
