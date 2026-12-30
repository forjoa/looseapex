# cars

## design principle

few cars, each with a personality you feel in the first corner. a garage of thirty near-identical cars is a menu, not a game. every car is the same raycast vehicle core with different parameters and a different low-poly body; adding a car should be a tuning exercise plus a model, never new physics code.

models: low-poly designs built in code, recognisable by silhouette and details, with no badges, brand names or copied liveries. which archetype each one follows: [car-models.md](car-models.md).

## roster (in build order; all in the game, and the boxer: a calm awd crossover with more grip off the road)

1. **the crossover** (v1) — awd, soft and level, forgiving. the all-rounder that teaches every surface. if only one car ever ships, it is this one, excellent.
2. **the rally hatch** — lighter, sharper steering, more rotation, less forgiving. for players who want the tail alive.
3. **the baja truck** — long-travel soft suspension, high clearance, slower steering, unstoppable offroad, wallowy on asphalt. personality through compromise.
4. **the drift coupe** — rwd. the throttle breaks the tail loose at corner speeds, no handbrake needed. it scores by the same rules as everyone else in the arena; it just holds wider slides.
5. **the five from the comments** (v4.19), all on the same core, all with the shape of a car people asked for:
   - **the six** — two turbos, all four wheels driven, most of it to the rear. little below half revs, then a punch; hard to upset
   - **the rotary** — the lightest of the five. thin at the bottom, still climbing at 8,800 rpm
   - **the fastback** — short and wide, no turbo: the same push at any revs
   - **the tourer** — two turbos that arrive together, rear wheels that have to deal with it. the drifter of the five
   - **the saloon** — eight cylinders, four doors, the heaviest and the strongest
6. **the three that were asked for by name** (v4.23):
   - **the pocket rocket** — three cylinders, a big turbo and four driven wheels in a small body. nothing below 3,000 rpm, then everything
   - **the family saloon** — the car somebody's father had. soft, narrow tyres, rear wheel drive: it leans, it slides, it forgives. the slowest of all and the easiest to hold sideways
   - **the hypercar** — nearly two tonnes and the most power in the garage, on four driven wheels. brake early, turn once
7. **the motorcycle** (v2.5) — a supermoto with its rider. quick, light, short of front grip under braking. it stands on two pairs of rays, and since v3.3 a rider leans it, lifts its wheels and throws it about in the air.

## bug legs (v4.23)

a prize for whoever cannot stay on the road, after a bug that once made cars look like insects. twelve seconds on the grass in one run (`GRAZE` in `src/legs.ts`) and the wheels turn into legs for the rest of it; from then on they can be worn on any car, from the garage. four wheels still roll underneath as far as the physics knows: `src/render/legs-view.ts` draws the legs and hides the wheels, no run or board can tell the difference. they travel with the profile.

```mermaid
flowchart LR
  G[three wheels on grass,<br/>moving, 12 s in one run] --> B[legs for this run]
  B --> K[(looseapex:legs<br/>got: true)]
  K --> W{garage: wheels or legs} -->|legs| A[every car, every road]
  K -.-> P[(profile on the server)]
```

## what defines a car (parameter set)

```mermaid
flowchart TD
    A[car definition] --> B[mass + centre of mass]
    A --> C[suspension: stiffness, damping,<br/>rest length, travel]
    A --> D[tyres: grip front/rear,<br/>how it lets go and slides]
    A --> E[drivetrain: awd/rwd split,<br/>engine force curve, breath over the revs, top speed]
    A --> F[steering: max lock,<br/>speed-sensitive curve]
    A --> G[help: braking, traction,<br/>yaw damping, never steering]
    A --> H[body: low-poly model,<br/>wheel size/position, palette options]
```

`drivetrain.breath` is a short table of how much of its force an engine gives over its revs. it is what separates a turbo from a big engine without one. a car that has no table drives as it always has, to the last digit: old runs and boards stay good.

every parameter lives in one readable config per car, so tuning is editing numbers, not code. surface scaling multiplies tyre parameters; it never replaces the car's character — a baja truck on snow should still feel like a baja truck on snow.

## model guidelines

- low poly, flat colours, strong silhouette readable at speed and at small size on a phone
- wheels are separate meshes positioned by the physics raycasts; suspension movement must be visible
- body roll and pitch come from physics, never keyframed
- a few palette/paint options per car; no cosmetic economy in v1
- damage: cosmetic only if ever (dust, snow build-up on bodywork is cheaper and prettier than dents); no deformation physics

## tuning process

- keyboard first, then gamepad, then touch; a car that only feels right on a gamepad is not finished
- test matrix per car: hairpin braking, full-lock drift, dirt climb, snow descent, jump landing, one-wheel-off-road pull
- record lap times and subjective notes per change; revert freely, the config table is the memory
