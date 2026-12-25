# bike physics upgrade

reference: shuttle bums (mtb sim, steam) reel where a motocross bike was added to the mtb game. 716k views; comments call the physics insane and specifically praise how the rear wheel moves independently over bumps and how the rider separates from the bike during whips. that is the bar for our bike: it must read as a rider on a machine, not a car with two wheels hidden.

## what makes it feel right there

1. **rider and bike are separate bodies.** the rider leans, shifts weight fore/aft, stands on pegs over rough ground, and separates from the bike in the air during whips. the bike rotates under the rider; the rider is the stabiliser.
2. **wheels work independently.** long-travel suspension front and rear with visible movement; the rear wheel tracks bumps on its own instead of the whole bike bouncing as one block.
3. **air control.** in the air the rider can pitch the bike (throttle lifts the nose, rear brake drops it), whip it sideways off a jump face and bring it back straight before landing. landing angle matters: match the slope or bounce.
4. **lean is steering.** the bike turns by leaning; counter-steering initiates lean. berms and ruts hold the bike when leaned into them.
5. **weight transfer is exaggerated and readable.** braking dives the fork, acceleration squats the rear and can lift the front (wheelie), jumps compress then rebound.

## implementation direction for looseapex

keep the existing raycast core; add a bike-specific layer. no new physics engine, no ragdoll.

- **rider as visual + mass offset**: a low-poly rider whose pose is procedural (lean with bike, shift fore/aft with accel/brake, stand when suspension compresses hard, separate slightly in air). rider mass shifts the centre of mass with input: lean forward/back keys or automatic by throttle/brake.
- **independent suspension**: longer travel and softer damping than any car, front/rear tuned separately; wheel meshes must show travel.
- **lean model**: target lean angle from steering input and speed; bike rolls toward it, steering follows lean. at low speed, direct steering; at speed, lean-first. cap lean by surface grip (snow = less lean before sliding).
- **air control**: pitch torque from throttle/rear brake while airborne; yaw/whip input (steering in air) rotates bike under rider with a spring back to straight on release; landing check compares bike pitch/roll to ground slope for clean vs sketchy landing (speed loss, wobble, crash only at extremes).
- **wheelie/stoppie**: sustained throttle + weight back lifts front; hard front brake lifts rear. both are balance states with a sweet spot, not scripted animations.
- **surface feel**: dirt berms/ruts give lateral support when leaned; loose surfaces let the rear step out under power (power slide) and hook up on release.

## acceptance criteria

- whip off a jump and land straight feels provokable and rescuable on keyboard, gamepad and touch.
- rider visibly separates and moves independently; suspension travel is readable at normal camera distance.
- bike gains out of corners and over rough ground, loses on entry (existing character kept), but no longer feels like a narrow car.
- no regression: bundle budget, fps floor and determinism for ghosts/leaderboards still hold; bike times remain comparable across devices.
- tuning in the bike config file, with notes on what changed in feel.

## out of scope

- full ragdoll crashes, rider injury, licensed bikes/riders, separate motocross mode. this is a feel upgrade to the existing bike, not a new game.
