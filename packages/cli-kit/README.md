# @jakezneal/cli-kit

Prompt and `package.json` helpers shared by Jake Neal's CLIs, [Hola](../hola/README.md) and [Primer](../primer/README.md). It is ESM-only and needs Node.js 22.13.0 or later.

## Installation

```bash
pnpm add @jakezneal/cli-kit
```

## Prompts

Thin wrappers around [`@clack/prompts`](https://www.npmjs.com/package/@clack/prompts). Each one takes a `withoutTerminal` message. When there is no terminal, it throws an error named `PROMPT_NEEDS_TERMINAL` with that message. When the user cancels, it throws an error named `PROMPT_CANCELLED`.

| Export                                      | What it does                                                                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `select`, `multiselect`, `confirm`, `text`  | Ask one question. `text` resolves `undefined` for an empty answer                                                                      |
| `promptScope(run)`                          | Runs a flow with `intro` and `outro`, turns the two errors into an exit code and a message, and resolves `true` when the flow finished |
| `PROMPT_CANCELLED`, `PROMPT_NEEDS_TERMINAL` | The error names                                                                                                                        |
| `Option`                                    | The option type for `select` and `multiselect`                                                                                         |

```ts
import { promptScope, select } from '@jakezneal/cli-kit';

await promptScope(async ({ intro, outro }) => {
    intro('Setup');

    const framework = await select({
        message: 'Framework',
        options: [{ value: 'vue' }, { value: 'react' }],
        withoutTerminal: 'Run this in a terminal',
    });

    outro(`Chose ${framework}`);
});
```

## package.json

| Export                                            | What it does                                                                                                    |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `readPackageJson(rootDir?)`                       | Reads `package.json`, ignoring a byte order mark. Gives `{ manifest }` or `{ problem }`                         |
| `PackageJsonProblem`, `packageJsonProblemReasons` | The problems (`missing`, `unreadable`, `invalid`) and a readable reason for each                                |
| `readDependencies(manifest)`                      | Merges `dependencies` and `devDependencies`, with `devDependencies` winning. Ignores fields that aren't objects |
| `readPackageVersion(url)`                         | Reads the `version` from a manifest URL, or `undefined` if it can't                                             |
| `isRecord(value)`                                 | Type guard for a non-null object                                                                                |
