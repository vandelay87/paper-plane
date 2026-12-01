# Paper Plane

A design-then-throw game: players shape a paper plane from one A4 sheet, throw it from a hill-top, and compete on a shared leaderboard by how far it flies.

## Designing

**Design**:
Everything the player builds: the wing outline, nose folds, elevator bend and wingtip fold, all as small whole numbers.
_Avoid_: Plane config, build

**Sheet**:
The single A4 page (210 × 297 mm) every design is cut and folded from. Its area is the paper budget.
_Avoid_: Paper, canvas

**Wing outline**:
The half-wing drawn as control points on the sheet; the other half mirrors it.
_Avoid_: Wing shape, polygon

**Nose fold**:
A fold at the front of the sheet that moves weight forward and uses up paper. A design has 0 to 4.

**Elevator bend**:
How far the trailing edge is bent up or down, in whole degrees.
_Avoid_: Trim, flap

**Wingtip fold**:
How much of each wingtip is folded up, in whole millimetres.
_Avoid_: Winglet

**Paper budget**:
The sheet's area, which the wings and nose folds together may not exceed.

**Silhouette**:
A low-detail outline of a design: enough to show its rough shape, not enough to rebuild it.
_Avoid_: Thumbnail, preview

## Throwing and flying

**Throw**:
The angle, power and release height a plane is launched with, each rounded to fixed steps.
_Avoid_: Launch, shot

**Release height**:
How far above the hill-top the thrower's hand lets go of the plane, in whole centimetres from 50 to 220. Part of the throw, chosen by the player. Throws are fastest from the shoulder (140 cm), so height is a trade-off. Not the conditions' launch height, which is the hill-top's own height above the ground.
_Avoid_: Hand height, throw height

**Conditions**:
The environment a flight happens in, such as wind and launch height (the hill-top's height above the ground). v1 has one fixed calm set.
_Avoid_: Weather, environment

**Flight**:
What happens when a design is thrown in given conditions: its distance and flight path.
_Avoid_: Run, simulation result

**Flight path**:
The plane's position and pitch through a flight, sampled often enough to replay it.
_Avoid_: Trajectory, track

**Distance**:
How far a flight travels horizontally before touching down. It is the only measure of success.
_Avoid_: Score, points

**Attempt**:
One design thrown once, together with the distance it flew.
_Avoid_: Try, go, run

## Players and the leaderboard

**Player**:
Whoever plays in one browser, known by a random ID kept there. There are no accounts: a new browser, or cleared storage, is a new player.
_Avoid_: User, account

**Display name**:
The name shown beside a player's personal best on the leaderboard. Not unique; the player's ID is the identity.
_Avoid_: Username, handle

**Personal best**:
A player's longest attempt, kept in their browser. A player has at most one, so they appear on the leaderboard once. It is unsubmitted until a submission puts it on the leaderboard, or refused if the leaderboard turns it down for good. A refused personal best is never submitted again; only a new personal best can take its place.
_Avoid_: High score, record

**Submission**:
Sending a player's personal best to the leaderboard, which flies it again itself to confirm the distance.
_Avoid_: Upload, post

**Entry**:
A submitted personal best as the leaderboard holds it: one per player, with the distance the leaderboard flew it to. The personal best lives in the player's browser; the entry lives on the leaderboard.
_Avoid_: Score, row, record

**Entry ID**:
The random public ID the leaderboard gives an entry, used to name it in listings and replays. It is never the player's ID, nor derived from it, because the player's ID alone is enough to change their entry.
_Avoid_: Public player ID

**Leaderboard**:
Every player's entry, ordered by distance, shared by all players for all time.
_Avoid_: Board, high scores, rankings

**Rank**:
An entry's standing on the leaderboard: one more than the number of entries that flew further. Equal distances share a rank.
_Avoid_: Position, place

**Replay**:
An entry's flight path played back, with the plane drawn as its silhouette.

## Versions

**Simulation version**:
The identifier of the physics rules. It changes whenever any flight's result would change.
_Avoid_: Physics version, game version

**Rescore**:
Flying every personal best again under a new simulation version and replacing its distance, so the whole leaderboard is measured by the same physics. Nobody loses their personal best.
_Avoid_: Reset, wipe, migration

## Pages

**Fly**:
The page where a player throws their plane; the homepage.

**Hangar**:
The page where a player designs their plane.
_Avoid_: Editor, workshop
