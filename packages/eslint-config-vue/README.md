# `@jakezneal/eslint-config-vue`

Flat ESLint config for Vue single-file components, with Vue and accessibility rules. It applies to `**/*.vue` files only.

## Installation

```sh
pnpm add -D @jakezneal/eslint-config-vue eslint@^9 "typescript@<6.1"
```

`eslint` (`^9.30.1`) is also a peer dependency, so your project provides its own copy.

`typescript` is a required peer dependency (`>=4.8.4 <6.1.0`), even in a project that has no TypeScript components. The config imports `@typescript-eslint/parser`, which loads `typescript` as soon as the config loads. Without it, ESLint stops with `Cannot find module 'typescript'` before it lints anything.

- npm 7 and later installs the peer for you. With `--legacy-peer-deps`, or a package manager that doesn't install peers, install `typescript` yourself.
- Keep the version ranges in the command above. ESLint 10 and TypeScript 7 aren't supported yet: the typescript-eslint parser refuses to load with a TypeScript version it doesn't support, and installing without the ranges can pick those versions. ESLint 9 may print a deprecation notice when you install it. That is expected.

The package is ESM-only by design. Use `import` in an ESM config file such as `eslint.config.mjs`.

## Usage

```js
// eslint.config.mjs
import vue from '@jakezneal/eslint-config-vue';

export default [vue];
```

To combine it with other configs, install them first. This example uses the basic config, which needs `typescript` and `typescript-eslint` as peers:

```sh
pnpm add -D @jakezneal/eslint-config-basic typescript-eslint "typescript@<6.1"
```

Then spread the basic config and put the Vue config after it, and after any config that sets a parser or `indent` for all files. Basic already includes typescript-eslint's recommended rules for TypeScript files:

```js
// eslint.config.mjs
import basic from '@jakezneal/eslint-config-basic';
import vue from '@jakezneal/eslint-config-vue';

export default [...basic, vue];
```

## What it covers

- Only `.vue` files. Rules for `.js` and `.ts` files come from your other configs.
- `<script>` and `<script setup>` blocks with `lang="ts"` are parsed by `@typescript-eslint/parser`. It runs without type information, so no `tsconfig.json`, `parserOptions.project` or `projectService` is needed, and no type-aware rules run.
- Script blocks without `lang` are parsed by ESLint's default parser (espree), as plain JavaScript.
- `lang="tsx"` isn't supported. Those blocks are parsed as plain JavaScript and fail on TypeScript syntax or JSX.
- Rules come from `eslint-plugin-vue` and `eslint-plugin-vuejs-accessibility`. The config enables no core ESLint rules and no typescript-eslint rules. It only turns core `indent` off for `.vue` files.

## Config order

The Vue config must come after any config that sets a parser or `indent` for all files, such as `tseslint.configs.recommended`. A config without a `files` key that comes later replaces the Vue parser, and every `.vue` file then fails with a fatal `Parsing error: '>' expected.`. A later config that turns on core `indent` brings back core `indent` warnings on the script lines of `.vue` files, next to `vue/script-indent`.

```js
// Wrong: .vue files fail with a parsing error
export default [vue, ...tseslint.configs.recommended];

// Right
export default [...tseslint.configs.recommended, vue];
```

## Export shape

The default export is one config object, not an array. Use it as an element of the config array, and never spread it:

```js
export default [...basic, vue]; // right
export default [...vue]; // wrong: TypeError: vue is not iterable
export default [[vue]]; // wrong: TypeError: Unexpected array.
```

ESLint also accepts the object on its own (`export default vue;`), but the array form shows where it sits next to other configs.
