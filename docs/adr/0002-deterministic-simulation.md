# The simulation is deterministic across JavaScript engines

The browser and the leaderboard's Lambda must get bit-identical flights from the same design and throw, or genuine submissions would be rejected or scored differently. So the simulation uses only basic floating-point arithmetic and core's own trigonometry, never `Math.sin`, `Math.cos` or `Math.atan2`, whose results are not guaranteed to match between engines. It also steps at a fixed 120 Hz, separate from the frame rate. Golden flight tests pin exact distances and paths, so any change to a result fails CI unless the simulation version is bumped too.

## Consequences

Do not "simplify" core by swapping in `Math` trigonometry or a variable timestep: the tests will look fine on one machine while the leaderboard silently disagrees with some players' browsers.
