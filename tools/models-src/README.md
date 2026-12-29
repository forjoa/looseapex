# the cars, in Blender

Every file in `src/render/models/` is made by these scripts and nothing else. No downloaded mesh, no texture, no traced file.

```mermaid
flowchart LR
  P[free photographs<br/>of one car] --> B[measure/ba.py<br/>cameras and named points]
  B --> F[measure/fit.py, joint.py<br/>curves bent until the<br/>outlines agree]
  F --> M[measured/car.json<br/>curves and cameras]
  M --> S[skin.py<br/>one smooth body]
  S --> K[kit.py + car.py<br/>openings, glass, lamps,<br/>seams, wheels]
  K --> G[gltfpack] --> R[src/render/models/car.glb]
  R --> L[tools/look.mjs<br/>the game through the<br/>camera of a photograph]
  L -. compared, corrected .-> K
```

- `measure/`: from photographs to curves. `ba.py` finds the camera of every photograph and the place of points that are seen in several of them, with the real wheelbase as the ruler. `fit.py` bends the curves of a car until its outline is the outline in the photographs, and `joint.py` goes on with both in turn. `pts_*.py` are the points that were read off, `shape_*.py` where the curves begin. Half of all outline points end up within 4 mm of the photographs
- `measured/`: what came out, per car: curves and cameras. This is all the models need
- `skin.py`: the body as one smooth function of those curves
- `kit.py`: what the cars share. A grid is laid over the skin; wheel arches, windows and lamps are cut out of it with Blender's boolean, each cut checked and made again if it failed. Glass, lamps with a depth, seams, the inside of the cabin, wheels, and the dark corners that are baked into the vertices are in there too
- one file per car: its drawings, its parts, its wheel. A drawing can be given in pixels of a photograph: the camera is known, so they are cast onto the skin
- `preview.py`: a picture without the game

```sh
OUT=/tmp blender -b -P tools/models-src/coupe.py       # coupe-raw.glb. SKIP=1 leaves the previews out
npx gltfpack -i /tmp/coupe-raw.glb -o src/render/models/coupe.glb -cc -kn -km -vp 14 -vn 10 -vc 8
```

Made with Blender 5.3.1 and gltfpack 1.3.0; measuring takes numpy, scipy and Pillow. None is a dependency of the game.

To measure again: put the photographs under the names below in a folder, 1280 pixels wide, each with a black-and-white mask of the car beside it (`-mask.png`), and run in `measure/`, for example, `PHOTOS=folder python ba.py coupe && python fit.py coupe && python joint.py coupe 3 && python export.py coupe`.

## photographs measured

None of them ships. All on Wikimedia Commons.

| name | photograph | by | licence |
| --- | --- | --- | --- |
| `coupe-13.jpg` | [Toyota SPRINTER TRUENO 3door (AE86) front.JPG](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_3door_%28AE86%29_front.JPG) | Tokumeigakarinoaoshima | CC0 |
| `coupe-07.jpg` | [Toyota E-AE86 Sprinter Trueno GT APEX (22010314080).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-AE86_Sprinter_Trueno_GT_APEX_%2822010314080%29.jpg) | 先従隗始 | CC0 |
| `coupe-00.jpg` | [Toyota Corolla Trueno AE86 Initial D at Montlhéry front.jpg](https://commons.wikimedia.org/wiki/File:Toyota_Corolla_Trueno_AE86_Initial_D_at_Montlh%C3%A9ry_front.jpg) | crash71100 | CC0 |
| `coupe-01.jpg` | [Toyota Corolla Trueno AE86 Initial D at Montlhéry rear.jpg](https://commons.wikimedia.org/wiki/File:Toyota_Corolla_Trueno_AE86_Initial_D_at_Montlh%C3%A9ry_rear.jpg) | crash71100 | CC0 |
| `coupe-011.jpg` | [Toyota SPRINTER TRUENO GT-APEX (E-AE86-FCMVF) ver. INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_GT-APEX_%28E-AE86-FCMVF%29_ver._INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `coupe-012.jpg` | [Toyota SPRINTER TRUENO GT-APEX (E-AE86-FCMVF) ver.INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_GT-APEX_%28E-AE86-FCMVF%29_ver.INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `coupe-010.jpg` | [Toyota SPRINTER TRUENO GT-APEX (E-AE86) ver.INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_GT-APEX_%28E-AE86%29_ver.INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `coupe-008.jpg` | [Toyota SPRINTER TRUENO 3door GT-APEX (E-AE86-FCMVF) ver.INITIAL D.jpg](https://commons.wikimedia.org/wiki/File:Toyota_SPRINTER_TRUENO_3door_GT-APEX_%28E-AE86-FCMVF%29_ver.INITIAL_D.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `boxer-side.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17376211642).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817376211642%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-front.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17378181985).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817378181985%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-rear.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17190589990).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817190589990%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-fl.jpg` | [2000 Subaru Impreza (GC8 MY00) WRX sedan (17190354968).jpg](https://commons.wikimedia.org/wiki/File:2000_Subaru_Impreza_%28GC8_MY00%29_WRX_sedan_%2817190354968%29.jpg) | Jeremy | CC BY 2.0 |
| `boxer-wing.jpg` | [1999 Subaru Impreza Turbo 2000 AWD 1.jpg](https://commons.wikimedia.org/wiki/File:1999_Subaru_Impreza_Turbo_2000_AWD_1.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `boxer-blue.jpg` | [1998 Subaru Impreza Turbo 2000 AWD 1.jpg](https://commons.wikimedia.org/wiki/File:1998_Subaru_Impreza_Turbo_2000_AWD_1.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `crossover-side.jpg` | [Subaru XV (side).jpg](https://commons.wikimedia.org/wiki/File:Subaru_XV_%28side%29.jpg) | Overlaet | CC BY-SA 3.0 |
| `crossover-fr.jpg` | [2013 Subaru XV (GP7 MY13) 2.0i-L hatchback (2016-01-04) 01.jpg](https://commons.wikimedia.org/wiki/File:2013_Subaru_XV_%28GP7_MY13%29_2.0i-L_hatchback_%282016-01-04%29_01.jpg) | OSX | Public domain |
| `crossover-rr.jpg` | [2013 Subaru XV (GP7 MY13) 2.0i-L hatchback (2016-01-04) 02.jpg](https://commons.wikimedia.org/wiki/File:2013_Subaru_XV_%28GP7_MY13%29_2.0i-L_hatchback_%282016-01-04%29_02.jpg) | OSX | Public domain |
| `crossover-fl.jpg` | [2012 Subaru XV 2.0 diesel.JPG](https://commons.wikimedia.org/wiki/File:2012_Subaru_XV_2.0_diesel.JPG) | Corvettec6r | CC0 |
| `crossover-back.jpg` | [2015 Subaru XV Crosstrek Limited rear veiw.jpg](https://commons.wikimedia.org/wiki/File:2015_Subaru_XV_Crosstrek_Limited_rear_veiw.jpg) | Kk027 | CC BY-SA 4.0 |
| `crossover-nose.jpg` | [SUBARU XV (GP) China (4).jpg](https://commons.wikimedia.org/wiki/File:SUBARU_XV_%28GP%29_China_%284%29.jpg) | Dinkun Chen | CC BY-SA 4.0 |
| `hatch-side.jpg` | [Sandero 2013.JPG](https://commons.wikimedia.org/wiki/File:Sandero_2013.JPG) | CORLIN | CC BY-SA 3.0 |
| `hatch-fl.jpg` | [Dacia Sandero II Arctica (cropped).JPG](https://commons.wikimedia.org/wiki/File:Dacia_Sandero_II_Arctica_%28cropped%29.JPG) | Rozcestnik.sk | CC BY-SA 3.0 |
| `hatch-fr.jpg` | [2013 Dacia Sandero II front.JPG](https://commons.wikimedia.org/wiki/File:2013_Dacia_Sandero_II_front.JPG) | Corvettec6r | CC0 |
| `hatch-rr.jpg` | [2013 Dacia Sandero II rear.JPG](https://commons.wikimedia.org/wiki/File:2013_Dacia_Sandero_II_rear.JPG) | Corvettec6r | CC0 |
| `hatch-rl.jpg` | [Sandero II white glacier.jpg](https://commons.wikimedia.org/wiki/File:Sandero_II_white_glacier.jpg) | Rozcestnik.sk | CC BY-SA 3.0 |
| `roadster-fl.jpg` | [1990 Mazda MX-5 Miata in Classic Red, Front Left, 05-29-2022.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata_in_Classic_Red,_Front_Left,_05-29-2022.jpg) | Elise240SX | CC BY-SA 4.0 |
| `roadster-fr.jpg` | [1990 Mazda MX-5 Miata in Classic Red, Front Right, 06-25-2022.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata_in_Classic_Red,_Front_Right,_06-25-2022.jpg) | Elise240SX | CC BY-SA 4.0 |
| `roadster-rr.jpg` | [1990 Mazda MX-5 Miata in Classic Red, Rear Right, 05-29-2022.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata_in_Classic_Red,_Rear_Right,_05-29-2022.jpg) | Elise240SX | CC BY-SA 4.0 |
| `roadster-rl.jpg` | [1990 Mazda MX-5 Miata, rear left, 06-08-2024.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata,_rear_left,_06-08-2024.jpg) | MercurySable99 | CC BY-SA 4.0 |
| `roadster-front.jpg` | [1991 Mazda MX-5 1.6.jpg](https://commons.wikimedia.org/wiki/File:1991_Mazda_MX-5_1.6.jpg) | Vauxford | CC BY-SA 4.0 |
| `roadster-back.jpg` | [1990 Mazda MX-5 Miata, Rear Right, 10-09-2021.jpg](https://commons.wikimedia.org/wiki/File:1990_Mazda_MX-5_Miata,_Rear_Right,_10-09-2021.jpg) | Elise240SX | CC BY-SA 4.0 |
| `truck-fl.jpg` | [Toyota Hilux, EMS 2024, Essen (P1032078).jpg](https://commons.wikimedia.org/wiki/File:Toyota_Hilux,_EMS_2024,_Essen_%28P1032078%29.jpg) | Matti Blume | CC BY-SA 4.0 |
| `truck-front.jpg` | [Toyota GR DKR Hilux T1+ (53048552885).jpg](https://commons.wikimedia.org/wiki/File:Toyota_GR_DKR_Hilux_T1%2B_%2853048552885%29.jpg) | Andrew Basterfield | CC BY-SA 2.0 |
| `truck-back.jpg` | [EMS 2024, Essen (P1032080).jpg](https://commons.wikimedia.org/wiki/File:EMS_2024,_Essen_%28P1032080%29.jpg) | Matti Blume | CC BY-SA 4.0 |
