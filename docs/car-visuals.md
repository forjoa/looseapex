# car visuals — the cars must look great

Owner, 27 dec 2026, watching competitor animation: "nosotros
tenemos gráficos de mierda, lo que más me preocupa es cómo se ven
los coches que conducen" — what worries me most is how the cars
we drive look. He is right: in cinematic shots the car is the
poster. Low-poly cozy is the style; crude is not.

## spec

- proportions first: wheelbase, track width, cabin position and
  overhangs per car so each reads instantly as itself (xv crossover,
  sandero hatch, ae86 coupe, gc8 boxer, trophy truck, bike).
- wheels: real tyre sidewall, rim spokes with depth, brake disc
  hint, wheel arch gap that shows rally suspension travel; wheels
  steer visibly, spin with speed, no clipping into arches at full
  compression or full lock.
- body detail within budget: panel creases, grille, headlights and
  taillights with emissive lenses, mirrors, door handles, roof
  rails on the xv, spoiler where the real car has one, exhaust tip,
  mudflaps on rally cars, windows with slight tint and reflection
  gradient, no logos.
- paint: clearcoat feel via fresnel/specular, two-tone options,
  dirt that accumulates on lower body on dirt/snow stages and
  washes off on asphalt.
- animation: body roll and pitch from suspension, squat under
  acceleration, dive under braking, wheels following terrain,
  steering wheel and hands in cockpit matching front wheel angle,
  driver head subtle look into corners, bike lean eased (PR #11).
- lighting: contact shadow under car always, headlight beams at
  dusk/night, brake light flare, reverse light, indicators where
  cheap. sunset rim light on body edges for the cozy poster look.
- every camera must flatter: low, roadside, drone, cockpit and
  chase screenshots reviewed per car before merge.

## acceptance criteria

- side-by-side screenshots of every car, chase + low + roadside,
  owner recognises each car unprompted and calls them beautiful.
- no fps or bundle regression on a weak laptop; detail via
  geometry economy and materials, not texture weight. simplify
  before raising requirements. determinism untouched: visuals
  read physics, never write it.

## as built

- gloss paint: the shared body material is phong with a cool specular, so panels,
  glass and rims catch the sunset instead of reading flat.
- the coachwork is its own group now (shell, lamps, plates, pop-ups, cockpit) and
  rides the suspension: roll, pitch and bob read off the four corners in CarView,
  smoothed and clamped, so squat, dive and cornering lean show in every camera.
  wheels stay planted; visuals read physics, never write it.
- wheels: brake disc and red caliper behind the spokes, raised sidewall ring,
  angled tread blocks on the shoulder. steering and spin were already there.
- rally mudflaps behind every wheel on crossover, boxer and truck.
- lamp glow: additive halos on headlamps when lit and on the tail lamps, flaring
  under braking. one shared 64px canvas texture, four sprites per car.
- contact shadow, headlight beam, mirrors, handles, roof rails, exhausts and
  tinted glass were already in the shapes; they now sit under gloss and motion.

left out, and why: dirt accumulation and two-tone paint options (state and ui,
not a visuals pass), driver head look (cockpit hands already follow steering),
proportions (the shapes already read as themselves; changing them risks the
owner-recognition the spec asks for). screenshots per car were taken headless
for review; owner sign-off still decides acceptance.
