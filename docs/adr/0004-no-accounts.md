# Players are anonymous browser IDs, not accounts

A player is a random ID made in the browser and kept in `localStorage`, plus a display name. There is no sign-up, login or cross-device identity: a new browser or cleared storage makes a new player, and their old personal best stays on the leaderboard under the old ID. This keeps the game playable in one tap and avoids storing anything personal. The cost is that a player cannot carry their place between devices or recover it, which is acceptable for a casual game.

## Consequences

Display names are not unique, since the ID is the identity. Moderation is by hand against player IDs.
