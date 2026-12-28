# wheel sensitivity settings

Owner, 28 dec 2026: comments coming in about the steering
wheel; add sensitivity options in settings.

## spec

- settings section for wheel (only shown/emphasised when a wheel
  is detected, discoverable otherwise): steering sensitivity
  slider, deadzone slider, steering curve (linear / softer centre
  / sharper centre), pedal sensitivity, invert options.
- live preview: turning the wheel shows raw vs mapped input bars
  so players feel the change before driving.
- sensible defaults unchanged for current players; FR-TEC Turbo
  Cup preset stays reference; per-device remembered settings.
- keyboard/gamepad/touch untouched; no steering assist returns
  through the back door (sensitivity is input mapping, not
  auto-centering or trajectory correction).
- optimisation budgets hold, determinism: input mapping happens
  before simulation, replays store mapped inputs.

## acceptance

- a player who found the wheel twitchy can calm it in under
  30 seconds without leaving settings; preview bars prove it.

## as built (v4.11.2)

Steering sensitivity (0.5–2) and pedal sensitivity (0.5–2) sliders join lock/dead/curve in the wheel panel, plus invert steering. Live preview shows raw hands vs mapped car bars. Optional fields on the stored map, so existing setups keep the exact old feel; remembered per device id. Input mapping only, before simulation.
