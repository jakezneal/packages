# `@jakezneal/eslint-config`

Re-exports `@jakezneal/eslint-config-vue`. Use that package instead: this one only exists for existing users and will be deprecated.

## Installation

```sh
pnpm add -D @jakezneal/eslint-config eslint@^9 typescript-eslint "typescript@<6.1"
```

`eslint` (`^9.30.1`) and `typescript-eslint` (`^8.74.0`) are also peer dependencies, so your project provides its own copies.

`typescript` is a required peer dependency (`>=4.8.4 <6.1.0`). The config loads `typescript-eslint`, which loads `typescript` as soon as the config loads. Without it, ESLint stops with `Cannot find module 'typescript'` before it lints anything.

- npm 7 and later installs the peers for you. With `--legacy-peer-deps`, or a package manager that doesn't install peers, install `typescript` and `typescript-eslint` yourself.
- Keep the version ranges in the command above. ESLint 10 and TypeScript 7 aren't supported yet: the typescript-eslint parser refuses to load with a TypeScript version it doesn't support, and installing without the ranges can pick those versions. ESLint 9 may print a deprecation notice when you install it. That is expected.

The package is ESM-only by design. Use `import` in an ESM config file such as `eslint.config.mjs`.

## Usage

```js
// eslint.config.mjs
import config from '@jakezneal/eslint-config';

export default config;
```

The default export is the array from `@jakezneal/eslint-config-vue`: the basic configs, then the Vue config. Use it directly, or spread it into your own array. Never put it inside another array as one element:

```js
export default config; // right
export default [...config]; // right
export default [config]; // wrong: TypeError: Unexpected array.
```

## What it covers

- `.ts`, `.tsx`, `.mts` and `.cts` files, and every `<script>` and `<script setup>` block in `.vue` files, get the rules from `@jakezneal/eslint-config-basic`: typescript-eslint's recommended rules, an enum ban, `@typescript-eslint/no-explicit-any`, `@typescript-eslint/explicit-module-boundary-types` and `func-style`.
- `.vue` files also get the Vue and accessibility rules.
- Every script block is parsed by typescript-eslint's parser without type information, so no `tsconfig.json`, `parserOptions.project` or `projectService` is needed. A script block without `lang="ts"` gets a `vue/block-lang` error, and `lang="tsx"` isn't supported.
- JavaScript files get no rules and no errors.

The Vue README has the details, including how to customise rules.

## Config order

A config that sets a parser, such as `tseslint.configs.strict`, goes before `...config`, or is scoped to `**/*.{ts,tsx,mts,cts}` so it never reaches `.vue` files. After `...config`, or with a `.vue` glob in `files`, it replaces the Vue parser and every `.vue` file fails with `Parsing error`.

```js
// Wrong: .vue files fail with a parsing error
export default [...config, ...tseslint.configs.strict];

// Right
export default [...tseslint.configs.strict, ...config];
```
