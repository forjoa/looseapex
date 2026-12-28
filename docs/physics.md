# physics: how satisfying driving works

nobody gets great-feeling driving from a physics engine alone. it is layers, in this order.

## 1. raycast vehicle

each wheel is not a physical wheel; it is a ray cast down from the chassis with a spring and damper. where the ray hits, suspension pushes the body up and a tyre model pushes it forward and sideways. the wheel mesh is drawn at the hit point.

this gives, cheaply and stably even on bumpy terrain:

- suspension travel and rebound
- body roll in corners, pitch under braking and acceleration
- weight transfer: load moves between wheels, and grip follows load

the player's brain reads weight transfer as "real car" even though the model underneath is simple. this layer is non-negotiable.

## 2. tyre with a grip limit

each tyre can push only so hard before it slides (rapier calls the limit friction slip, tied to the load the spring carries). that single limit creates the whole game:

- exceed it at the rear and the tail steps out
- handbrake: brake the rear wheels, they drag instead of holding, the car rotates; release and grip returns, the car straightens
- drift is therefore a state the player provokes and rescues, which is why it feels satisfying instead of random

surface parameter sets (asphalt / dirt / gravel / snow / mud) set grip, rolling resistance and the slip angle where a wheel lets go based on the material under each raycast. one wheel on dirt and one on asphalt should pull the car; that detail sells realism more than any model.

## 3. what helps, and what never does

a pure simulation with a keyboard is not fun: full lock at speed spins the car, and real brakes stop long and soft. so there is help, with one rule since v4.0: **it never steers**.

- **speed-sensitive steering**: full lock parked, a fraction of it at 140 km/h, keys eased in
- **more lock into a slide**: enough to catch it by hand
- **yaw damping**: a spin builds slowly enough to be caught. it resists any rotation and starts none
- **a slide keeps its speed**: on the gas, past 23 degrees and quick enough, three quarters of what the tyres scrub off comes back, straight along the way the car is going (`help.carry`, v4.7)
- **brake help and traction limit**: stopping feels decisive, pulling away does not spin the car

rule: feel like a sim, and give the player time. the catch is theirs.

## 4. camera and feedback are half the physics

identical physics feels dead without feedback:

- chase camera with lag: falls back under acceleration, closes in with speed, shakes as the ground says (docs/surface-shake.md), wider fov at speed
- engine sound that climbs with revs and load, tyre noise that changes per surface, wind at speed
- particles: dust on dirt, spray on snow, gravel kick-up; skid marks that persist
- controller rumble / touch haptics where available, subtle

budget real time for this layer. it is not polish at the end; it is the feeling.

## 5. fixed timestep + interpolation

physics steps at a fixed rate (60 hz, substeps for tyres if needed) regardless of render frame rate, and rendering interpolates between steps. consequences:

- the car behaves identically on a gaming pc and a school chromebook
- ghosts and leaderboard times are comparable and trustworthy
- low fps degrades smoothness, never handling

## tuning guidance

- tune on the actual stage, with keyboard first (the hardest input), then gamepad, then touch
- change one parameter at a time; keep a table of values that felt right and why
- rear grip slightly higher than front keeps an awd/rwd car planted until the player asks to slide; handbrake is the ask
- suspension should sag visibly under the car's weight (a few cm) so there is travel to lean and pitch with; damping a little under critical: one soft wobble, then settle
- if it feels wrong, check camera and sound before touching tyre numbers
