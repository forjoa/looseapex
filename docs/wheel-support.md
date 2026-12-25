# steering wheel support

owner received a fr-tec turbo cup wheel (switch + pc, pedals, paddles, dual-motor vibration, no true force feedback) and asked whether looseapex works with it. it should, properly.

## how wheels appear in the browser

wheels expose themselves through the gamepad api as axes and buttons, but mapping varies by model and os: steering is usually axis 0, pedals may be separate axes, combined on one axis, or buttons. assuming a standard gamepad layout will break real wheels.

## spec

- **detect and label**: when a gamepad with many axes or a wheel-like id connects, show its name in settings and offer wheel setup.
- **guided calibration**: press gas, press brake, turn full left, turn full right, press handbrake/boost, paddles for stage/car change. store mapping in localstorage per device id.
- **analogue everything**: steering from axis with deadzone and linearity settings; gas/brake analogue from pedal axes, including combined-axis pedals split correctly.
- **rotation handling**: wheels turn 180-900 degrees; map a configurable lock (default matching the game's speed-sensitive steering) so full lock is reachable without hand-over-hand on a 270-degree wheel.
- **vibration**: use gamepad vibration actuator where available for surface rumble, kerbs and crashes; subtle, toggleable. no force feedback promises: most browser wheels cannot receive it.
- **fallback**: if calibration is skipped, current gamepad mapping still works as today.
- **test device**: fr-tec turbo cup on pc is the reference; also verify a normal gamepad still works unchanged.

## acceptance criteria

- owner plugs in the turbo cup, calibrates once in under a minute, and drives looseapex with wheel, pedals and paddles; mapping survives reload.
- analogue gas/brake and steering feel proportional, not on/off.
- no regression for keyboard, gamepad or touch; bundle/fps budgets unchanged.
