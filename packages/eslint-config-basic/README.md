# `@jakezneal/eslint-config-basic`

Base flat ESLint config for TypeScript projects. It parses TypeScript itself, includes typescript-eslint's recommended rules, and adds an enum ban, a ban on `any`, return types on exported functions and function expressions in place of function declarations.

It lints TypeScript files only (`.ts`, `.tsx`, `.mts` and `.cts`). JavaScript files (`.js`, `.mjs` and `.cjs`) and other files such as `.vue` get no rules from it, and JavaScript-only projects aren't supported. Add your own config for those files. For Vue projects, use [`@jakezneal/eslint-config-vue`](../eslint-config-vue/README.md), which builds on this config and applies it to `.vue` scripts.

## Installation

```sh
pnpm add -D @jakezneal/eslint-config-basic eslint@^9 typescript-eslint "typescript@<6.1"
```

The peer dependencies are:

- `eslint` (`^9.30.1`)
- `typescript` (`>=4.8.4 <6.1.0`)
- `typescript-eslint` (`^8.74.0`)

Your project provides its own copies, so there is one copy of the typescript-eslint plugin. `typescript` loads as soon as the config loads, so without it ESLint stops with `Cannot find module 'typescript'` before it lints anything.

ESLint 10 and TypeScript 7 aren't supported yet. The package is ESM-only by design. Use `import` in an ESM config file such as `eslint.config.mjs`.

## Usage

```js
// eslint.config.mjs
import basic from '@jakezneal/eslint-config-basic';

export default basic;
```

The default export is an array of config objects. Use it directly, or spread it into your own array. Never put it inside another array as one element:

```js
export default basic; // right
export default [...basic, { rules: {} }]; // right
export default [basic]; // wrong: TypeError: Unexpected array.
```

Every object in it has a `files` key limited to TypeScript files, so it never sets a parser for other files.

## Rules

All of these apply to TypeScript files only.

| Rule                                                | Setting                                        | What it does                                                                                                                     |
| --------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `no-restricted-syntax`                              | `error`, with the selector `TSEnumDeclaration` | Bans `enum` and `const enum`. Use an `as const` object with a derived `<Name>Type` union instead.                                |
| `@typescript-eslint/no-explicit-any`                | `error`                                        | Bans `any`. Use `unknown` and narrow it.                                                                                         |
| `@typescript-eslint/explicit-module-boundary-types` | `error`                                        | Exported functions need return types and typed parameters. Functions that aren't exported are exempt.                            |
| `func-style`                                        | `error`, `expression`                          | Reports `function` declarations, exported or not. Arrows, function expressions, `export default function` and overloads are not. |

Typescript-eslint's recommended rules (without type information) also apply, so unused variables are reported once, as `@typescript-eslint/no-unused-vars`, and `no-var` and `prefer-const` are errors. `no-duplicate-imports` allows an `import type` next to a value import from the same module. The other rules are mostly core ESLint rules set to warn, including formatting rules that conflict with Prettier.

## Customising

A `no-restricted-syntax` setting in your own config replaces the enum ban, because ESLint doesn't merge rule options. To keep the ban and add your own selector, repeat the selector:

```js
export default [
    ...basic,
    {
        files: ['**/*.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector: 'TSEnumDeclaration',
                    message: 'Use an `as const` object instead of an enum.',
                },
                { selector: 'DebuggerStatement', message: 'No debugger.' },
            ],
        },
    },
];
```

To add more typescript-eslint configs, put them after basic. Basic registers the plugin, so there is no "Cannot redefine plugin" error. Scope them to TypeScript files with `defineConfig` so they don't set a parser for other files:

```js
import { defineConfig } from 'eslint/config';
import basic from '@jakezneal/eslint-config-basic';
import tseslint from 'typescript-eslint';

export default defineConfig(basic, {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [tseslint.configs.strict],
});
```

Scope any override of a `@typescript-eslint/*` or `import/*` rule to TypeScript files. Basic registers those plugins for TypeScript files only, so an unscoped rule object makes ESLint throw `Could not find plugin` on JavaScript files, including your own `eslint.config.mjs`:

```js
export default [
    ...basic,
    {
        files: ['**/*.{ts,tsx,mts,cts}'],
        rules: { '@typescript-eslint/no-inferrable-types': 'error' },
    },
];
```

If you use Prettier, turn off the formatting rules that conflict with it. They include `indent`, `quotes`, `operator-linebreak`, `template-curly-spacing` and `space-before-function-paren`, and others may conflict too. `import/extensions` also conflicts with the TypeScript import style. Scope these overrides to TypeScript files as well.
