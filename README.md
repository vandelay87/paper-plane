# paper-plane

Paper Plane, a design-then-throw browser game at [plane.akli.dev](https://plane.akli.dev). The v1 spec is [docs/specs/0001-launch.md](./docs/specs/0001-launch.md).

## Packages

This is a pnpm workspace with two packages:

- **`packages/core`**: published to npm as [`@akli-dev/paper-plane`](https://www.npmjs.com/package/@akli-dev/paper-plane). Pure TypeScript with no DOM, React or Node-specific dependencies, so it runs identically in the browser and in the leaderboard Lambdas. Its tsconfig (no `DOM` lib, no `@types/node`) and the lint rules both enforce this.
- **`packages/web`**: the game, built with React 19, Vite and [`@akli-dev/ui`](https://github.com/vandelay87/akli-ui). It is private and never published.

`web` depends on core through the workspace (`workspace:^`). It resolves core's TypeScript source through the `paper-plane-source` export condition, so the dev server, tests and typecheck never need core built first.

## Development

```sh
pnpm install
pnpm dev          # web dev server
pnpm lint         # Oxlint, type-aware rules included, failing on warnings
pnpm lint:fix     # Oxlint with fixes
pnpm format       # Oxfmt, writing changes
pnpm check:format # Oxfmt in check mode
pnpm typecheck    # both packages and the root config
pnpm test         # both packages
pnpm build        # both packages
```

CI runs `lint`, `check:format`, `typecheck`, `test` and `build` on every pull request to `main`. Lint must pass with zero errors and zero warnings.

Linting uses [Oxlint](https://oxc.rs/docs/guide/usage/linter) (`oxlint.config.ts`, built from the layers in [`@akli-dev/oxlint-config`](https://github.com/vandelay87/oxlint-config)) and formatting uses [Oxfmt](https://oxc.rs/docs/guide/usage/formatter) (`.oxfmtrc.json`). The repo recommends the Oxc VS Code extension, which formats and applies lint fixes on save.

## Retuning the physics

The leaderboard server re-runs `simulateFlight` to score every submission, so the physics must never change by accident. `SIMULATION_VERSION` (in `packages/core/src/index.ts`) names the physics, and a set of golden flights pins them: `packages/core/src/golden-flights.test.ts` lists the golden designs and throws, and `packages/core/src/golden-flights.json` holds the exact distance and flight path each one produced, recorded under the version they were recorded with.

The golden test fails when:

- a flight comes out differently while `SIMULATION_VERSION` is unchanged. Any change to a physics constant, the airframe or the integrator does this.
- the recorded goldens belong to an older `SIMULATION_VERSION`.

To change the physics on purpose:

1. Make the change.
2. Bump `SIMULATION_VERSION` by one, and update the version asserted in `packages/core/src/index.test.ts`.
3. Run `pnpm goldens` to re-record every golden flight under the new version. It refuses to re-record a flight whose input is unchanged while the version is unchanged.
4. Review the diff of `golden-flights.json` (one sample per line), and add a changeset, since the scores change.

Adding or editing a golden input needs no version bump: run `pnpm goldens` and it records just that flight's new result. Existing flights must still match.

## Releasing core

Only `@akli-dev/paper-plane` is released, through [Changesets](https://github.com/changesets/changesets), using the same workflow as akli-ui. A PR that changes core's published behaviour (anything under `packages/core/src`) needs a changeset:

```sh
pnpm changeset
```

1. Merging a PR with a changeset makes the `Release` workflow open or update a "Version Packages" PR.
2. Merging that PR publishes the new version to npm with trusted publishing (OIDC). No npm token is stored in this repo.

There is no manual step. The trusted publisher on npmjs.com is this repo's `release.yml` workflow, with "Allow npm publish" on and "Allow npm dist-tag" off.

See `.github/workflows/release.yml` and `.github/scripts/release-publish.sh`.

### Release order

The leaderboard server only accepts submissions made under its own pinned core version, so a physics change ships in this order:

1. Publish core (the steps above).
2. Bump the `@akli-dev/paper-plane` pin in [akli-infrastructure](https://github.com/vandelay87/akli-infrastructure) and deploy it. Deploying rescores every leaderboard entry under the new physics (see its README, "Paper Plane releases").
3. Deploy the game.

Between steps 2 and 3, players on the old game get "please reload" when they submit. Their personal best stays unsubmitted and is sent again on the next load. How the rescore works, and its limits, is in that README.

## License

[MIT](./LICENSE)
