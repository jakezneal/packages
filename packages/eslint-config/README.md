# `@jakezneal/eslint-config`

Flat ESLint config that combines `@jakezneal/eslint-config-basic` and `@jakezneal/eslint-config-vue`: the base rules for all files, and the Vue and accessibility rules for `.vue` files.

## Installation

```sh
pnpm add -D @jakezneal/eslint-config eslint@^9 "typescript@<6.1"
```

`typescript` is a required peer dependency (`>=4.8.4`), even in a project that has no TypeScript components. The Vue config imports `@typescript-eslint/parser`, which loads `typescript` as soon as the config loads. Without it, ESLint stops with `Cannot find module 'typescript'` before it lints anything, including `.js` files.

- npm 7 and later installs the peer for you. With `--legacy-peer-deps`, or a package manager that doesn't install peers, install `typescript` yourself.
- Keep the version ranges in the command above. ESLint 10 and TypeScript 7 aren't supported yet: the typescript-eslint parser refuses to load with a TypeScript version it doesn't support, and installing without the ranges can pick those versions. ESLint 9 may print a deprecation notice when you install it. That is expected.

The package is ESM-only for now. Use `import` in an ESM config file such as `eslint.config.mjs`. `require('@jakezneal/eslint-config')` fails because its CommonJS entry point is missing from the published files.

## Usage

```js
// eslint.config.mjs
import config from '@jakezneal/eslint-config';

export default config;
```

To combine it with other configs, install them first. This example uses typescript-eslint:

```sh
pnpm add -D typescript-eslint
```

Then spread it, and put it after any config that sets a parser or `indent` for all files:

```js
// eslint.config.mjs
import config from '@jakezneal/eslint-config';
import tseslint from 'typescript-eslint';

export default [...tseslint.configs.recommended, ...config];
```

## What it covers

- The base rules from `@jakezneal/eslint-config-basic` for all files.
- The Vue rules from `@jakezneal/eslint-config-vue` for `.vue` files only. `<script>` and `<script setup>` blocks with `lang="ts"` are parsed by `@typescript-eslint/parser` without type information, so no `tsconfig.json`, `parserOptions.project` or `projectService` is needed. Other script blocks use ESLint's default parser. `lang="tsx"` isn't supported.
- Core rules run on TypeScript in `.vue` files, and some give false positives on TypeScript-only syntax. They are warnings:
    - `no-unused-vars` flags parameter names in a `defineEmits` call signature.
    - `no-unused-vars` flags parameter names in a function type.
    - `no-unused-vars` flags enum members.
    - `no-duplicate-imports` flags an `import type` next to a value import from the same module.

## Config order

The Vue config inside this package must come after any config that sets a parser or `indent` for all files, such as `tseslint.configs.recommended`. A config without a `files` key that comes later replaces the Vue parser, and every `.vue` file then fails with a fatal `Parsing error: '>' expected.`. A later config that turns on core `indent` brings back core `indent` warnings on the script lines of `.vue` files, next to `vue/script-indent`.

```js
// Wrong: .vue files fail with a parsing error
export default [...config, ...tseslint.configs.recommended];

// Right
export default [...tseslint.configs.recommended, ...config];
```

With typescript-eslint's recommended configs first, the basic config's core rules come after them and turn core rules such as `no-unused-vars` back on. They then report next to typescript-eslint's versions (`@typescript-eslint/no-unused-vars`), so one problem shows twice. The core one is a warning and the typescript-eslint one an error.

## Export shape

The default export is an array of config objects: the basic config, then the Vue config. Use it directly, or spread it into your own array. Never put it inside another array as one element:

```js
export default config; // right
export default [...config]; // right
export default [config]; // wrong: TypeError: Unexpected array.
```

The Vue config inside it is one object (`files: ['**/*.vue']`). To use that part alone, install `@jakezneal/eslint-config-vue` and add it to the array as one element, never spread.
