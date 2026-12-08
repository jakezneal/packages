# @jakezneal/primer

CLI and library that prime a codebase with AI agent instructions. Primer writes `AGENTS.md` and `CLAUDE.md` from its bundled templates, fills them from what it detects in `package.json`, `go.mod`, `*.tf` files and other root files and from what you tell it, and can copy bundled skills into `.claude/skills/`. It is ESM-only and needs Node.js 22.13.0 or later.

It never overwrites a file or skill without a yes, and it never writes through a symlink.

## Usage

Run it in the project root:

```bash
pnpm dlx @jakezneal/primer
```

Or install it as a dev dependency and run `pnpm exec primer`.

Primer asks a few questions, with the answers filled in from detection. Without a terminal, pass `--yes`:

```bash
pnpm dlx @jakezneal/primer --yes --description "a Vue component library"
```

### Flags

| Flag                   | What it does                                                 |
| ---------------------- | ------------------------------------------------------------ |
| `--yes`, `-y`          | Skip the questions and use the detected and passed values    |
| `--force`, `-f`        | Replace existing files and skills without asking             |
| `--description <text>` | What the project is, for example `a Vue component library`   |
| `--stack <list>`       | Comma-separated tech stack, for example `Vue,TypeScript`     |
| `--skills <list>`      | Comma-separated skill names to install, `all`, or `detected` |
| `--context <json>`     | A JSON object of context values, for other tools to pass in  |

Values are layered, lowest first: detection, `--context`, the flags above, then your answers to the questions. Lists replace the detected list instead of adding to it.

### Context keys

| Key                 | Type       | Used for                                                                                                                                       |
| ------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`              | `string`   | The project name. Defaults to the `package.json` name, then the folder name                                                                    |
| `description`       | `string`   | What the project is. Required                                                                                                                  |
| `techStack`         | `string[]` | The tech stack. Detected from dependencies, `go.mod`, `*.tf` files and `tsconfig.json`. Required, so at least one item                         |
| `ruleSets`          | `string[]` | The rule sets to switch on (see [Rule sets](#rule-sets)). Detected. An empty list leaves only the common rules                                 |
| `purpose`           | `string`   | What the codebase is for. Starts the Codebase section                                                                                          |
| `layout`            | `string[]` | Folders and files, one per bullet, in the Codebase section                                                                                     |
| `commands`          | `string[]` | Useful commands, one per bullet, in the Codebase section                                                                                       |
| `projectEssentials` | `string[]` | Extra essential rules                                                                                                                          |
| `extraStopRules`    | `string[]` | Extra "stop and ask before you" rules                                                                                                          |
| `toolingConfig`     | `string[]` | The config files listed under "Change tooling config". Detected from the root                                                                  |
| `baselineCommands`  | `string[]` | The commands to run for a baseline. Detected from the `typecheck`, `check` (or `lint`) and `test` scripts, `go` or `make` targets, `terraform` |
| `dodCommands`       | `string[]` | Commands that must exit 0 before work is done. Detected from the `build` script                                                                |
| `extraDoneChecks`   | `string[]` | Extra Definition of Done items that are not commands, numbered on from the last item                                                           |
| `writingStyle`      | `string`   | Adds a writing style essential, for example `British English`                                                                                  |
| `commits`           | `string[]` | Adds a Commits section: "Commit only when asked." and these bullets                                                                            |
| `skills`            | `string[]` | Skills to install                                                                                                                              |

Text values and list items must be single-line and not empty. Skill names use lowercase letters, digits and hyphens. `ruleSets` items must be known rule set ids. An unknown key, a wrong type or any other invalid value exits 1 and writes nothing. Commands are written as `<package manager> run <script>`. Primer reads the package manager from `packageManager`, then from the lockfile, and falls back to npm.

The Codebase section appears when `purpose`, `layout` or `commands` is set, and shows only the parts given. Set the new keys through `--context` or `prime()`.

### Rule sets

Detection switches rule sets on, and each adds its own lines to `AGENTS.md`. The `ruleSets` context key replaces the detected list.

| Id           | Detected when                                                                                                                                         | Adds                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `typescript` | A `typescript` dependency, or a root `tsconfig.json`                                                                                                  | `as const` enums, no `any`, return types, `satisfies`, and the `@ts-ignore` and `eslint-disable` rule |
| `components` | A `react`, `vue`, `svelte`, `preact`, `solid-js`, `@angular/core` or `lit` dependency                                                                 | A stop rule for removing or renaming a component's prop or export                                     |
| `zod`        | A `zod` dependency                                                                                                                                    | Validate external data with Zod                                                                       |
| `go`         | A root `go.mod`                                                                                                                                       | Error handling, a stop rule for the Go version, no discarded errors                                   |
| `terraform`  | A `.tf` file at the root or up to 3 folders down, outside folders that start with `.`, `node_modules` and `vendor`                                    | `terraform validate`, stop rules, no `.tfvars`, state or `apply`                                      |
| `migrations` | A `migrations`, `drizzle`, `prisma/migrations`, `db/migrations`, `db/migrate` or `supabase/migrations` folder, or a `drizzle-kit` or `prisma` package | Never edit an applied migration, and a stop rule for dropping or renaming columns                     |
| `auth`       | An auth package (`better-auth`, `next-auth`, `@auth/core`, `lucia`, `passport`, `@clerk/*`, `@auth0/*`), or a known auth module in `go.mod`           | A stop rule for changing the auth mechanism                                                           |
| `hola`       | A `@jakezneal/hola` dependency or a root `.hola.config.*` file                                                                                        | Scaffold components with `make:component --skip-confirmation`                                         |
| `changesets` | A `.changeset` folder or a `@changesets/cli` dependency                                                                                               | Add a changeset, and never version or publish                                                         |

Root files that Primer detects (`go.mod`, `tsconfig.json`, `Makefile` and `.hola.config.*`) count only as regular files, and a symlink to one is ignored. Set `ruleSets`, `baselineCommands` or `dodCommands` in the context to override.

With no baseline commands, the Definition of Done says "the project's build, type check, lint and test commands, whichever exist". With a `go.mod`, Primer uses `make build`, `make lint` and `make test` for the targets the root `Makefile` defines, and `go build ./...`, `go vet ./...` and `go test ./...` for the rest. For Terraform it uses `terraform fmt -check -recursive` and `terraform validate`.

### Existing files

- Interactive: Primer asks `Overwrite AGENTS.md?`, and the default is no.
- `--yes`: Primer skips the file with a warning and exits 0.
- `--force`: Primer replaces the file.

An entry that isn't a regular file, such as a symlink or a folder, is always skipped, even with `--force`.

## Templates

| Placeholder                                                                                                                          | Becomes                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `{{name}}`, `{{description}}`, `{{purpose}}`, `{{writingStyle}}`, `{{holaCommand}}`                                                  | The text                                                                                                          |
| `{{techStack}}`                                                                                                                      | The items joined with `, `                                                                                        |
| `{{baselineCommands}}`, `{{toolingConfig}}`                                                                                          | The items as code spans joined with `, `. `toolingConfig` starts with `: `, or is empty                           |
| `{{dependencyFiles}}`                                                                                                                | ``in any `package.json` `` and ``in `go.mod` `` joined with `or`, with a leading space, or empty                  |
| `{{layout}}`, `{{commands}}`, `{{commits}}`, `{{projectEssentials}}`, `{{extraStopRules}}`, `{{dodCommands}}`, `{{extraDoneChecks}}` | A list. It must be alone on its line, and it continues the list above it. `dodCommands` items end with "exits 0." |

An empty list removes its line. An unknown placeholder is an error.

A block of lines is shown only when a condition holds. The marker lines `{{#if key}}`, `{{#if !key}}` and `{{/if}}` each stand alone on a line, are never written, and can nest. The keys are the rule set ids, `codebase`, and any placeholder: a value counts when it is `true`, a non-empty string or a non-empty list. An unknown key, an unclosed block or a stray `{{/if}}` is an error.

Primer doesn't collapse blank lines, so keep a block's trailing blank line inside the block.

## Skills

Skills come only from the package's own `templates/skills/<name>/` folders. A skill is a folder with a valid name and a `SKILL.md`. Primer copies it byte for byte into `.claude/skills/<name>/`, and doesn't render placeholders in it.

Three skills ship. Each one suits a rule set, so Primer suggests it when detection or `--context` turns that rule set on.

| Skill                         | What it covers                                                                                            | Suggested for |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- | ------------- |
| `make-component`              | Generating a component with Hola without prompts, choosing its folder and name, then filling in its files | `hola`        |
| `component-tests-and-stories` | A story per variant, and tests for every prop, state and interaction, with React and Vue references       | `components`  |
| `db-migration`                | Generating a migration with the project's tool, reviewing its SQL, and never editing an applied one       | `migrations`  |

- The interactive picker opens with the suggested skills ticked. Press Enter to install them, or change the selection.
- `--skills detected` installs exactly the suggested skills. When none fit, it prints `No skills match this project` and writes no `.claude/` folder.
- `--yes` on its own still installs no skills.

To add a skill, put `templates/skills/<name>/SKILL.md` (plus any files, such as `references/*.md`) in the package and release a new version. List the rule sets that suit it as a space-separated list under `metadata` in the frontmatter, for example `primer-rule-sets: hola components`. A skill without that key is never suggested but can still be chosen. No code changes.

```yaml
---
name: make-component
description: Create a new UI component. Use when asked to add a component.
metadata:
    primer-rule-sets: hola
---
```

- Skills are opt-in. Without `--skills` or a `skills` context key, nothing is installed and no `.claude/` folder is created. The picker appears only when a skill exists.
- An identical skill is reported as up to date and left alone.
- A different skill is replaced only after you confirm (`Replace skill <name>?`, default no), or with `--force`. The new copy is made first, so a failed copy never loses your skill, and files the new version lacks are removed.
- Primer never writes through a symlink, even with `--force`. It skips a skill whose folder, `.claude` or `.claude/skills` is a symlink or isn't a folder, and a skill that contains a symlink.

Skills and context values become instructions that agents follow. Primer checks their shape, not their content.

## Library

```ts
import { prime, PrimerContextError } from '@jakezneal/primer';

try {
    const result = await prime({
        cwd: '/path/to/project',
        context: { description: 'a Vue component library' },
        force: false,
        shouldOverwrite: () => false,
    });

    console.log(result.files.written, result.skills.installed);
} catch (error) {
    if (error instanceof PrimerContextError) {
        console.error(error.problems);
    }
}
```

`prime` fills missing values from detection, validates everything, and throws a `PrimerContextError` before writing anything if a value is missing or invalid, or a skill is unknown. It prints nothing.

| Export                                                            | What it is                                                                                                        |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `prime(options)`                                                  | Writes the files and skills, and returns what it wrote and skipped                                                |
| `detectContext(cwd)`                                              | The detected name, package manager, stack, rule sets, tooling config, dependency files, Hola command and commands |
| `listSkills()`                                                    | The bundled skill names                                                                                           |
| `suggestSkills(ruleSets)`                                         | The sorted bundled skill names that suit those rule sets                                                          |
| `PrimerContextError`                                              | The error, with a `problems` list                                                                                 |
| `PackageManager`, `RuleSet`, `SkipReason`                         | Constants, with `PackageManagerType`, `RuleSetType` and `SkipReasonType` types                                    |
| `PrimerContext`, `PrimeOptions`, `PrimeResult`, `DetectedContext` | Types                                                                                                             |
