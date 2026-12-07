# `@jakezneal/eslint-config`

Flat ESLint config that combines `@jakezneal/eslint-config-basic` and `@jakezneal/eslint-config-vue`: the base rules for TypeScript files, and the Vue and accessibility rules for `.vue` files.

## Installation

```sh
pnpm add -D @jakezneal/eslint-config eslint@^9 typescript-eslint "typescript@<6.1"
```

`eslint` (`^9.30.1`) and `typescript-eslint` (`^8.74.0`) are also peer dependencies, so your project provides its own copies.

`typescript` is a required peer dependency (`>=4.8.4 <6.1.0`), even in a project that has no TypeScript components. The basic and Vue configs load `typescript-eslint`, which loads `typescript` as soon as the config loads. Without it, ESLint stops with `Cannot find module 'typescript'` before it lints anything.

- npm 7 and later installs the peer for you. With `--legacy-peer-deps`, or a package manager that doesn't install peers, install `typescript` yourself.
- Keep the version ranges in the command above. ESLint 10 and TypeScript 7 aren't supported yet: the typescript-eslint parser refuses to load with a TypeScript version it doesn't support, and installing without the ranges can pick those versions. ESLint 9 may print a deprecation notice when you install it. That is expected.

The package is ESM-only by design. Use `import` in an ESM config file such as `eslint.config.mjs`.

## Usage

```js
// eslint.config.mjs
import config from '@jakezneal/eslint-config';

export default config;
```

To combine it with other configs, spread it into your own array, with configs that set a parser before it, or scoped to TypeScript files:

```js
// eslint.config.mjs
import config from '@jakezneal/eslint-config';
import tseslint from 'typescript-eslint';

export default [...tseslint.configs.strict, ...config];
```

Or scope them to TypeScript files and put them anywhere:

```js
// eslint.config.mjs
import config from '@jakezneal/eslint-config';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(...config, {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [tseslint.configs.strict],
});
```

## What it covers

- The rules from `@jakezneal/eslint-config-basic` for TypeScript files (`.ts`, `.tsx`, `.mts` and `.cts`): typescript-eslint's recommended rules, an enum ban, `@typescript-eslint/no-explicit-any`, `@typescript-eslint/explicit-module-boundary-types` and `func-style`. JavaScript files get no rules from it.
- The Vue rules from `@jakezneal/eslint-config-vue` for `.vue` files only. `<script>` and `<script setup>` blocks with `lang="ts"` are parsed by `@typescript-eslint/parser` without type information, so no `tsconfig.json`, `parserOptions.project` or `projectService` is needed. Other script blocks use ESLint's default parser. `lang="tsx"` isn't supported.
- Basic's rules don't apply to `.vue` files until the Vue config covers them, so `.vue` files get only the Vue rules.

## Config order

The Vue config inside this package must come after any config that sets a parser or `indent` for all files. A config without a `files` key that comes later replaces the Vue parser, and every `.vue` file then fails with a fatal `Parsing error: '>' expected.`. Add configs like this before the config from this package, or scope them to TypeScript files with `files`.

```js
// Wrong: .vue files fail with a parsing error
export default [...config, ...tseslint.configs.recommended];

// Right
export default [...tseslint.configs.recommended, ...config];
```

## Export shape

The default export is an array of config objects: the basic configs, then the Vue config. Use it directly, or spread it into your own array. Never put it inside another array as one element:

```js
export default config; // right
export default [...config]; // right
export default [config]; // wrong: TypeError: Unexpected array.
```

The Vue config inside it is one object (`files: ['**/*.vue']`). To use that part alone, install `@jakezneal/eslint-config-vue` and add it to the array as one element, never spread.
