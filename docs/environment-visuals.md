# environment visuals — twelve words, performance-safe

Owner, 27 dec 2026, after a snow-rally reel showing twelve
rendering upgrades turning low-poly into film: apply this to the
environment only, not the car (car realism closed), improving
everything else up to the point where performance is not risked.
Optimisation budgets are acceptance criteria, as always: weak
laptop smooth, bundle holds, determinism untouched, visuals read
physics never write it. Simplify each effect before raising
requirements; every effect needs a cheap tier fallback.

## the twelve, translated to looseapex

1. procedural noise: ground/road/snow/dirt texture variation from
   shader noise, no texture downloads. white paper becomes snow.
2. normal detail: tyre tracks pressed into snow/dirt, road grain,
   via normal perturbation or decals, cheap.
3. roughness variation: ice shines, rubber and dirt do not;
   wet asphalt specular streaks under lamps.
4. ambient occlusion: fake AO under trees, bridges, barriers and
   car contact shadow; baked into vertex colour where possible.
5. sky: gradient + sun glow + cloud bands per mood (sunset cozy
   is our signature), fog matched to sky horizon.
6. soft shadows: existing shadow map tuned (radius, bias) so
   forest shadows fall on the road without acne or cost growth.
7. reflections: planar only where a lake/wet surface already
   exists and only on high tier; elsewhere envmap-style specular.
8. subsurface feel: snow and dust glow when backlit, cheap
   wrap-lighting term, no real SSS.
9. particles: snow/dirt spray off wheels, dust in drift bowl,
   rain streaks; density by quality tier, pooled, no allocation.
10. volumetric light: headlight cones at dusk/night/snow, light
    shafts through trees where cheap, additive cones only.
11. motion feel: speed lines / radial blur vignette at high
    speed, fov kick; no full-screen motion blur pass on low tier.
12. colour grade: one cinematic grade per mood (aces already in),
    warm sunset, cold snow, night teal; consistent across modes
    and export clips.

## acceptance criteria

- before/after screenshots: snow stage, forest, highway sunset,
  coast; owner calls it film-like, cozy identity intact.
- fps on weak laptop and bundle within existing budgets; each
  effect degrades by quality tier, minimal tier unchanged.
- export clip inherits the grade; reels are the proof.

## as built (v4.11.0)

- ground shader: three noise octaves, micro grain, grazing sheen on
  dark wet ground, snow sparkle glints; strength by quality tier
  (minimal 0.35, low 0.6, else 1), close range only.
- sky: cloud bands in both domes, sun-lit, horizon haze kept.
- soft shadows (pcf soft, radius 4, tuned bias), contact occlusion
  blob always under the car, subtler when the shadow map is on.
- headlight volumetric cones, additive, dusk/night/highway-dark.
- colour grade: exposure per mood over the aces curve.
- sea: fresnel sky reflection plus stronger sun glitter (cheap
  planar feel, no extra pass).
- pressed tyre tracks deepened on snow and dirt; snow/wet wheel
  spray raised. speed lines and fov kick already existed.
- left out: true planar reflection pass and full-screen motion
  blur, both against the performance budget; tree-level ao discs
  (baked terrain occlusion plus contact blob cover it).
