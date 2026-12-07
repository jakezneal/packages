---
'@jakezneal/eslint-config-vue': minor
---

Built on eslint-config-basic and made TypeScript-only: the default export is an array of basic's configs, also applied to `.vue` scripts, then the Vue config (use `export default vue` or `...vue`; `[vue]` throws). Every `<script>` block is parsed by typescript-eslint's parser and a block without `lang="ts"` gets a `vue/block-lang` error. `.ts` files get basic's rules. `@typescript-eslint/parser` is no longer a dependency and `typescript-eslint` ^8.74.0 is a new required peer
