# @jakezneal/primer

CLI and library that prime a codebase with AI agent instructions. Primer writes `AGENTS.md` and `CLAUDE.md` from its bundled templates, fills them from what it detects in `package.json` and what you tell it, and can copy bundled skills into `.claude/skills/`. It is ESM-only and needs Node.js 22.13.0 or later.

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

| Flag                   | What it does                                                |
| ---------------------- | ----------------------------------------------------------- |
| `--yes`, `-y`          | Skip the questions and use the detected and passed values   |
| `--force`, `-f`        | Replace existing files and skills without asking            |
| `--description <text>` | What the project is, for example `a Vue component library`  |
| `--stack <list>`       | Comma-separated tech stack, for example `Vue,TypeScript`    |
| `--skills <list>`      | Comma-separated skill names to install, or `all`            |
| `--context <json>`     | A JSON object of context values, for other tools to pass in |

Values are layered, lowest first: detection, `--context`, the flags above, then your answers to the questions. Lists replace the detected list instead of adding to it.

### Context keys

| Key                 | Type       | Used for                                                                                                  |
| ------------------- | ---------- | --------------------------------------------------------------------------------------------------------- |
| `name`              | `string`   | The project name. Defaults to the `package.json` name, then the folder name                               |
| `description`       | `string`   | What the project is. Required                                                                             |
| `techStack`         | `string[]` | The tech stack. Detected from dependencies. Required, so at least one item                                |
| `projectEssentials` | `string[]` | Extra essential rules. Detected: a Zod line when `zod` is a dependency                                    |
| `extraStopRules`    | `string[]` | Extra "stop and ask before you" rules                                                                     |
| `baselineCommands`  | `string[]` | The commands to run for a baseline. Detected from the `typecheck`, `check` (or `lint`) and `test` scripts |
| `dodCommands`       | `string[]` | Commands that must exit 0 before work is done. Detected from the `build` script                           |
| `skills`            | `string[]` | Skills to install                                                                                         |

Text values and list items must be single-line and not empty. Skill names use lowercase letters, digits and hyphens. An unknown key, a wrong type or any other invalid value exits 1 and writes nothing. Commands are written as `<package manager> run <script>`. Primer reads the package manager from `packageManager`, then from the lockfile, and falls back to npm.

### Existing files

- Interactive: Primer asks `Overwrite AGENTS.md?`, and the default is no.
- `--yes`: Primer skips the file with a warning and exits 0.
- `--force`: Primer replaces the file.

An entry that isn't a regular file, such as a symlink or a folder, is always skipped, even with `--force`.

## Templates

| Placeholder                                                      | Becomes                                                                                                           |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `{{name}}`, `{{description}}`                                    | The text                                                                                                          |
| `{{techStack}}`                                                  | The items joined with `, `                                                                                        |
| `{{baselineCommands}}`                                           | The commands as code spans joined with `, `                                                                       |
| `{{projectEssentials}}`, `{{extraStopRules}}`, `{{dodCommands}}` | A list. It must be alone on its line, and it continues the list above it. `dodCommands` items end with "exits 0." |

An empty list removes its line. An unknown placeholder is an error.

## Skills

Skills come only from the package's own `templates/skills/<name>/` folders. A skill is a folder with a valid name and a `SKILL.md`. Primer copies it byte for byte into `.claude/skills/<name>/`, and doesn't render placeholders in it.

No skills ship yet, so `--skills all` prints "No skills available". To add one, put `templates/skills/<name>/SKILL.md` (plus any files) in the package and release a new version. No code changes.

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

| Export                                                            | What it is                                                         |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| `prime(options)`                                                  | Writes the files and skills, and returns what it wrote and skipped |
| `detectContext(cwd)`                                              | The detected name, package manager, stack, essentials and commands |
| `listSkills()`                                                    | The bundled skill names                                            |
| `PrimerContextError`                                              | The error, with a `problems` list                                  |
| `PackageManager`, `SkipReason`                                    | Constants, with `PackageManagerType` and `SkipReasonType` types    |
| `PrimerContext`, `PrimeOptions`, `PrimeResult`, `DetectedContext` | Types                                                              |
