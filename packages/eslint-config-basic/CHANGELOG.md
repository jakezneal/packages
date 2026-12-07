# @jakezneal/eslint-config-basic

## 0.2.0

### Minor Changes

- fd5dffe: Declared eslint ^9.30.1 as a peer dependency
- e76e32c: Made the config TypeScript-only: it is now an array (use `...basic`, `[basic]` throws), includes typescript-eslint recommended for `.ts`, `.tsx`, `.mts` and `.cts` files only (no rules for JavaScript or `.vue` files), turns `no-var`, `prefer-const` and unused variables into errors in TypeScript files, adds the enum ban, `@typescript-eslint/no-explicit-any`, `@typescript-eslint/explicit-module-boundary-types` and `func-style` `expression` rules, and requires the new peers `typescript-eslint` ^8.74.0 and `typescript` >=4.8.4 <6.1.0
- 05a8ef1: Shipped ESM-only, built with tsdown
- fd5dffe: Declared Node 22.13.0 or later in engines. Breaking for projects on Node 18 or 20, which are end of life

### Patch Changes

- fd5dffe: Added a description, keywords, homepage and issue links, the changelog and the MIT licence file to the published package, and declared sideEffects

## 0.1.1

### Patch Changes

- 420b9c4: Fixed existing lint violations without changing behaviour
