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

## the cozy look, as built (v4.25)

the picture was a little washed: a fixed blue sheen turned dry asphalt lilac, the ambient light filled every shadow, and the tone curve took colour away. one step, no extra pass, no extra texture, no live reflection:

| what | where | how |
| --- | --- | --- |
| grade | `layGrade` in `src/render/look.ts` | more colour is folded into the matrix the aces curve already ends in. then darker shadows and warm lights, one multiplication |
| light | `View.light` | sun up 16 %, ambient down 14 to 20 %, golden tint when the mood is warm |
| reflections | `bakeSky` | baked once per road with the sky's own colours and a stronger sun. on the highway the bake turns with the sun |
| flash | `src/render/glint.ts` | 260 points of the body are asked which of them mirrors the sun at the camera. one card, two triangles |
| sun on glass and lacquer | `sunSpot` | a few sums in the shader that was there. the low tier has no lacquer, so only its glass has it |
| sun on the road | `ground-detail.ts` | worked out per corner, divided per pixel. wet ground shines |
| haze | `sky.ts`, `highway-sky.ts` | the horizon's colour, low over the land, more towards the sun |

every mood has a `warmth` from 0 to 1. night, rain and snowfall are 0: they keep their blue.

settings, picture, light switches between cozy and classic while the game runs. classic is the old grade and light, with the noise of the clouds in another place. the clip exporter films what the player sees.

what paid for it: clouds and sea read the ground's noise texture instead of hashing eight corners per lookup, and the low tier drops the finest grain of the ground. low tier, 1366x768, median gpu ms per frame, v4.24.1 against v4.25:

| road | before | after |
| --- | --- | --- |
| pass | 1.237 | 1.241 |
| coast | 1.140 | 1.121 |
| highway | 0.983 | 0.901 |

medium and high carry the lacquer: pass 1.45 to 1.52 and 1.46 to 1.49, highway 1.21 to 1.18 and 1.21 to 1.18.

with no gpu at all, drawn by the processor: highway 4 % faster, coast the same within the noise, pass 3 to 6 % slower.
