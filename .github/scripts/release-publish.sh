#!/usr/bin/env bash
# Invoked by .github/workflows/release.yml as changesets/action's
# `publish-script`, only when there are no pending changesets: on every push to
# main after the "Version Packages" PR is merged, and on every ordinary merge
# without a changeset. It must therefore be a no-op when the current version is
# already published.
#
# Ported from akli-ui. It calls `npm publish` rather than `changeset publish`,
# which would shell out to `pnpm publish`: npm trusted publishing (OIDC) is
# implemented in the npm CLI, and pnpm's support has had regressions
# (pnpm/pnpm#11513).
#
# Only core is published. web is private and never released.
set -euo pipefail

core_dir="packages/core"
package_name="$(node -p "require('./${core_dir}/package.json').name")"
current_version="$(node -p "require('./${core_dir}/package.json').version")"
# @changesets/cli's tag format for a package in a multi-package workspace.
release_tag="${package_name}@${current_version}"

# 0.0.0 is the placeholder published by hand to create the package on npm (see
# README), and is never released from CI or tagged. The first changeset bumps it.
if [ "${current_version}" = "0.0.0" ]; then
  echo "${package_name}@0.0.0 is the bootstrap placeholder; nothing to release."
  exit 0
fi

if npm view "${package_name}@${current_version}" version >/dev/null 2>&1; then
  echo "${package_name}@${current_version} is already published to npm."
else
  # Version floor matches package.json's engines.npm.
  npm install -g npm@12.0.2
  pnpm --filter "${package_name}" build
  (cd "${core_dir}" && npm publish)
fi

# Checked separately from the publish guard, so a run where `npm publish`
# succeeded but tagging failed still pushes the tag on retry.
if git ls-remote --exit-code --tags origin "refs/tags/${release_tag}" >/dev/null 2>&1; then
  echo "Tag ${release_tag} already exists on origin."
else
  pnpm exec changeset git-tag
  git push --follow-tags
fi
