# paper-plane

## Linting and formatting

- Oxlint (`oxlint.config.ts`, built from the `base`, `typeAware`, `vitest` and (web only) `react` layers of `@akli-dev/oxlint-config`, so shared rule changes go in that package; `oxlint-tsgolint` runs the type-aware rules) + Oxfmt (`.oxfmtrc.json`, defaults plus `sortImports`). Scripts: `lint` (fails on warnings), `lint:fix`, `format`, `check:format`, `typecheck`. CI gates on `lint`, `check:format` and `typecheck` at zero errors and zero warnings.
- Core's own restrictions live in `oxlint.config.ts`: no DOM, React or Node imports or globals, and no engine-dependent `Math` functions, `**` or `**=`. Core's tsconfig (no `DOM` lib, no `@types/node`) backs up the import and global bans. Together they keep the browser and Lambda simulating identical flights, so don't disable them in core's source. The `**` bans run through `oxlint-plugin-eslint`, the only JS plugin.
- Never format or hand-edit `packages/core/src/golden-flights.json`; `pnpm goldens` writes it.

## Agent skills

### Issue tracker

Issues and specs are tracked in this repo's GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
