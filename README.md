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
pnpm lint
pnpm check:format
pnpm typecheck    # both packages
pnpm test         # both packages
pnpm build        # both packages
```

CI runs all of these on every pull request to `main`.

## Releasing core

Only `@akli-dev/paper-plane` is released, through [Changesets](https://github.com/changesets/changesets), using the same workflow as akli-ui. A PR that changes core's published behaviour (anything under `packages/core/src`) needs a changeset:

```sh
pnpm changeset
```

1. Merging a PR with a changeset makes the `Release` workflow open or update a "Version Packages" PR.
2. Merging that PR publishes the new version to npm with trusted publishing (OIDC). No npm token is stored in this repo.

Core stays at the unreleased `0.0.0` placeholder until the first changeset, and the release script never publishes `0.0.0`. npm trusted publishing can only be configured on a package that already exists, so the first release is bootstrapped by hand:

1. Publish the first version manually: `cd packages/core && pnpm build && npm publish`, after bumping the version (or let the "Version Packages" PR bump it and publish locally from that commit).
2. On npmjs.com, add this repo's `release.yml` workflow as a trusted publisher for `@akli-dev/paper-plane`.

Every later release is automated.

See `.github/workflows/release.yml` and `.github/scripts/release-publish.sh`.

Once the leaderboard backend exists, release in this order: publish core, then deploy akli-infrastructure with the bumped pin (rescoring runs), then deploy the game.

## License

[MIT](./LICENSE)
