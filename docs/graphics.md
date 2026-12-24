# graphics: beautiful on weak hardware

browser games do not win on realism. they win on style and cheap tricks, applied consistently.

## style before polygons

- low poly with a deliberate palette reads as intentional. attempted realism on low-end hardware reads as a 2012 mobile game.
- pick a palette per stage (pyrenean morning, snow dusk, desert noon) and hold every asset to it. flat colours, minimal textures, strong silhouettes.
- the car is the hero asset: spend polygons and care there, keep the world simple around it.

## light, cheap and well placed

- one directional light (sun) + hemisphere/ambient. that is the whole rig.
- golden hour sells mountains for free: low sun, warm key light, cool shadows, coloured fog.
- shadows: one small shadow map following the car, or a fake blob/contact shadow under the vehicle. no full-scene shadow cascades.
- baked or vertex-colour ambient occlusion on static geometry instead of dynamic effects.

## fog is the best friend

- cuts draw distance (performance) while adding atmosphere and depth (beauty) at the same time
- coloured fog matched to sky and palette hides how simple the far world is
- dust, snow and rain particles in the air sell weather and speed at almost no cost

## particles and marks

- dust on dirt, spray on snow, gravel behind wheels, leaves or snowflakes drifting
- persistent skid marks on asphalt, tracks in snow/dirt
- instanced particles with a hard budget; quality setting scales count, never gameplay

## post-processing, minimal

- slight vignette, saturation and contrast grade per stage
- speed effects at screen edges only if the device budget allows
- no expensive bloom by default
- adaptive resolution first: internal render scale (0.6–1.0) driven by frame time, so weak devices stay smooth before they get ugly

## real terrain, simple models

- real elevation data (public terrain datasets, openstreetmap) makes a mountain pass beautiful because it is real; countersteer's baqueira stage is the proof
- instanced low-poly trees, rocks and barriers: thousands of instances, near-zero cost
- road built as a ribbon following the terrain with a clean edge treatment; surface type encoded per segment for physics and particles

## performance budget

- bundle under 3 mb gzip, first playable frame fast, assets streamed after
- 60 fps target on integrated graphics, graceful 30 fps floor on old phones
- quality auto-detection on first load, manual override in settings, never a settings maze before driving
