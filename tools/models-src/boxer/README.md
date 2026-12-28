# the boxer, in Blender

The model in `src/render/models/boxer.glb` is made by these scripts and nothing else. No downloaded mesh, no texture, no traced file.

- `surf.py`: the skin as one smooth function of five kinds of curve (profile, plan, section, roof, glasshouse), measured off photographs with the 2.52 m wheelbase as the ruler
- `body.py`: a grid laid over that skin, rings round the body and a cap for bonnet, roof and boot
- `build.py`: wheel arches cut out with Blender's boolean, glass, lamps, grille, lines and vents laid onto the skin, scoop, mirrors, wing, wheel, and the dark corners baked into the vertices
- `preview.py`: a picture of it without the game

```sh
blender -b -P tools/models-src/boxer/build.py          # writes boxer-raw.glb and boxer.blend beside it, and four previews. SKIP=1 leaves the previews out
npx gltfpack -i tools/models-src/boxer/boxer-raw.glb -o src/render/models/boxer.glb -cc -kn -km -vp 14 -vn 10 -vc 8
```

Made with Blender 5.3.1 and gltfpack 1.3.0. Neither is a dependency of the game.

Photographs looked at, none of them shipped, all on Wikimedia Commons: "2000 Subaru Impreza (GC8 MY00) WRX sedan" 17376211642 (side, the one that was measured), 17378181985, 17190589990, 17190354968, 17190345418, 17190347478, and "1999 Subaru Impreza (MY99) WRX STI Version 5 coupe" 23295614974 (wing, colour).
