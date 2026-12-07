# @jakezneal/eslint-config

## 0.3.0

### Minor Changes

- fd5dffe: Declared eslint ^9.30.1 as a peer dependency and narrowed the typescript peer to >=4.8.4 <6.1.0, the versions @typescript-eslint/parser supports
- 22c1880: Re-exports @jakezneal/eslint-config-vue: basic's rules and typescript-eslint apply to `.vue` scripts, and scripts without `lang="ts"` get an error. Use @jakezneal/eslint-config-vue instead
- e76e32c: Built on the TypeScript-only basic config: `.ts` files are now linted with its enum, `any`, return type and `func-style` rules, JavaScript files get no basic rules, and `typescript-eslint` ^8.74.0 is a new peer dependency
- 05a8ef1: Shipped ESM-only, built with tsdown
- fd5dffe: Declared Node 22.13.0 or later in engines. Breaking for projects on Node 18 or 20, which are end of life

### Patch Changes

- fd5dffe: Added a description, keywords, homepage and issue links, the changelog and the MIT licence file to the published package, and declared sideEffects
- Updated dependencies [fd5dffe]
- Updated dependencies [eb844e4]
- Updated dependencies [22c1880]
- Updated dependencies [05a8ef1]
- Updated dependencies [fd5dffe]
- Updated dependencies [fd5dffe]
- Updated dependencies [cd9b420]
    - @jakezneal/eslint-config-vue@0.4.0

## 0.2.0

### Minor Changes

- 10e438a: Added TypeScript parsing for Vue components, with typescript as a required peer, and documented usage

### Patch Changes

- ae23d7f: Fixed the Vue ESLint config crash with eslint-plugin-vue 10 and made it lint Vue single-file components
- Updated dependencies [420b9c4]
- Updated dependencies [ae23d7f]
- Updated dependencies [10e438a]
    - @jakezneal/eslint-config-basic@0.1.1
    - @jakezneal/eslint-config-vue@0.3.0

## 0.1.2

### Patch Changes

- Updated dependencies
    - @jakezneal/eslint-config-vue@0.2.0
