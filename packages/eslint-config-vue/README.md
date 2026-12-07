# `@jakezneal/eslint-config-vue`

Flat ESLint config for Vue projects with TypeScript. It builds on `@jakezneal/eslint-config-basic`, so `.ts` files and the `<script>` blocks of `.vue` files get the same TypeScript rules, and `.vue` files also get the Vue and accessibility rules. It is TypeScript-only: a script block without `lang="ts"` is an error.

## Installation

```sh
pnpm add -D @jakezneal/eslint-config-vue eslint@^9 typescript-eslint "typescript@<6.1"
```

`eslint` (`^9.30.1`) and `typescript-eslint` (`^8.74.0`) are also peer dependencies, so your project provides its own copies.

`typescript` is a required peer dependency (`>=4.8.4 <6.1.0`). The config loads `typescript-eslint`, which loads `typescript` as soon as the config loads. Without it, ESLint stops with `Cannot find module 'typescript'` before it lints anything.

- npm 7 and later installs the peers for you. With `--legacy-peer-deps`, or a package manager that doesn't install peers, install `typescript` and `typescript-eslint` yourself. pnpm installs them but doesn't link `typescript-eslint` at the top level, so add it yourself if your own config imports it.
- Keep the version ranges in the command above. ESLint 10 and TypeScript 7 aren't supported yet: the typescript-eslint parser refuses to load with a TypeScript version it doesn't support, and installing without the ranges can pick those versions. ESLint 9 may print a deprecation notice when you install it. That is expected.

The package is ESM-only by design. Use `import` in an ESM config file such as `eslint.config.mjs`.

## Usage

```js
// eslint.config.mjs
import vue from '@jakezneal/eslint-config-vue';

export default vue;
```

The default export is an array of config objects: the basic configs, then the Vue config. Use it directly, or spread it into your own array. Don't add `@jakezneal/eslint-config-basic` again, because it is already inside:

```js
export default vue; // right
export default [...vue]; // right
export default [vue]; // wrong: TypeError: Unexpected array.
```

## What it covers

- `.ts`, `.tsx`, `.mts` and `.cts` files, and every `<script>` and `<script setup>` block in `.vue` files, get the rules from `@jakezneal/eslint-config-basic`: typescript-eslint's recommended rules, an enum ban, `@typescript-eslint/no-explicit-any`, `@typescript-eslint/explicit-module-boundary-types` and `func-style`. Basic's line-based rules (`no-multiple-empty-lines`, `no-mixed-spaces-and-tabs` and `eol-last`) read the whole `.vue` file, so they also report in `<template>` and `<style>`.
- `.vue` files also get the rules from `eslint-plugin-vue` and `eslint-plugin-vuejs-accessibility`.
- Every script block, and every expression in a template, is parsed by typescript-eslint's parser without type information, so no `tsconfig.json`, `parserOptions.project` or `projectService` is needed, and no type-aware rules run.
- A script block without `lang="ts"` gets a `vue/block-lang` error, for example a plain `<script setup>` or `<script setup lang="js">`. It is still parsed, so you get no parsing error next to it. `lang="tsx"` isn't supported and gets the same error.
- Use `defineComponent` for Options API components. A plain `export default { ... }` object gets `@typescript-eslint/explicit-module-boundary-types`.
- JavaScript files (`.js`, `.mjs` and `.cjs`), such as `eslint.config.mjs`, get no rules and no errors. To lint them, add a block of your own, for example `@eslint/js` recommended scoped to `**/*.{js,mjs,cjs}`.

## Customising

Scope your own `@typescript-eslint/*` and `import/*` rule overrides to `**/*.{ts,tsx,mts,cts,vue}`. A rule override without `files` applies to JavaScript files too, where those plugins aren't registered, and ESLint throws `Could not find plugin`.

```js
// eslint.config.mjs
import vue from '@jakezneal/eslint-config-vue';

export default [
    ...vue,
    {
        files: ['**/*.{ts,tsx,mts,cts,vue}'],
        rules: { '@typescript-eslint/no-non-null-assertion': 'error' },
    },
];
```

If you use Prettier, you may need to turn off basic's formatting rules for the same files.

## Config order

A config that sets a parser, such as `tseslint.configs.strict`, goes before `...vue`, or is scoped to `**/*.{ts,tsx,mts,cts}` so it never reaches `.vue` files. After `...vue`, or with a `.vue` glob in `files`, it replaces the Vue parser and every `.vue` file fails with `Parsing error`.

```js
// Wrong: .vue files fail with a parsing error
export default [...vue, ...tseslint.configs.strict];

// Right
export default [...tseslint.configs.strict, ...vue];
```

Or scope it to TypeScript files and put it anywhere:

```js
// eslint.config.mjs
import vue from '@jakezneal/eslint-config-vue';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(...vue, {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [tseslint.configs.strict],
});
```
