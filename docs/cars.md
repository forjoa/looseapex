# cars

## design principle

few cars, each with a personality you feel in the first corner. a garage of thirty near-identical cars is a menu, not a game. every car is the same raycast vehicle core with different parameters and a different low-poly body; adding a car should be a tuning exercise plus a model, never new physics code.

models: original low-poly designs, no licensed brands, no real badges. inspired by archetypes (awd crossover, rally hatch, baja truck), never copies of specific real cars.

## roster (in build order; all in the game, and the boxer: a calm awd crossover with more grip off the road)

1. **the crossover** (v1) — awd, medium suspension, forgiving. the all-rounder that teaches every surface. if only one car ever ships, it is this one, excellent.
2. **the rally hatch** — lighter, sharper steering, more rotation, less forgiving. for players who want the tail alive.
3. **the baja truck** — long-travel soft suspension, high clearance, slower steering, unstoppable offroad, wallowy on asphalt. personality through compromise.
4. **the drift coupe** — rwd. the throttle breaks the tail loose at corner speeds, no handbrake needed. it scores by the same rules as everyone else in the arena; it just holds wider slides.
5. **the motorcycle** (v2.5) — a rally bike with its rider. quick, light, short of front grip under braking. two pairs of rays instead of real lean physics; the lean is drawn.

## what defines a car (parameter set)

```mermaid
flowchart TD
    A[car definition] --> B[mass + centre of mass]
    A --> C[suspension: stiffness, damping,<br/>rest length, travel]
    A --> D[tyres: grip front/rear,<br/>lateral stiffness, per-surface scaling]
    A --> E[drivetrain: awd/rwd split,<br/>engine force curve, top speed]
    A --> F[steering: max lock,<br/>speed-sensitive curve, turn assist]
    A --> G[arcade layer: drift threshold,<br/>brake assist, stability help]
    A --> H[body: low-poly model,<br/>wheel size/position, palette options]
```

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
