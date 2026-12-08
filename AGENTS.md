## Codebase

### Purpose

A pnpm and Turborepo monorepo of small, reusable front-end tooling packages, published to npm under the `@jakezneal` scope. The packages are shared lint, format and test configuration, plus the Hola scaffolding CLI.

### Packages

Each package lives in `packages/<name>` with its own `package.json`. Built packages also have `src/`, `dist/` build output and a `tsconfig.json` that extends the root `tsconfig.base.json`.

- `@jakezneal/hola` (`packages/hola`, tsdown): CLI with the `init`, `make:component` and `config` commands. It reads a `.hola.config.*` file and scaffolds Vue or React components with spec and Storybook story files. Binary name: `hola`.
- `@jakezneal/primer` (`packages/primer`, tsdown): CLI and library that prime a codebase with AI agent instructions. It renders `AGENTS.md` and `CLAUDE.md` from its bundled templates, using values detected from `package.json`, `go.mod`, `*.tf` files and other root files, and passed in by flags, `--context` or prompts, and can copy bundled skills into `.claude/skills/`, pre-selecting the ones that suit the detected rule sets. Binary name: `primer`. The library entry is `prime()`.
- `@jakezneal/cli-kit` (`packages/cli-kit`, tsdown): prompt wrappers (`select`, `multiselect`, `confirm`, `text`, `promptScope`) and `package.json` readers shared by Hola and Primer.
- `@jakezneal/eslint-config` (`packages/eslint-config`, tsdown): re-exports the Vue ESLint config until it is archived.
- `@jakezneal/eslint-config-basic` (`packages/eslint-config-basic`, tsdown): base flat ESLint config for TypeScript files only, an array export that includes typescript-eslint's recommended rules plus the enum, `any`, exported return type and `func-style` rules.
- `@jakezneal/eslint-config-vue` (`packages/eslint-config-vue`, tsdown): Vue and accessibility ESLint rules built on the basic config, TypeScript only, an array export.
- `@jakezneal/oxlint-config` (`packages/oxlint-config`, tsdown): shared oxlint config for TypeScript files, with `.` and `./plugin` exports. It carries the rules from `eslint-config-basic` that oxlint has, plus `jakezneal/no-enum` from its own JS plugin.
- `@jakezneal/prettier-config` (`packages/prettier-config`, tsdown): shared Prettier options.
- `@jakezneal/vue-test-utils` (`packages/vue-test-utils`, tsdown): Vue Test Utils helpers, with `directives/*` and `wrapper-plugins/*` subpath exports.

### Layout

```text
packages/
  hola/
    src/commands/            init, config, make-component, generate-readme
    src/commands/make-component/frameworks/{vue,react}/templates/
  primer/
    src/                     cli.ts is the bin, index.ts the library entry, templates.ts must stay directly in src/
    templates/               AGENTS.md.tmpl and CLAUDE.md.tmpl, plus skills/<name>/SKILL.md (copied byte for byte)
    test/fixtures/           fixture templates and skills for the tests
  cli-kit/  eslint-config*/  oxlint-config/  prettier-config/  vue-test-utils/
  <name>/test/               Vitest tests, outside `src/` so they are never built or published
tsconfig.base.json           shared compiler options, extended by every tsconfig
oxlint.config.ts             root lint config, extends the built @jakezneal/oxlint-config
tsconfig.json                type-checks oxlint.config.ts only
.vscode/extensions.json      recommends the oxc extension for editor linting
scripts/make-package/        generator behind `pnpm run make:package`
.changeset/                  Changesets config and pending changesets
.github/                     CI and release workflows and Dependabot config
```

### Toolchain

- pnpm workspaces. pnpm 12.26.0 is pinned in `packageManager` and `engines.pnpm`, and both GitHub workflows (`ci.yml` and `release.yml`) use it too. pnpm does not switch versions automatically (`pmOnFail: ignore` in `pnpm-workspace.yaml`), which keeps `pnpm-lock.yaml` a single document so Dependabot alerts keep working. Install the pinned version globally. On any other version, `pnpm install` and filtered or recursive commands (`pnpm -F …`, `pnpm -r …`) fail with `ERR_PNPM_UNSUPPORTED_ENGINE`, while root `pnpm run …` and `pnpm exec …` still work.
- `pnpm-workspace.yaml` grants tsdown's skill (`permissions.tsdown.skills`) and lists the folders pnpm links skills into (`skills.dirs`: `.agent`, `.agents`, `.claude` and `.github`, each under `skills`). Those folders hold symlinks into `node_modules`, so tools that write skills must never write through them.
- Dependency build scripts are blocked: `pnpm-workspace.yaml` has no `allowBuilds` entries, and no dependency needs a build script.
- Shared devDependencies (`@types/node`, `eslint`, `jiti`, `oxlint`, `prettier`, `tsdown`, `typescript` and `vitest`) take their range from the `catalog` in `pnpm-workspace.yaml`. The packages and the `make:package` stub list them as `catalog:`, and `pnpm pack` writes the real range into the tarball. Peer ranges stay literal.
- Node `>=22.22.2` to develop: tsdown needs 22.18, and jsdom 31 and @vue/test-utils 2.6 (through nopt 10) need 22.22.2. Published packages declare `>=22.13.0`. `.node-version` sets Node 26, which both workflows read.
- CI: `.github/workflows/ci.yml` runs on pull requests, on pushes to `main` and inside `release.yml`, whose release job needs it, so nothing is versioned or published unless it passes. It runs the frozen install, a check that `pnpm-lock.yaml` is one YAML document, `pnpm run build`, `pnpm run typecheck`, `pnpm run check`, `pnpm run test` and Hola's `--help`.
- `turbo.json` defines `build`, `typecheck`, `lint` and `test`. `build`, `typecheck` and `test` depend on `^build`, and `lint` depends on the build of `@jakezneal/oxlint-config`, which the root `oxlint.config.ts` imports.
- Tests use Vitest 5, a devDependency of each package that has tests (every package except `prettier-config`), with a `test` script of `vitest run`. Each package's `vitest.config.ts` limits the run to `test/**/*.test.ts`. Tests live in `packages/<name>/test/`, outside `src/`, so tsdown never builds or publishes them. Each tsconfig includes `test` and `vitest.config.ts`, so `pnpm run typecheck` and `pnpm run check` cover them like source. `vue-test-utils` runs in jsdom and the other packages in Node. Import `describe`, `test` and `expect` from `vitest` instead of using globals.
- Strict TypeScript, with a separate `tsconfig.json` per package. Each package with source has `typecheck` and `lint` scripts. The root `typecheck` script also checks `scripts/make-package` and, through the root `tsconfig.json`, `oxlint.config.ts`, building `@jakezneal/oxlint-config` first because the config imports its types.
- oxlint lints the repository. The root `oxlint.config.ts` extends the built `@jakezneal/oxlint-config`, and each package's `lint` script is `oxlint --deny-warnings`, which finds that config by walking up from the package folder. The root `lint` script also lints `scripts`, `oxlint.config.ts` and `.prettierrc.mjs`. The config ignores `dist` and turns `no-console` off for `packages/hola/src/**` and `scripts/**`. The root `package.json` has `"type": "module"` so Node loads `oxlint.config.ts` without a warning. There are no type-aware rules, so `dot-notation` is not checked. `eslint-disable-next-line` comments are honoured. The `eslint-config-*` packages still use ESLint, but only in their own tests.
- Prettier uses `.prettierrc.mjs`, which imports the built `@jakezneal/prettier-config`, so build before running it. `pnpm run check` does this for you.

### Running Hola from source

```sh
pnpm -F @jakezneal/hola run play -- --help
```

This runs `packages/hola/src/index.ts` through jiti. It runs inside `packages/hola`, which has no Hola config, so use it for `--help` only. To try `init`, `make:component` or `config`, run `pnpm run build`, then run `node <repository>/packages/hola/dist/index.mjs <command>` from a scratch project outside the repository. Hola's templates are TypeScript files that return the contents of the generated file.

### Running Primer from source

```sh
pnpm -F @jakezneal/primer run play -- --help
```

This runs `packages/primer/src/cli.ts` through jiti. To try it on a project, run `pnpm run build`, then run `node <repository>/packages/primer/dist/cli.mjs --yes --description "..."` from a scratch project outside the repository.

### Scaffolding a package

```sh
pnpm run make:package <name>
```

This copies `scripts/make-package/stubs` to `packages/<name>`, names it `@jakezneal/<name>`, fills in the README, points the tsconfig's `extends` at the root `tsconfig.base.json` and sets `repository.directory` when the stub has a `repository` field. Names must match `^[a-z0-9][a-z0-9-]*$`. It exits 1 without writing anything if the name is missing or invalid or `packages/<name>` exists, and removes the new folder if a later step fails. On success it prints a next-steps checklist: run `pnpm install`; add the package to AGENTS.md (Packages), the root `README.md` and `packages.code-workspace`; the owner publishes the first version by hand and then adds its trusted publisher. Only run it when the task asks for a new package. To experiment with the generator itself, use a scratch copy of the repository.

### Running tests

```sh
pnpm run test                                                       # every package with tests, through Turbo
pnpm -F @jakezneal/<name> run test                                  # one package
pnpm -F @jakezneal/<name> exec vitest run test/<file>.test.ts       # one file
TURBO_FORCE=true pnpm run test                                      # ignore Turbo's cache
```

`prettier-config` has no tests. The `test` task depends on `^build`, so a package's built dependencies exist before its tests run.

Hola's tests build Hola from source into a temporary directory once per run (about 4 s). Watch mode doesn't rebuild it.

## Rules

### Essentials

- Enums are `as const` objects with a derived `<Name>Type` union. Never the `enum` keyword.
- No `any`: use `unknown` and narrow with type guards. Exported functions, including Hola's template functions, declare their return type. Prefer `satisfies` to annotations and type assertions.
- Comments only when absolutely necessary: to explain a non-obvious why (a workaround, an upstream bug, a constraint the code can't express). Never restate what the code does, leave commented-out code, or narrate changes ("added", "now uses"). Keep existing comments that explain a why. This applies to this repository's source, not to the comments inside the output that Hola's templates generate.

### Stop and ask before you

- Add, remove or upgrade a dependency in any `package.json` (root, `packages/*` or `scripts/make-package/stubs/`) or a `catalog` entry in `pnpm-workspace.yaml`, or change `pnpm-lock.yaml` or the root `packageManager` or `engines` fields.
- Add an environment variable. None are needed to build or develop locally.
- Change tooling config:
    - `.prettierrc.mjs`, `.prettierignore`, `oxlint.config.ts`, `turbo.json`, `pnpm-workspace.yaml` or `.npmrc`
    - any package's `tsconfig.json` or `vitest.config.ts`, plus `tsconfig.base.json`, the root `tsconfig.json` and `scripts/make-package/tsconfig.json`
    - the tsdown flags in the `build` scripts
    - `.changeset/config.json`
    - `.github/workflows/*` and `.github/dependabot.yml`
- Build anything the task didn't describe.

### Never

- Commit `.env` files or any file that holds secrets. Common env files (`.env`, `.env.local` and `.env.*.local`) are gitignored.
- Store API keys, tokens or other secrets in plaintext anywhere in the codebase, including tests, fixtures and Hola templates. CI publishes to npm through trusted publishing (GitHub OIDC), so CI stores no npm token, and uses only `GITHUB_TOKEN` from GitHub Actions.
- Use `@ts-ignore` or `@ts-nocheck`. Use `@ts-expect-error` only with a description on the same line saying exactly why. The same applies to `eslint-disable-next-line <rule> -- <why>`; never disable a rule for a whole file.
- Version or publish anything. See Changesets and releases.

### Hola templates

Hola's templates in `packages/hola/src/commands/make-component/frameworks/{vue,react}/templates/` generate components, spec files and Storybook stories, and are product features of the CLI. Edit them only when the task is about Hola's output. The generated code follows the Essentials above, except for the comment policy.

A change to Hola's output must come with updated golden copies. After an intended template change, run `pnpm -F @jakezneal/hola exec vitest run test/templates.test.ts --update`, then read the `test/__snapshots__/templates.test.ts.snap` diff and include it in the change.

### Primer templates

Primer's `templates/AGENTS.md.tmpl` and `templates/CLAUDE.md.tmpl` are product features of the CLI. Edit them only when the task is about Primer's output, and update `packages/primer/test/fixtures/templates/` to match. After an intended change, run `pnpm -F @jakezneal/primer exec vitest run test/render.test.ts --update`, then read the `test/__snapshots__/render.test.ts.snap` diff and include it in the change.

Primer's bundled skills in `packages/primer/templates/skills/<name>/` are product features too. They stay generic: no names of projects or clients and no absolute paths, with framework or tool details in `references/`. Each lists the rule sets it suits in `metadata.primer-rule-sets` in its frontmatter, and `test/templates.test.ts` enforces the format.

### Changesets and releases

Versioning and publishing belong to the repository owner, never to an agent.

- The owner's flow: `pnpm run changeset`, then `pnpm run version`. If Hola changed, also `pnpm -F @jakezneal/hola run version`, which regenerates its README. Then `pnpm run release`.
- The `Release` workflow runs on pushes to `main` and either opens a "Version Packages" pull request or publishes.
- The `Release` workflow publishes with npm trusted publishing. The release job's `id-token: write` gives `pnpm publish` a short-lived OIDC credential, and pnpm attaches provenance, which npm verifies against each published package's `repository` field. The owner sets up each package on npmjs.com (Settings, then Trusted publishing, then GitHub Actions: user `jakezneal`, repository `packages`, workflow `release.yml`, no environment, direct `npm publish` allowed). A new package needs a `repository` field and its own trusted publisher before CI can publish it. A trusted publisher can only be added once the package exists on npm, so the owner publishes a new package's first version by hand.
- Agents never run `pnpm run version`, `pnpm run release`, `changeset version`, `changeset publish`, `pnpm publish` or `npm publish`, nor Hola's `version` or `generate:readme` scripts. They never edit `version` fields or `packages/*/CHANGELOG.md` by hand.
- To check a package without publishing, build it, or run `pnpm pack --pack-destination <a temporary directory>` in its directory and inspect the tarball. Never leave a `.tgz` file in the repository.

A change needs a changeset when it alters what a published package ships: its source, exports, dependencies or generated output. Add one by hand as `.changeset/<kebab-case-name>.md` (`pnpm run changeset` is interactive), with the package names, a bump type and a one-line summary:

```md
---
'@jakezneal/hola': minor
---

Added a skip confirmation flag
```

Propose the bump type and leave the owner to confirm it. No changeset is needed for:

- a package README change only
- root tooling and CI
- tests and test-only config (`packages/*/test/`, `vitest.config.ts`)
- `scripts/make-package`
- `AGENTS.md` and other root docs

### Commits

Commit only when asked. Use a gitmoji prefix and a short past-tense summary:

- `✨ Added skip confirmation flag`
- `🐛 Added Storybook version destructure to detection guard`
- `⬆️ Upgraded c12 to 3.0.4`
- `➕ Added @types/node to Vue Test Utils`
- `📝 Added release instructions`
- `🔖 Bumped version`

Dependabot commits keep their default messages.

## Definition of Done

Run these checks in this session and read their output before reporting a task done. Never assume a check passes.

1. Capture a baseline before changing anything: `pnpm install --frozen-lockfile` (it must not modify `pnpm-lock.yaml` or any `package.json`), `pnpm run build`, `pnpm run typecheck`, `pnpm run check` and `pnpm run test`. Note the results.
2. `pnpm run build` exits 0.
3. `pnpm run typecheck` has no new errors against the baseline (none, if the baseline was clean).
4. `pnpm run check` exits 0. It runs a read-only Prettier check across the repo, then oxlint with zero warnings allowed.
    - Fix formatting with `pnpm exec prettier --write --ignore-unknown <files>`. Never use `pnpm run format`, which rewrites unrelated files.
5. If you changed Hola, `pnpm -F @jakezneal/hola run play -- --help` exits 0 and prints Hola's usage. If you changed Primer, do the same with `@jakezneal/primer`. This needs the pinned pnpm version.
6. No `any`, secrets or unnecessary comments introduced. A changeset is added when one is needed. Nothing is versioned or published.
7. `pnpm run test` exits 0 with no new failures against the baseline. Report its result from this session; never report tests as passed without running them.

Pre-existing issues in files you didn't touch are out of scope: don't fix them unless asked, and don't let them block you.

When every applicable check is satisfied, reply with `Done.` and one line of evidence. If your workflow defines its own report format, use that and give the same evidence. If a check fails or can't run, don't claim done: report exactly what failed and stop. Keep any longer reply short.
