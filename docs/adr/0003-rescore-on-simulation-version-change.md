# Rescore the leaderboard when the physics changes, rather than wipe it

When the simulation version changes, every personal best on the leaderboard is flown again under the new physics and its distance replaced, during the infrastructure deploy. Players keep their place on the board through retuning, and the whole board stays measured by one set of rules. This is why the leaderboard stores each personal best's design and throw, not just its distance. A client on an older simulation version is refused with a "please reload" message rather than scored under the wrong physics.

## Considered Options

- **Wipe the leaderboard on every simulation version change.** Simpler to build, but every tuning change would erase everyone's progress, which would discourage tuning after launch.
- **Keep old distances alongside new ones.** Rejected: the board would compare flights made under different physics.

## Consequences

Release order matters: publish core, deploy the infrastructure with the new pin (rescoring runs), then deploy the game. A player's own copy of their personal best can be out of date after a rescore until the game next hears from the leaderboard.
