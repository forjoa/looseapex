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
| `rotary-front.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (1).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%281%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-fl.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (2).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%282%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-side.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (3).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%283%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-rl.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (4).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%284%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-back.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (5).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%285%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-fl2.jpg` | [Mazda RX-7 Spirit R (FD3S) (front three-quarter view) at Mazda Museum.jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_Spirit_R_%28FD3S%29_%28front_three-quarter_view%29_at_Mazda_Museum.jpg) | Aos.1905 | CC BY 4.0 |
| `rotary-mirror.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (6).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%286%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-lamp.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (7).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%287%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-tail.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (8).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%288%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `rotary-rim.jpg` | [Mazda RX-7 SPIRIT R Type A (GF-FD3S) (9).jpg](https://commons.wikimedia.org/wiki/File:Mazda_RX-7_SPIRIT_R_Type_A_%28GF-FD3S%29_%289%29.jpg) | Tokumeigakarinoaoshima | CC BY-SA 4.0 |
| `six-fl.jpg` | [2001 Nissan Skyline GT-R V-Spec II R34 (79241).jpg](https://commons.wikimedia.org/wiki/File:2001_Nissan_Skyline_GT-R_V-Spec_II_R34_%2879241%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `six-rr.jpg` | [2001 Nissan Skyline GT-R V-Spec II R34 (56664).jpg](https://commons.wikimedia.org/wiki/File:2001_Nissan_Skyline_GT-R_V-Spec_II_R34_%2856664%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `six-fr.jpg` | [Nissan Skyline GT-R R34, 09-21-2025.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_GT-R_R34,_09-21-2025.jpg) | 2000chevymontecarlo | CC BY-SA 4.0 |
| `six-fl2.jpg` | [Nissan Skyline GT-R R34 V Spec II.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_GT-R_R34_V_Spec_II.jpg) | TTTNIS | CC0 |
| `six-back.jpg` | [Nissan Skyline R34 GT-R GF-BNR34 White (7).jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_R34_GT-R_GF-BNR34_White_%287%29.jpg) | Damian B Oh | CC BY-SA 4.0 |
| `six-side.jpg` | [Nissan Skyline R34 GT-R black.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_R34_GT-R_black.jpg) | Midnight Runner | CC BY-SA 3.0 |
| `six-rr2.jpg` | [Nissan Skyline GT-R V-Spec II 2.jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_GT-R_V-Spec_II_2.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `six-front.jpg` | [Nissan Skyline R34 GT-R GF-BNR34 White (2).jpg](https://commons.wikimedia.org/wiki/File:Nissan_Skyline_R34_GT-R_GF-BNR34_White_%282%29.jpg) | Damian B Oh | CC BY-SA 4.0 |
| `fastback-fl.jpg` | [2013 Nissan 370Z (Z34 MY13.5) coupe (2015-06-18) 01.jpg](https://commons.wikimedia.org/wiki/File:2013_Nissan_370Z_%28Z34_MY13.5%29_coupe_%282015-06-18%29_01.jpg) | OSX | Public domain |
| `fastback-rl.jpg` | [2013 Nissan 370Z (Z34 MY13.5) coupe (2015-06-18) 02.jpg](https://commons.wikimedia.org/wiki/File:2013_Nissan_370Z_%28Z34_MY13.5%29_coupe_%282015-06-18%29_02.jpg) | OSX | Public domain |
| `fastback-fl2.jpg` | [2016 Nissan 370Z GT V6 3.7.jpg](https://commons.wikimedia.org/wiki/File:2016_Nissan_370Z_GT_V6_3.7.jpg) | Vauxford | CC BY-SA 4.0 |
| `fastback-rr.jpg` | [2016 Nissan 370Z, Rear Right, 05-21-2020.jpg](https://commons.wikimedia.org/wiki/File:2016_Nissan_370Z,_Rear_Right,_05-21-2020.jpg) | SsmIntrigue | CC BY-SA 4.0 |
| `fastback-rear2.jpg` | [2018 Nissan 370Z - 52724103060.jpg](https://commons.wikimedia.org/wiki/File:2018_Nissan_370Z_-_52724103060.jpg) | Hugh Llewelyn | CC BY-SA 2.0 |
| `fastback-front.jpg` | [2010 Nissan 370Z.jpg](https://commons.wikimedia.org/wiki/File:2010_Nissan_370Z.jpg) | Rutger van der Maar | CC BY 2.0 |
| `fastback-fr.jpg` | [2011 Nissan 370Z GT V6 4.0.jpg](https://commons.wikimedia.org/wiki/File:2011_Nissan_370Z_GT_V6_4.0.jpg) | Vauxford | CC BY-SA 4.0 |
| `fastback-side.jpg` | [2019 Nissan 370Z Coupe.jpg](https://commons.wikimedia.org/wiki/File:2019_Nissan_370Z_Coupe.jpg) | hugh llewelyn | CC BY-SA 2.0 |
| `fastback-side1.jpg` | [NISSAN 370Z (3106410873).jpg](https://commons.wikimedia.org/wiki/File:NISSAN_370Z_%283106410873%29.jpg) | MIKI Yoshihito from Sapporo City,Hokkaido., JAPAN | CC BY 2.0 |
| `fastback-side2.jpg` | [NISSAN 370Z (3106413393).jpg](https://commons.wikimedia.org/wiki/File:NISSAN_370Z_%283106413393%29.jpg) | MIKI Yoshihito from Sapporo City,Hokkaido., JAPAN | CC BY 2.0 |
| `fastback-fl3.jpg` | [NISSAN 370Z (3106408203).jpg](https://commons.wikimedia.org/wiki/File:NISSAN_370Z_%283106408203%29.jpg) | MIKI Yoshihito from Sapporo City,Hokkaido., JAPAN | CC BY 2.0 |
| `tourer-a.jpg` | [1996-2002 Toyota Supra.jpg](https://commons.wikimedia.org/wiki/File:1996-2002_Toyota_Supra.jpg) | TTTNIS | CC0 |
| `tourer-b.jpg` | [1996-2002 Toyota Supra rear.jpg](https://commons.wikimedia.org/wiki/File:1996-2002_Toyota_Supra_rear.jpg) | TTTNIS | CC0 |
| `tourer-c.jpg` | [1997 Toyota Supra (49477).jpg](https://commons.wikimedia.org/wiki/File:1997_Toyota_Supra_%2849477%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `tourer-back.jpg` | [1997 Toyota Supra (54603).jpg](https://commons.wikimedia.org/wiki/File:1997_Toyota_Supra_%2854603%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `tourer-side.jpg` | [Ryan supra.JPG](https://commons.wikimedia.org/wiki/File:Ryan_supra.JPG) | not named on the page | Public domain |
| `tourer-d.jpg` | [Toyota E-JZA80 Supra GZ Aerotop (16042321024).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-JZA80_Supra_GZ_Aerotop_%2816042321024%29.jpg) | Jacob Frey 4A | CC BY 2.0 |
| `tourer-e.jpg` | [Toyota E-JZA80 Supra GZ Aerotop (16042321030).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-JZA80_Supra_GZ_Aerotop_%2816042321030%29.jpg) | Jacob Frey 4A | CC BY 2.0 |
| `tourer-f.jpg` | [Toyota E-JZA80 Supra 15th Anniversary Limited Edition (16042321062).jpg](https://commons.wikimedia.org/wiki/File:Toyota_E-JZA80_Supra_15th_Anniversary_Limited_Edition_%2816042321062%29.jpg) | Jacob Frey 4A | CC BY 2.0 |
| `saloon-a.jpg` | [2002 BMW M5 BS O24.jpg](https://commons.wikimedia.org/wiki/File:2002_BMW_M5_BS_O24.jpg) | MrWalkr | CC BY-SA 4.0 |
| `saloon-b.jpg` | [2001 BMW M5 1.jpg](https://commons.wikimedia.org/wiki/File:2001_BMW_M5_1.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `saloon-c.jpg` | [2001 BMW M5 (81341).jpg](https://commons.wikimedia.org/wiki/File:2001_BMW_M5_%2881341%29.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `saloon-d.jpg` | [BMW M5 (13833138594).jpg](https://commons.wikimedia.org/wiki/File:BMW_M5_%2813833138594%29.jpg) | ilikewaffles11 | CC BY 2.0 |
| `saloon-e.jpg` | [BMW M5 (13832796285).jpg](https://commons.wikimedia.org/wiki/File:BMW_M5_%2813832796285%29.jpg) | ilikewaffles11 | CC BY 2.0 |
| `saloon-side.jpg` | [8new.JPG](https://commons.wikimedia.org/wiki/File:8new.JPG) | Uber-goober74 | Public domain |
| `saloon-front.jpg` | [2003 BMW M5 (E39) (6307329802).jpg](https://commons.wikimedia.org/wiki/File:2003_BMW_M5_%28E39%29_%286307329802%29.jpg) | Spanish Coches | CC BY 2.0 |
| `saloon-f.jpg` | [BMW M5 (2002) - Flickr - The Car Spy (15).jpg](https://commons.wikimedia.org/wiki/File:BMW_M5_%282002%29_-_Flickr_-_The_Car_Spy_%2815%29.jpg) | The Car Spy | CC BY 2.0 |
| `saloon-g.jpg` | [BMW E39 M5 (25287930372).jpg](https://commons.wikimedia.org/wiki/File:BMW_E39_M5_%2825287930372%29.jpg) | Adam Court | CC BY 2.0 |
| `yaris-fl.jpg` | [2024 Toyota GR Yaris RZ GR-DAT.jpg](https://commons.wikimedia.org/wiki/File:2024_Toyota_GR_Yaris_RZ_GR-DAT.jpg) | TTTNIS | CC0 |
| `yaris-rl.jpg` | [2024 Toyota GR Yaris RZ GR-DAT rear.jpg](https://commons.wikimedia.org/wiki/File:2024_Toyota_GR_Yaris_RZ_GR-DAT_rear.jpg) | TTTNIS | CC0 |
| `yaris-side.jpg` | [GR2LL2.jpg](https://commons.wikimedia.org/wiki/File:GR2LL2.jpg) | Sokrates 399 | CC BY 4.0 |
| `yaris-side2.jpg` | [GR2RR2.jpg](https://commons.wikimedia.org/wiki/File:GR2RR2.jpg) | Sokrates 399 | CC BY 4.0 |
| `yaris-fl2.jpg` | [GR2VL2.jpg](https://commons.wikimedia.org/wiki/File:GR2VL2.jpg) | Sokrates 399 | CC BY 4.0 |
| `yaris-fr.jpg` | [GR2VR2.jpg](https://commons.wikimedia.org/wiki/File:GR2VR2.jpg) | Sokrates 399 | CC BY 4.0 |
| `yaris-back.jpg` | [GR2HH2.jpg](https://commons.wikimedia.org/wiki/File:GR2HH2.jpg) | Sokrates 399 | CC BY 4.0 |
| `yaris-rl2.jpg` | [GR2HL2.jpg](https://commons.wikimedia.org/wiki/File:GR2HL2.jpg) | Sokrates 399 | CC BY 4.0 |
| `yaris-rr.jpg` | [GR2HR2.jpg](https://commons.wikimedia.org/wiki/File:GR2HR2.jpg) | Sokrates 399 | CC BY 4.0 |
| `p505-fl.jpg` | [1985 Peugeot 505 STI sedan (2015-11-11) 01.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_STI_sedan_%282015-11-11%29_01.jpg) | OSX | Public domain |
| `p505-fl2.jpg` | [1985 Peugeot 505 GTI Executive sedan (2015-11-11) 01.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_GTI_Executive_sedan_%282015-11-11%29_01.jpg) | OSX | Public domain |
| `p505-fr.jpg` | [1984 Peugeot 505 STI sedan (2015-06-25) 01.jpg](https://commons.wikimedia.org/wiki/File:1984_Peugeot_505_STI_sedan_%282015-06-25%29_01.jpg) | OSX | Public domain |
| `p505-front.jpg` | [1982 Peugeot 505 GRD (9673572168).jpg](https://commons.wikimedia.org/wiki/File:1982_Peugeot_505_GRD_%289673572168%29.jpg) | Niels de Wit from Lunteren, The Netherlands | CC BY 2.0 |
| `p505-side.jpg` | [1987 Peugeot 505 GR Side.jpg](https://commons.wikimedia.org/wiki/File:1987_Peugeot_505_GR_Side.jpg) | M.rJirapat | CC BY-SA 4.0 |
| `p505-rr.jpg` | [1984 Peugeot 505 STI sedan (2015-06-25) 02.jpg](https://commons.wikimedia.org/wiki/File:1984_Peugeot_505_STI_sedan_%282015-06-25%29_02.jpg) | OSX | Public domain |
| `p505-rl2.jpg` | [1985 Peugeot 505 GTI Executive sedan (2015-11-11) 02.jpg](https://commons.wikimedia.org/wiki/File:1985_Peugeot_505_GTI_Executive_sedan_%282015-11-11%29_02.jpg) | OSX | Public domain |
| `p505-back.jpg` | [1982 Peugeot 505 GRD (9670344169).jpg](https://commons.wikimedia.org/wiki/File:1982_Peugeot_505_GRD_%289670344169%29.jpg) | Niels de Wit from Lunteren, The Netherlands | CC BY 2.0 |
| `chiron-side.jpg` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 02.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_%28Ank_Kumar%29_02.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `chiron-side2.jpg` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 05.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_%28Ank_Kumar%29_05.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `chiron-fl.jpg` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 01.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_%28Ank_Kumar%29_01.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `chiron-front.jpg` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 07.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_%28Ank_Kumar%29_07.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `chiron-fr.jpg` | [2018 Bugatti Chiron 2.jpg](https://commons.wikimedia.org/wiki/File:2018_Bugatti_Chiron_2.jpg) | Calreyn88 | CC BY-SA 4.0 |
| `chiron-rr.jpg` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 06.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_%28Ank_Kumar%29_06.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `chiron-back.jpg` | [2018 Blue Bugatti Chiron at Grand Basel (Ank Kumar) 09.jpg](https://commons.wikimedia.org/wiki/File:2018_Blue_Bugatti_Chiron_at_Grand_Basel_%28Ank_Kumar%29_09.jpg) | Ank Kumar | CC BY-SA 4.0 |
| `chiron-rl.jpg` | [Bugatti Chiron (2018) (54868595576).jpg](https://commons.wikimedia.org/wiki/File:Bugatti_Chiron_%282018%29_%2854868595576%29.jpg) | Charles from Port Chester, New York | CC0 |
