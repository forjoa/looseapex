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
- handbrake: brake the rear wheels, drop rear grip and lateral stiffness, the car rotates; release and grip returns, the car straightens
- drift is therefore a state the player provokes and rescues, which is why it feels satisfying instead of random

surface parameter sets (asphalt / dirt / gravel / snow / mud) scale grip, rolling resistance and lateral stiffness per wheel based on the material under each raycast. one wheel on dirt and one on asphalt should pull the car; that detail sells realism more than any model.

## 3. the arcade layer (the secret)

a pure simulation with a keyboard or touch controls is not fun: real steering lock at speed spins the car, real brakes stop long and soft, real tyres punish every input. every good-feeling driving game puts invisible assists on top of the sim:

- **speed-sensitive steering**: full lock parked, a fraction of it at 140 km/h, eased toward target
- **turn assist**: a target yaw rate derived from steering and speed, chased by a torque at the centre of mass, so the car goes where it points
- **drift mode**: above a speed threshold with steering applied, rear slip is reduced in a controlled way and a heading controller holds the drift angle; throttle sustains speed, lifting sheds it
- **brake assist**: extra deceleration on top of what the tyres give, so stopping feels decisive
- **stability help**: brake the outer front wheel when yaw exceeds what steering asked for; traction control that stops wheelspin from becoming a spin

rule: it should feel like a sim and forgive like an arcade game. if a first-time player spins in the first corner, the arcade layer is too weak, whatever the numbers say.

## 4. camera and feedback are half the physics

identical physics feels dead without feedback:

- chase camera with lag: falls back under acceleration, closes in with speed, slight shake on dirt, wider fov at speed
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
