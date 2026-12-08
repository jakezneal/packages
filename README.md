# 📦 Packages

This is a monorepo of my most commonly used front-end config and tooling, published to npm under the `@jakezneal` scope.

## What's inside?

- 🪄 [Hola](packages/hola/README.md) ([`@jakezneal/hola`](https://www.npmjs.com/package/@jakezneal/hola)) — CLI that scaffolds Vue and React components with spec and Storybook story files
- 🖌️ [Primer](packages/primer/README.md) ([`@jakezneal/primer`](https://www.npmjs.com/package/@jakezneal/primer)) — CLI and library that prime a codebase with AI agent instructions and skills
- 🧰 [CLI Kit](packages/cli-kit/README.md) ([`@jakezneal/cli-kit`](https://www.npmjs.com/package/@jakezneal/cli-kit)) — Prompt and `package.json` helpers shared by the CLIs
- 🅿️ [Prettier Config](packages/prettier-config/README.md) ([`@jakezneal/prettier-config`](https://www.npmjs.com/package/@jakezneal/prettier-config)) — Shared Prettier config
- ❌ [ESLint Config (Basic)](packages/eslint-config-basic/README.md) ([`@jakezneal/eslint-config-basic`](https://www.npmjs.com/package/@jakezneal/eslint-config-basic)) — Base flat ESLint config for TypeScript projects
- ❌ [ESLint Config (Vue)](packages/eslint-config-vue/README.md) ([`@jakezneal/eslint-config-vue`](https://www.npmjs.com/package/@jakezneal/eslint-config-vue)) — Flat ESLint config for Vue projects with TypeScript, built on the basic config, with accessibility rules
- ❌ [ESLint Config](packages/eslint-config/README.md) ([`@jakezneal/eslint-config`](https://www.npmjs.com/package/@jakezneal/eslint-config)) — Re-exports the Vue ESLint config
- 🐂 [Oxlint Config](packages/oxlint-config/README.md) ([`@jakezneal/oxlint-config`](https://www.npmjs.com/package/@jakezneal/oxlint-config)) — Shared oxlint config for TypeScript projects
- 🧪 [Vue Test Utils](packages/vue-test-utils/README.md) ([`@jakezneal/vue-test-utils`](https://www.npmjs.com/package/@jakezneal/vue-test-utils)) — Helpers for setting up Vue Test Utils and finding elements by test ID

Every package needs Node.js 22.13.0 or later.

## Powered by

- 🧰 [pnpm](https://pnpm.io/workspaces) 12.26.0 — Package manager, with workspaces
- 🏎 [Turborepo](https://turborepo.dev) — High-performance build system for monorepos
- 🛠 [tsdown](https://tsdown.dev) — Library bundler powered by Rolldown. It builds every package, ESM-only
- 🦋 [Changesets](https://github.com/changesets/changesets) — Versioning, changelogs and publishing
- 👷 [GitHub Actions](https://docs.github.com/en/actions) — CI on pull requests and pushes to `main`, and the release workflow

## Getting started

You'll need:

- [Node.js](https://nodejs.org) 22.22.2 or later. CI uses the version in `.node-version`.
- [pnpm](https://pnpm.io/installation) 12.26.0, installed globally. pnpm doesn't switch versions for this repository, and with any other version `pnpm install` and `pnpm -F` fail with `ERR_PNPM_UNSUPPORTED_ENGINE`.

Then install the dependencies:

```sh
pnpm install --frozen-lockfile
```

## Development

| Command              | What it does                                                                     |
| -------------------- | -------------------------------------------------------------------------------- |
| `pnpm run build`     | Builds every package with Turborepo, in dependency order                         |
| `pnpm run typecheck` | Type-checks every package and the package generator                              |
| `pnpm run check`     | Checks formatting with Prettier, then lints with oxlint and fails on any warning |
| `pnpm run test`      | Runs every package's Vitest tests with Turborepo                                 |

[CI](.github/workflows/ci.yml) runs the same install, build, type check, check and tests on pull requests and pushes to `main`, and before every release. It also checks that `pnpm-lock.yaml` is a single YAML document, and that Hola runs from source.

### Running Hola from source

```sh
pnpm -F @jakezneal/hola run play -- --help
```

This runs Hola's TypeScript source through jiti, with no build step, and prints its usage.

### Adding a package

```sh
pnpm run make:package <name>
```

This copies `scripts/make-package/stubs` to `packages/<name>` as `@jakezneal/<name>`. Names use lower-case letters, numbers and hyphens, and start with a letter or number. It then prints a checklist of next steps, including adding the package to this README.

## Releasing

Versions and changelogs come from [Changesets](https://github.com/changesets/changesets), and the [Release workflow](.github/workflows/release.yml) publishes to npm.

1. Add a changeset to any change that alters what a published package ships. Run `pnpm run changeset`, choose the packages and bump types, write a summary, and commit the new file in `.changeset/` with the change. It records the release but doesn't bump any versions. Changes to docs, CI or root tooling don't need one.
2. When changesets reach `main`, the Release workflow runs CI, then opens or updates a "Version Packages" pull request. It bumps the versions, updates each package's `CHANGELOG.md` and removes the changesets.
3. If that pull request bumps Hola, check out its branch just before merging, run `pnpm -F @jakezneal/hola run version`, then commit and push the result, so Hola's README shows the new version.
4. Merge the "Version Packages" pull request. The Release workflow builds the packages and publishes the new versions to npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers/), so no npm token is stored, and each version gets provenance.

A new package's first version is published by hand. Once it's on npm, it needs its own trusted publisher before the Release workflow can publish it.

## Contributing

Rules for contributors and coding agents are in [AGENTS.md](AGENTS.md).

## Licence

[MIT](LICENSE)
