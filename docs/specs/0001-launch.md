# Paper Plane v1 spec

This spec gathers every product and technical decision for Paper Plane v1 in one place, and ends in the ordered list of build tickets. It was written as [Spec: Paper Plane v1](https://github.com/vandelay87/paper-plane/issues/1); this file is now the current copy. If this spec and a closed ticket disagree, this spec is current. Domain vocabulary is defined under "Domain vocabulary" below.

Work spans three repos: the game and core live here, the backend and hosting in [akli-infrastructure](https://github.com/vandelay87/akli-infrastructure), and the app card in [personal-website](https://github.com/vandelay87/personal-website).

## Problem Statement

The personal website at akli.dev has an Apps page listing small standalone apps, but nothing that invites visitors to play, return, and compete with each other. The site owner wants a small, short-session browser game with a shared leaderboard, so scores can be compared with friends and other visitors. The game must work equally well on mobile and desktop, must be fair across devices, and must resist score cheating, since a leaderboard that trusts the browser is trivially gamed.

## Solution

**Paper Plane**: a design-then-throw game. The player shapes a paper plane from a single A4 sheet (wing outline, nose folds, elevator bend, wingtip folds), throws it from a hill-top with a pull-back-and-flick gesture, and watches it glide over flat ground. The score is horizontal distance. There is no control once the plane is in the air: the design and the throw are the whole skill.

Designing and throwing happen on separate pages. The homepage is **Fly**, where the player throws; the **Hangar** is where they shape their plane; and the **Leaderboard** has its own page. The game lives in its own repo and is served at `plane.akli.dev`, like the other apps. A single all-time leaderboard shows the best distance per player, with a silhouette of each plane and a replay of its flight. Scores cannot be faked: the browser submits the design and throw, and the server re-runs the deterministic flight simulation to compute the distance itself.

## User Stories

### Designing the plane

1. As a player, I want to shape my plane's wing by dragging control points on a top-down outline, so that I can create a plane that looks and flies the way I choose.
2. As a player, I want to edit one wing and have the other mirror it, so that my plane is always symmetric and I only do half the work.
3. As a player, I want control points to snap to a 1 mm grid, so that small adjustments are precise and repeatable.
4. As a player, I want to see how much of my A4 sheet is left, so that I understand the trade-off between wing size and other features.
5. As a player, I want to be prevented from exceeding the A4 paper budget, so that every plane competes on equal material.
6. As a player, I want to be told clearly why a design is invalid (over budget, self-intersecting, wing detached from the body), so that I can fix it.
7. As a player, I want to choose how many times to fold the nose (0 to 4), so that I can move weight forward the way real paper planes are tuned.
8. As a player, I want nose folds to use up paper from my A4 budget, so that a heavier nose is a genuine trade-off against wing area.
9. As a player, I want to set an elevator bend on the wing's trailing edge (−10° to +10°, in 1° steps), so that I can trim my plane's pitch.
10. As a player, I want to fold up the wingtips (0 to 20 mm, in 1 mm steps), so that I can trade a little span for efficiency.
11. As a player, I want the shape of my plane to genuinely change how it flies, so that design decisions matter and experimentation is rewarded.
12. As a player, I want many different shapes to be viable, so that there is no single obvious best plane and scores vary widely.
13. As a player, I want my current design saved automatically, so that a page refresh does not lose my work.
14. As a player, I want the design behind my personal best saved separately, with a way to load it back, so that I can return to my best plane after experimenting.

### Throwing

15. As a player, I want to throw by pressing, pulling back, and flicking forward, so that throwing feels like throwing a real paper plane.
16. As a player, I want the flick direction to set the throw angle and the flick speed to set the throw power, so that my throw reflects my gesture.
17. As a player, I want a short or accidental tap not to count as a throw, so that I do not waste attempts by mistake.
18. As a player, I want the throw to be measured the same way on any device, so that someone with a faster screen or mouse has no systematic advantage.
19. As a player, I want throw power to be capped so a firm flick reaches maximum on any device, so that physical speed differences between a thumb and a mouse do not decide the leaderboard.
20. As a player, I want the best throw to depend on my plane (a light plane thrown too hard stalls), so that throwing well is a skill and not just flicking as hard as possible.
21. As a player, I want exact angle and power numbers hidden, with only an arm animation and direction arrow shown, so that throwing takes human judgement.
22. As a player, I want no predicted flight path shown before throwing, so that the physics must be learned by playing.
23. As a keyboard user, I want to aim with the arrow keys and hold Space to wind up a power meter, releasing to throw, so that the game is fully playable without a pointer.
24. As a keyboard user, I want the keyboard throw to require comparable judgement to the flick, so that neither input method has an advantage.
25. As a player, I want unlimited throws, so that I can iterate quickly: tweak, throw, tweak.

### Flight

26. As a player, I want to watch my plane fly in a side view with the camera following it, so that I can see how my design behaves.
27. As a player, I want realistic gliding behaviour (swooping, stalling, diving), so that I can diagnose what to change in my design.
28. As a player, I want the throw to happen from a hill-top over flat open ground, so that flights last long enough (roughly 5 to 10 seconds for a good plane) for design differences to show.
29. As a player, I want distance markers along the ground, so that I can judge distance during the flight.
30. As a player, I want the same design and the same throw always to produce the same flight, so that results are fair and reproducible.
31. As a mobile player, I want the flight to look smooth and identical regardless of my screen's refresh rate, so that the experience is the same on every device.

### Results and progress

32. As a player, I want to see the distance of my last throw, so that I know how that attempt went.
33. As a player, I want to see my all-time personal best at all times, so that I always know what I am trying to beat.
34. As a player, I want to see my leaderboard rank once I have one, so that I know where I stand.
35. As a player, I want a new personal best to be submitted to the leaderboard automatically, so that I never forget to submit a great throw.
36. As a player, I want the game to stay fully playable when the leaderboard is unavailable or I am offline, so that a network problem does not stop me playing.

### Identity and names

37. As a player, I want to play without creating an account or logging in, so that I can start immediately.
38. As a player, I want to choose a display name the first time I submit a score, so that others can see who holds each entry.
39. As a player, I want to change my display name later, so that I am not stuck with my first choice.
40. As a player, I want to appear on the leaderboard once (with my best), so that one person cannot fill the board.
41. As a player, I want a clear message when a name is rejected (too short, too long, disallowed characters or words), so that I can pick an acceptable one.
42. As a player, I want names not to need to be unique, so that I can use the name I want.

### Leaderboard

43. As a visitor, I want to see the top 10 distances of all time, so that I know what a great throw looks like.
44. As a visitor, I want a "Show more" button that loads the next 10 entries, so that I can browse further down the board accessibly.
45. As a player outside the visible entries, I want my own entry and rank pinned on the board, so that I can always find myself.
46. As a visitor, I want each entry to show rank, name, distance, and a silhouette of the plane, so that I get a sense of the designs that work.
47. As a visitor, I want to watch a replay of any entry's flight, with the plane shown as a silhouette, so that I can see what a great flight looks like.
48. As a competitive player, I want the exact design and throw of other entries never to be exposed, so that top designs cannot be copied and the board keeps a wide variety of scores.
49. As a competitive player, I want every score on the board to have been computed by the server, so that I can trust that nobody faked their distance.
50. As a competitive player, I want excessive submissions rate-limited, so that the service cannot be flooded.

### Pages and navigation

68. As a new player, I want the homepage to be where I throw, with a default plane ready, so that I can play straight away and learn the game before designing.
69. As a player, I want designing my plane to happen on its own page (the Hangar), separate from throwing, so that each screen has room for its job, especially on a phone.
70. As a player on the Fly page, I want to see my current plane with an obvious way to edit it, so that I know the design is mine to change.
71. As a player in the Hangar, I want a clear "Fly it" action that takes me to throw, and to be told why if my plane cannot fly yet, so that switching between tweaking and throwing is one step.
72. As a visitor, I want the leaderboard on its own page, reachable from every page, so that I can browse it without the game in the way.
73. As a mobile player, I want every page to work in portrait, with the throw area using the full width, so that the game is comfortable on a phone.

### Versions and fairness over time

51. As a player with an old tab open after the game is updated, I want a clear "new version, please reload" message, so that I understand why my throw was not submitted.
52. As a player, I want my leaderboard entry kept, with its distance recomputed, when the physics is retuned, so that I do not lose my place to a game update.
53. As a player, I want every entry on the board computed under the same physics, so that the board compares like with like.

### Accessibility and devices

54. As a mobile player, I want a portrait layout with large touch targets (at least 44 px) for control points and buttons, so that designing on a phone is comfortable.
55. As a player, I want dragging on the game canvas not to scroll the page, so that design edits and throws are not interrupted.
56. As a keyboard user, I want to focus each control point with Tab and move it with the arrow keys (1 mm per press, 10 mm with Shift), so that I can design without a pointer.
57. As a screen-reader user, I want controls, results, and the leaderboard to have accessible names and announcements, so that I can follow the game state.
58. As a player, I want the game to follow the site's light and dark theme, so that it feels part of akli.dev.
59. As a player on a high-density screen, I want crisp rendering without excessive battery or performance cost, so that the game looks good and runs smoothly.

### Site owner

60. As the site owner, I want the game in its own repo, deployed to its own S3 bucket and subdomain like the other apps, so that it follows the existing app pattern.
61. As the site owner, I want the backend defined in akli-infrastructure alongside the other stacks, so that all infrastructure lives in one place.
62. As the site owner, I want the simulation to be a single shared package used by both the game and the server, so that the two can never compute different results.
63. As the site owner, I want CI to fail if a physics change alters any flight result without a simulation version bump, so that the physics can never change by accident.
64. As the site owner, I want all stored entries rescored automatically when the simulation version changes, so that there is no manual step to forget.
65. As the site owner, I want a way to remove or rename an entry by hand, so that I can moderate the board.
66. As the site owner, I want the flight conditions modelled as data (currently calm, no wind), so that conditions such as wind or daily challenges can be added later without changing the physics.
67. As the site owner, I want a Paper Plane card on the website's Apps page, so that visitors can find the game.

## Implementation Decisions

### Repos and responsibilities

- **paper-plane repo**: a pnpm workspace with two packages:
  - **core**, published to npm as `@akli-dev/paper-plane` and versioned with Changesets (the akli-ui workflow). Pure TypeScript with no DOM, React, or Node-specific dependencies, so it runs identically in the browser and in Lambda. It contains the simulation, design geometry and validation, the simulation version, and the shared submission and response types.
  - **web**, the game itself: React 19, TypeScript, Vite, and `@akli-dev/ui` for UI components and theming. It depends on core inside the workspace. It is built to static files and deployed to S3 via GitHub Actions with OIDC, following the existing app deploy workflow. It is not published to npm.
- **akli-infrastructure**:
  - Hosting for `plane.akli.dev`, following the existing per-app pattern: hardened private bucket, OIDC deploy role, ACM certificate, and an app site stack.
  - A new `PaperPlaneStack`: DynamoDB table, HTTP API, and Lambdas, modelled on `PokedexStack`.
  - `ApiStack` routes `api.akli.dev/paper-plane/*` to the new API.
  - The Lambdas depend on `@akli-dev/paper-plane` pinned to an exact version.
- **personal-website**: only an app card on the Apps page (app link entry, image, and Apps list entry). The game does not live in the website.

### Naming

The public subdomain is `plane.akli.dev`. Everything else uses `paper-plane`: the repo, the `PaperPlaneStack` stack, the `/paper-plane` API path, and the `@akli-dev/paper-plane` npm package.

### Domain vocabulary

- **Design**: everything the player builds. It holds the half-wing control points in integer millimetres within A4 coordinates (210 × 297 mm), the nose fold count (0–4), the elevator bend in whole degrees (−10 to +10), and the wingtip fold in whole millimetres (0–20). It is all small integers, so it is exact to store and replay.
- **Throw**: the rounded angle (0.5° steps, clamped to −30° to +60°), power (1% steps, 0–100%), and release height (whole centimetres above the hill-top, 50–220).
- **Release height**: how high above the hill-top the hand lets go of the plane. It is part of the throw, chosen by the player, and is distinct from the conditions' launch height, which is the hill-top's own height above the ground.
- **Conditions**: the environment for a flight (wind and launch height). v1 uses one fixed calm set.
- **Flight**: the result of simulating a design, a throw, and conditions. It holds the distance and a sampled flight path.
- **Flight path**: position and pitch sampled at about 30 Hz, used for replays.
- **Silhouette**: a low-detail outline of a design, enough to show its rough shape but not to reproduce it exactly.
- **Player**: identified by a random ID generated in the browser and stored in `localStorage`, plus a display name. There are no accounts.
- **Entry**: a player's single best submission on the leaderboard.
- **Entry ID**: a random public ID for an entry, used by the read endpoints. It is never the player ID nor derived from it.
- **Simulation version**: a version identifier exported by core. It changes whenever any flight result changes.

### Core public interface

- **`validateDesign(design)`** returns valid, or a list of reasons. The rules are:
  - wing area plus paper used by nose folds within the A4 budget
  - no self-intersection
  - the wing attached to the body
  - every value within its allowed range
- **`simulateFlight(design, throw, conditions)`** returns a flight. The run ends when the plane touches the ground, and the score is the horizontal distance from the launch point.
- **Silhouette derivation** from a design, so the server produces it and the browser never needs the raw design of other players.
- Geometry and aerodynamics helpers are internal and not exported.

### Physics model

- A 2D side view of a rigid glider. The state is position, velocity, pitch, and angular velocity.
- The forces are gravity, lift perpendicular to the air-relative velocity, and drag opposite it, each scaled by speed squared and wing area.
- The lift coefficient grows with angle of attack and collapses past a stall angle. Drag is base drag plus induced drag, which falls as aspect ratio rises.
- Pitch torque comes from the offset between the centre of gravity and the centre of pressure, plus elevator trim, plus pitch damping. Stability, diving, stalling, and swooping all emerge from this model.
- Design mapping:
  - **Wing polygon**: gives area (shoelace formula), span, aspect ratio, sweep, and centre of pressure.
  - **Nose folds**: move the centre of gravity forward, add nose mass, and consume paper.
  - **Elevator bend**: sets the trim torque.
  - **Wingtip folds**: reduce span and induced drag.
- **Release height**: the plane starts at the launch height plus the release height. Throw speed peaks at shoulder height (140 cm) and falls off towards a crouched or overhead release, so height is a trade-off and not free distance.
- Integration uses semi-implicit Euler at a fixed 120 Hz timestep, separate from the render rate.
- **Determinism**: only basic floating-point operations and core's own trigonometry implementations. Built-in `Math.sin`, `Math.cos`, and `Math.atan2` are not used, because they are not guaranteed to match across JavaScript engines. The browser and Lambda therefore produce bit-identical flights.
- **Tuning**: constants are tuned for feel rather than real-world magnitudes. A decent design should glide for roughly 5 to 10 seconds. The relationships stay physically correct.

### Throw input (web)

- **Pointer**:
  - Unified Pointer Events cover mouse, touch, and pen, with `touch-action: none` on the canvas.
  - The gesture is press, then a pull-back wind-up past a minimum distance (shorter gestures are not a throw), then a forward flick, then release.
  - Velocity is computed from event timestamps over roughly the last 60 ms before release, using coalesced events and a best-fit line rather than the last two samples. This makes the result independent of input sample rate and display refresh rate.
  - Power is capped so a firm flick reaches 100% on any device.
  - During the wind-up the hand follows the pointer's vertical movement from the press, at the on-screen world scale, clamped to its 50–220 cm reach. The release height is the hand's height when the flick begins (where the pointer last turned forward), so the flick's own direction never moves it. Between throws the hand rests where it last let go, at shoulder height (140 cm) to begin with.
  - Flick-to-throw is a pure function from timestamped samples to a rounded throw, or "not a throw".
- **Keyboard**: the arrow keys aim, W and S raise and lower the hand, and holding Space charges a power meter. Releasing throws.
- **Display**: exact values are never displayed. A thrower stands on the hill-top, shoulder at 140 cm, holding the plane in their hand at the release height.

### Pages and navigation (web)

- Three routes, each a page with its own document title. Focus moves to the page heading on navigation.
  - **Fly** (`/`, the homepage): the hill-top canvas and throw, the last throw and personal best, and later the player's rank. A plane card shows the current design's silhouette with an "Edit plane" link to the Hangar. After a throw, a quiet "Tweak your plane?" prompt beside the distance also links there.
  - **Hangar** (`/hangar`): the wing outline editor, fold controls, paper budget, validation messages, and loading the personal-best design. The main action is "Fly it", which goes to Fly. It is disabled while the design is invalid, and the reasons are shown.
  - **Leaderboard** (`/leaderboard`): the top entries, "Show more", the pinned player row, and replays.
- The header has Fly, Hangar and Leaderboard links on every page, with the current page marked (`aria-current="page"`).
- The current design autosaves, so moving between pages never loses work. An invalid saved design is never thrown: Fly says why and links to the Hangar instead.
- Mobile layout: on a portrait phone, the Fly page's plane card is a compact full-width strip below the game (a small silhouette and an "Edit plane" button), so the canvas is the first thing seen and keeps the full width for throwing. On wide screens the card sits beside the canvas.
- Deep links work because the site's CloudFront distribution serves `index.html` for unknown paths.

### Rendering (web)

- A plain canvas renderer class, mounted by React and driven by `requestAnimationFrame`. It is given flights or flight paths to draw and holds no game logic.
- Paper-craft style, drawn entirely in code with no image assets: a hill-top launch, flat ground with distance markers, and a camera that follows the plane. It follows the site's `data-theme` light and dark modes.
- Canvas resolution scales by device pixel ratio, capped at 2×.
- The layout is portrait-first on mobile and works at any aspect ratio.

### Leaderboard API contract (`api.akli.dev/paper-plane`)

- **Submit**: takes the player ID, display name, design, throw, and the client's simulation version.
  - The server rejects a mismatched simulation version with a distinct "please reload" error.
  - It validates the design and the name, then runs `simulateFlight` itself under the current calm conditions.
  - It stores the result only if it beats the player's stored best. The response reports the server-computed distance, whether it was a new best, and the player's rank.
  - Rate-limited per player ID and per IP.
- **Rename**: changes a player's display name, under the same name rules.
- **List**: the top entries ordered by distance, 10 per page, with cursor-based pagination. Each entry carries its entry ID, rank, display name, distance, and silhouette.
- **Player entry**: a given player's entry ID, entry and rank, for the pinned row.
- **Replay**: an entry's flight path and silhouette, looked up by entry ID.
- **No raw design**: the raw design and throw of an entry are never returned by any read endpoint. They are stored server-side only.
- **No player IDs**: no read endpoint returns a player ID, not even inside a pagination cursor, because the player ID alone is enough to rename an entry.

### Data model

- One entry per player: player ID, entry ID, display name, the stored design and throw (private), distance, simulation version, and timestamps.
- Ordering by distance supports the top-N list, paginated listing, and rank lookup.
- The flight path for replays is either stored with the entry or recomputed on demand. Both are valid because the simulation is deterministic, and the choice is left to implementation.

### Display names

- 3 to 16 characters after trimming. Letters, numbers, spaces, hyphens, and underscores only.
- Checked against a server-side profanity block list.
- Not unique, since the player ID is the identity.
- The site owner can delete or rename an entry by hand, for example through a small admin script or a direct table edit. No admin UI is built.

### Simulation versioning and rescoring

- The game sends its simulation version with every submission. The server accepts only its own pinned version.
- A CDK Trigger runs a rescore Lambda during `cdk deploy` whenever the pinned core version changes. It re-runs every stored entry's design and throw under the new physics, rewrites the distances, and recomputes ordering. It is idempotent.
- **Release order**: publish core, then deploy akli-infrastructure with the bumped pin (rescoring runs), then deploy the game. Stale clients briefly get "please reload". This order is documented in both repos.

### Local persistence (web)

- `localStorage` holds the player ID, the display name, the current design (saved automatically), the personal-best design, the personal-best distance, and the personal best's submission state: unsubmitted, submitted or refused.
- An unsubmitted personal best (its submission failed, was put off, or predates the leaderboard) is submitted on the next load.
- A refused personal best (the leaderboard turned it down for good, such as a 4xx other than an invalid name) is never submitted again; a new personal best replaces it.

## Testing Decisions

### What makes a good test here

Tests exercise each module only through its public interface and assert on externally visible behaviour: returned values, HTTP responses, and what the user sees and can do. They do not assert on internal helpers, intermediate physics values, or component internals, so the physics model and UI can be refactored freely. Tests follow the existing conventions: Vitest and Testing Library in the frontend repos, Jest in akli-infrastructure, and `vitest-axe` for accessibility.

### Seams

1. **Core public interface** (primary seam): `validateDesign` and `simulateFlight`.
   - **Validation**: budget, self-intersection, attachment, and range rules, including nose folds consuming paper.
   - **Behaviour**: nose-heavy designs dive, tail-heavy designs stall or loop, elevator trim changes pitch behaviour, longer and thinner wings glide further at equal area, wingtip folds trade span for efficiency, and over-hard throws stall light planes.
   - **Determinism**: repeated runs of the same input produce identical output.
   - **Golden flight tests**: a fixed set of designs and throws with exact expected distances and flight paths, checked into the repo. Any change in output fails CI unless the simulation version was also bumped.
2. **Submission and rescore Lambda handlers**: API Gateway event in, HTTP response out, with DynamoDB mocked via `aws-sdk-client-mock`. They cover:
   - version mismatch
   - invalid design and invalid name
   - server-computed distance, ignoring any client-claimed score
   - writes on a new best only
   - pagination and rank
   - replay responses that never contain the raw design
   - rate limiting
   - rescore idempotency

   Prior art: `pokedex-handler.test.ts` and the other handler tests in akli-infrastructure.

3. **CDK stack assertions** for `PaperPlaneStack`, the site stack wiring, and the `ApiStack` route. Prior art: `pokedex-stack.test.ts` and `app-site-stack.test.ts`.
4. **Flick-to-throw function** (new seam in web):
   - The same physical flick sampled at 60, 120, and 240 Hz and at mouse rates yields the same throw.
   - Power caps at 100%.
   - Short gestures are not a throw.
   - Outputs are rounded to the defined steps.
5. **Web app via React Testing Library**, with the leaderboard API mocked at the fetch layer. It covers:
   - navigation between Fly, Hangar and Leaderboard, the Fly page's plane card, "Fly it", and the invalid-design guard
   - keyboard design editing and the paper budget readout
   - validation messages
   - the keyboard throw
   - the last throw and personal best readout
   - automatic submission on a new personal best
   - name entry and rejection messages
   - leaderboard top 10, "Show more", and the pinned player row
   - the "please reload" message
   - offline and unavailable leaderboard behaviour
   - `vitest-axe` checks

   Prior art: the page and component tests in pokedex and personal-website. The canvas renderer is only smoke-tested to confirm it mounts, since it draws flight paths it is given.

## Out of Scope

- Daily leaderboards and daily seeded conditions (wind, updrafts). Conditions are modelled as data so they can be added later.
- Wind or any non-calm conditions in v1.
- 3D simulation, roll, yaw, and dihedral.
- In-flight controls of any kind.
- Freeform drawing of the plane shape, and adding or removing control points.
- Paperclips or any added weights. Only real paper-folding techniques are modelled.
- Sharing or copying exact designs, and exposing raw designs through the API.
- User accounts, login, and cross-device identity. Clearing browser storage starts a new player.
- Multiple saved design slots beyond the current design and the personal-best design.
- Sound and music.
- An admin UI for moderation.
- Trajectory prediction or aim assist.
- Automating the akli-infrastructure version bump when core is published.

## Further Notes

- The flick gesture's feel is the riskiest unknown. A throwaway prototype of the flick should come before the real throw implementation.
- Physics constants will need significant tuning early on. The golden flight tests, simulation versioning, and automatic rescoring exist so that tuning after launch is safe and routine.
- Publishing core publicly on npm is acceptable. Its code ships in the browser bundle anyway, and leaderboard integrity comes from server-side re-simulation, not from hiding the physics.
- No score is ever trusted from the client. The server computes the distance from the design and the throw.
- Work spans three repos. The game and core tickets belong in paper-plane, the infrastructure tickets in akli-infrastructure (linking back to this spec), and the app card in personal-website, done once the game is live.

## Build tickets

Each ticket is a vertical slice that ends in something verifiable. They are tracked as sub-issues of [#1](https://github.com/vandelay87/paper-plane/issues/1) with native blocking edges, and are built in this order, each blocked by the tickets noted. Ticket 6 is human-only (HITL); the rest are ready for an agent.

| #   | Ticket                                                                                                                                                                                                                       | Repo                             | Blocked by |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ---------- |
| 1   | [Workspace scaffold with CI and core release pipeline](https://github.com/vandelay87/paper-plane/issues/2)                                                                                                                   | paper-plane                      | Nothing    |
| 2   | [Deterministic glider simulation (simulateFlight)](https://github.com/vandelay87/paper-plane/issues/3)                                                                                                                       | paper-plane                      | 1          |
| 3   | [Golden flight tests and simulation-version guard](https://github.com/vandelay87/paper-plane/issues/4)                                                                                                                       | paper-plane                      | 2          |
| 4   | [Design validation and silhouette](https://github.com/vandelay87/paper-plane/issues/5)                                                                                                                                       | paper-plane                      | 1          |
| 5   | [Throw a default plane with the keyboard and watch it fly](https://github.com/vandelay87/paper-plane/issues/6)                                                                                                               | paper-plane                      | 2          |
| 6   | [Prototype: flick throw gesture feel](https://github.com/vandelay87/paper-plane/issues/7)                                                                                                                                    | paper-plane                      | 5          |
| 7   | [Pointer flick throw](https://github.com/vandelay87/paper-plane/issues/8)                                                                                                                                                    | paper-plane                      | 5, 6       |
| 8   | [Wing outline editor with paper budget](https://github.com/vandelay87/paper-plane/issues/9)                                                                                                                                  | paper-plane                      | 4, 5       |
| 9   | [Nose folds, elevator bend and wingtip folds](https://github.com/vandelay87/paper-plane/issues/10)                                                                                                                           | paper-plane                      | 8          |
| 10  | [Player ID, autosaved design and personal best](https://github.com/vandelay87/paper-plane/issues/11)                                                                                                                         | paper-plane                      | 9          |
| 11  | [Hosting for plane.akli.dev](https://github.com/vandelay87/akli-infrastructure/issues/284)                                                                                                                                   | akli-infrastructure              | 1          |
| 12  | [Deploy the game to plane.akli.dev](https://github.com/vandelay87/paper-plane/issues/12)                                                                                                                                     | paper-plane                      | 11         |
| 13  | [Leaderboard submit, rename and player entry](https://github.com/vandelay87/akli-infrastructure/issues/285)                                                                                                                  | akli-infrastructure              | 3, 4       |
| 14  | [Leaderboard list and replay endpoints](https://github.com/vandelay87/akli-infrastructure/issues/286)                                                                                                                        | akli-infrastructure              | 13         |
| 15  | [Submission rate limiting](https://github.com/vandelay87/akli-infrastructure/issues/287)                                                                                                                                     | akli-infrastructure              | 13         |
| 16  | [Automatic rescoring on simulation version change](https://github.com/vandelay87/akli-infrastructure/issues/288)                                                                                                             | akli-infrastructure              | 13         |
| 17  | [Owner moderation script](https://github.com/vandelay87/akli-infrastructure/issues/289)                                                                                                                                      | akli-infrastructure              | 13         |
| 18  | [Separate Fly, Hangar and Leaderboard pages](https://github.com/vandelay87/paper-plane/issues/31)                                                                                                                            | paper-plane                      | 10         |
| 19  | [Submit personal bests and manage display name](https://github.com/vandelay87/paper-plane/issues/13)                                                                                                                         | paper-plane                      | 10, 13, 18 |
| 20  | [Submit unsubmitted personal bests on load](https://github.com/vandelay87/paper-plane/issues/35)                                                                                                                             | paper-plane                      | 19         |
| 21  | [Leaderboard page with Show more and pinned player row](https://github.com/vandelay87/paper-plane/issues/14)                                                                                                                 | paper-plane                      | 14, 18, 19 |
| 22  | [Release height: throw the plane from your hand, not the grass](https://github.com/vandelay87/paper-plane/issues/39), server half in [akli-infrastructure#293](https://github.com/vandelay87/akli-infrastructure/issues/293) | paper-plane, akli-infrastructure | 3, 7, 13   |
| 23  | [Watch a replay of any leaderboard entry](https://github.com/vandelay87/paper-plane/issues/15)                                                                                                                               | paper-plane                      | 21, 22     |
| 24  | [Add Paper Plane card to the Apps page](https://github.com/vandelay87/personal-website/issues/495)                                                                                                                           | personal-website                 | 12, 23     |
| 25  | [Favicons for plane.akli.dev](https://github.com/vandelay87/paper-plane/issues/44)                                                                                                                                           | paper-plane                      | 12         |
| 26  | [Display name and personal best in one row above the throw area](https://github.com/vandelay87/paper-plane/issues/51)                                                                                                        | paper-plane                      | 19         |

Release order once the backend exists: publish core, then deploy akli-infrastructure with the bumped pin (rescoring runs), then deploy the game.
