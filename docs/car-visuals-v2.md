# Car visuals v2 — hybrid route

## Why

A community comment on Instagram (28 Dec 2026) said the cars need to
improve. The owner agrees; this is a debate already had. Three rounds of
procedural geometry tweaks (PR #15 spec, PR #16 implementation) were judged
boxy and fake next to the competitor's cars, and a from-scratch lofted
prototype still did not read as realistic. The owner closed that chase.

**Do not repeat blind procedural tweaks.** More stations, more bevels and
more parameter nudges on code-built boxes have a proven ceiling. This spec
changes the route, not the parameters.

## Route: hybrid

1. **GLB loader pipeline.** Cars load as glTF/GLB models through a lazy
   loader (three.js GLTFLoader), compressed with Draco or meshopt,
   decoded off the critical path. The current procedural car remains as
   the instant placeholder and the fallback if a model fails to load —
   the game never waits on a car model and never breaks without one.
2. **Models: curated CC0 or modelled hero cars.**
   - Curated sources first: Kenney, Quaternius, Poly Pizza. Verify the
     licence **per model on its own page** (CC0 only; Poly Pizza mixes
     CC0 and CC-BY — CC-BY models are out unless the owner approves the
     attribution). Record source, author, licence and URL for every
     shipped model in `docs/asset-licences.md`.
   - Where no CC0 model fits the roster identity (see below), model the
     hero car properly in Blender (or equivalent) and export GLB.
     Modelling one car well beats tweaking six boxes.
   - No ripped models, no branded models, no logos or badges anywhere.
3. **Materials do the heavy lifting.** The big visual jump is material
   and reflection, not only silhouette:
   - Paint: `MeshPhysicalMaterial` clearcoat (clearcoat 1,
     clearcoatRoughness ~0.03–0.1) over a metallic-flake base.
   - Scene environment reflections (PMREM from a small generated
     environment, per-mood tint) so paint and glass have something to
     reflect at sunset, night and snow.
   - Glass: tinted, reflective, readable from outside; from the cockpit
     the windshield stays clear (the black-windshield bug must not return
     in any camera).
   - Wheels/tyres: real rim geometry or convincing texture, sidewall and
     tread detail, brake disc and caliper visible, correct arch gap.
   - Lights: emissive lamps with halos, brake flare, indicators where
     they already exist. Keep the existing suspension body motion
     (roll/pitch/squat/dive) driving the model root.

## Approved simple roster (owner, 28 Dec 2026)

The owner approved a simplified six-car roster built from shapes that are
easy to recognise at a glance, after judging visual mockups of the target
look (a six-car contact sheet plus the boxer on a forest stage at sunset).
The mockups are a silhouette/colour reference only, not game assets and
not a promise of photoreal detail: in game these are simplified models
with the same readable silhouettes, less environment/interior detail.
A generic toy pack that loses this identity is a regression, not an
upgrade. No logos or badges on any car.

1. **coupe** = white-and-black panda AE86-style drift coupe: pop-up
   headlights, black bumpers, black side stripe. Boxy is correct here.
2. **boxer** = blue Impreza WRX STI GC8-style rally sedan: gold wheels,
   big rear wing, hood scoop, plate-sized fogs, rally mudflaps.
3. **crossover** = the owner's white Subaru XV ("forko"): gloss black
   trim and wheel-arch cladding, roof rails, tinted windows, gloss black
   17" wheels.
4. **hatch** = humble light-grey Dacia Sandero-style hatchback: plain,
   unadorned, simple wheels, no sporty parts. The joke is that it is
   humble among legends; keep it humble.
5. **truck** = Dakar rally pickup (Hilux-style trophy truck): lifted,
   huge off-road tyres, long-travel suspension, wide fenders, spare
   wheels in the bed, roof light bar.
6. **roadster** = red MX-5 NA-style roadster: simple rounded shape,
   pop-up headlights, black soft top. This is the sixth car.

The rally motorbike is unchanged by this spec and is not part of the
six-car roster above; do not remove it or its lean animation.

Paint colours, paint shop and streak unlocks keep working on the new
models (paint material is tintable per instance).

## Prototype first — owner judges

1. Build the pipeline and **one** prototype car end to end (boxer
   recommended: it is the one judged "does not look like a WRX").
2. Deliver before/after screenshots: front 3/4, rear 3/4, side, cockpit,
   on track at sunset and at night, same framing both sides.
3. **Blind recognisability test (hard gate).** Show the prototype
   screenshots without naming the car. The owner must recognise which
   roster car it is unprompted, at a glance, from silhouette and colour
   alone. A merely pretty generic car fails this gate even if the
   before/after looks better.
4. **Stop and wait for the owner's verdict** before rolling the route to
   the other five cars. If the prototype does not clearly beat the
   current car and pass the blind test, say so honestly and do not spend
   the effort six times.

This is the one place where "ask about nothing" does not apply: the
prototype gate is the owner's eye, like engine sound.

## Performance budgets (non-negotiable)

- Low-end FPS without regression: same scenes, same device class, frame
  time within noise of current build. Measure, report numbers.
- Bundle: loader + decoder lazy-loaded, zero cost until a model is
  needed; each car model ≤ 400 KB compressed, total roster ≤ 2 MB,
  lazy per car (only the driven car + traffic set loads).
- Triangle budget per car ≤ 30k, traffic/LOD versions cheaper; shadows
  and quality tiers keep working, minimal tier may fall back to
  procedural cars.
- Determinism untouched: models are visual only. Physics, ghosts,
  leaderboards, replay and clip export read the simulation, never the
  mesh. Export clip renders the new models identically.
- No new engines. three.js stays; GLTFLoader/Draco/meshopt are loaders,
  not engines.

## Acceptance criteria (measurable)

- [ ] Prototype car delivered with before/after set; owner verdict
      recorded before fleet rollout.
- [ ] Every shipped model has a licence line in `docs/asset-licences.md`
      (source, author, licence, URL); zero CC-BY or unclear licences.
- [ ] No logos/badges/branded signage on any car.
- [ ] Blind recognisability test passed for the prototype, then for
      every shipped car: owner names each roster car unprompted from
      unlabelled screenshots (panda coupe, blue/gold boxer, white XV,
      humble hatch, Dakar truck, red roadster).
- [ ] Cockpit windshield clear in day, sunset and night screenshots.
- [ ] Model load failure falls back to procedural car, game playable,
      no console errors blocking play.
- [ ] Per-car compressed size and triangle count reported; budgets above
      hold or the model is simplified until they do.
- [ ] FPS measured before/after on the same scene; no regression beyond
      noise on the low tier.
- [ ] Paint shop colours, brake flare, suspension motion and clip export
      verified on the new models.
- [ ] Build, typecheck and full test suite pass; deploy green.

## Out of scope

- Interior modelling beyond what the cockpit camera already shows.
- Damage deformation, opening doors, driver animation changes.
- Replacing environment visuals (PR #17) — cars only.

## What shipped (v4.12.0, owner override 28 Dec 2026)

The owner could not use his laptop and asked for the full roster now,
judging the real renders after, so the prototype stop was overridden for
this run. Route deviation, honestly: no CC0 GLB model fitted the roster
identity, so the cars are modelled procedural hero shapes (the existing
per-car lofts, corrected and recoloured) with `MeshPhysicalMaterial`
clearcoat and a generated PMREM environment for reflections. No external
models, no licences to record, nothing extra to download; the GLB loader
pipeline was not built. The blind recognisability check was run on
unlabelled real renders before merging.

Shipped: panda coupe, blue/gold boxer (its hull loft winding was reversed,
so the flanks were culled and read black — fixed), white XV on gloss-black
wheels, light-grey humble hatch, white Dakar truck with two spares and
four round roof lamps, and a new red roadster as the sixth car (own
config, cockpit seat and menu entry; engine voice reuses the coupe
recording for now). The motorbike is unchanged.
