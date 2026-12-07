# @jakezneal/eslint-config-vue

## 0.4.0

### Minor Changes

- fd5dffe: Declared eslint ^9.30.1 as a peer dependency and narrowed the typescript peer to >=4.8.4 <6.1.0, the versions @typescript-eslint/parser supports
- 22c1880: Built on eslint-config-basic and made TypeScript-only: the default export is an array of basic's configs, also applied to `.vue` scripts, then the Vue config (use `export default vue` or `...vue`; `[vue]` throws). Every `<script>` block is parsed by typescript-eslint's parser and a block without `lang="ts"` gets a `vue/block-lang` error. `.ts` files get basic's rules. `@typescript-eslint/parser` is no longer a dependency and `typescript-eslint` ^8.74.0 is a new required peer
- 05a8ef1: Shipped ESM-only, built with tsdown
- fd5dffe: Declared Node 22.13.0 or later in engines. Breaking for projects on Node 18 or 20, which are end of life

### Patch Changes

- eb844e4: Registered the vuejs-accessibility plugin from its default export instead of its flat config's second entry
- fd5dffe: Added a description, keywords, homepage and issue links, the changelog and the MIT licence file to the published package, and declared sideEffects
- cd9b420: Updated eslint-plugin-vue to 10.13.0 and eslint-plugin-vuejs-accessibility to 2.6.3, which needs the globals peer (installed automatically by npm 7+ and pnpm)
- Updated dependencies [fd5dffe]
- Updated dependencies [e76e32c]
- Updated dependencies [05a8ef1]
- Updated dependencies [fd5dffe]
- Updated dependencies [fd5dffe]
    - @jakezneal/eslint-config-basic@0.2.0

## 0.3.0

### Minor Changes

- ae23d7f: Fixed the Vue ESLint config crash with eslint-plugin-vue 10 and made it lint Vue single-file components
- 10e438a: Added TypeScript parsing for Vue components, with typescript as a required peer, and documented usage

## 0.2.0

### Minor Changes

- Removed vue/component-name-in-template-casing rule
