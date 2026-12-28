# the cars, in Blender

Every file in `src/render/models/` is made by these scripts and nothing else. No downloaded mesh, no texture, no traced file.

- `kit.py`: what the cars share. The skin of a car is one smooth function of a few curves (profile, plan, section, roof, glasshouse), measured off photographs with the wheelbase as the ruler. A grid is laid over it, the wheel arches are cut out with Blender's boolean, and glass, lamps, lines and trim are drawings laid onto the skin. Solid shapes, wheels, and the dark corners that are baked into the vertices are in there too
- one file per car: its curves, its drawings, its parts, its wheel
- `boxer/`: the first one, from before there was a kit, with a readme of its own
- `preview.py`: a picture without the game

```sh
OUT=/tmp blender -b -P tools/models-src/coupe.py       # coupe-raw.glb, coupe.blend and four previews. SKIP=1 leaves the previews out
npx gltfpack -i /tmp/coupe-raw.glb -o src/render/models/coupe.glb -cc -kn -km -vp 14 -vn 10 -vc 8
```

Made with Blender 5.3.1 and gltfpack 1.3.0. Neither is a dependency of the game.

## photographs looked at

None of them shipped, all on Wikimedia Commons.

- coupe: "Toyota Corolla Trueno AE86 Initial D at Montlhéry front.jpg", "Toyota Corolla Trueno AE86 Initial D at Montlhéry rear.jpg", "Toyota E-AE86 Sprinter Trueno 3door GT APEX (No.67)", "Toyota E-AE86 Sprinter Trueno GT APEX (22010314080 to 22010314085)"
- crossover: "Subaru XV side.jpg (the one that was measured)", "2013 Subaru XV (GP7 MY13) 2.0i-L hatchback (2016-01-04) 01.jpg", "2013 Subaru XV (GP7 MY13) 2.0i-L hatchback (2016-01-04) 02.jpg", "2013 Subaru XV Crosstrek, rear view.jpg"
- hatch: "Sandero 2013.JPG (the one that was measured)", "Dacia Sandero II Arctica (cropped).JPG", "Sandero modèle 2013 trois quart.JPG", "2013 Dacia Sandero II rear.JPG"
- truck: "Toyota GR DKR Hilux T1+ (53048552885).jpg", "Toyota HiLux Dakar (MSP16).jpg", "Toyota Hilux Dakar Rally, IAA 2017, Frankfurt (1Y7A3203).jpg", "2017-09-12 TOYOTA Internationale Automobil-Ausstellung 1515.jpg and 1520.jpg", "EMS 2024, Essen (P1032080).jpg"
- roadster: "1990 Mazda MX-5 1.6.jpg", "1990 Mazda MX-5 Miata, Front Left, 10-09-2021.jpg", "1990 Mazda MX-5 Miata, Rear Right, 10-09-2021.jpg", "1990 Mazda MX-5 Miata, Front Right, 04-24-2020.jpg", "1990 Mazda MX-5 Miata in Classic Red, Front Left, 05-29-2022.jpg", "1990 Mazda MX-5 (NA) hardtop (2015-07-24).jpg"
