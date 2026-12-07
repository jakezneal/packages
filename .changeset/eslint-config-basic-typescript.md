---
'@jakezneal/eslint-config-basic': minor
---

Made the config TypeScript-only: it is now an array (use `...basic`, `[basic]` throws), includes typescript-eslint recommended for `.ts`, `.tsx`, `.mts` and `.cts` files only (no rules for JavaScript or `.vue` files), turns `no-var`, `prefer-const` and unused variables into errors in TypeScript files, adds the enum ban, `@typescript-eslint/no-explicit-any`, `@typescript-eslint/explicit-module-boundary-types` and `func-style` `expression` rules, and requires the new peers `typescript-eslint` ^8.74.0 and `typescript` >=4.8.4 <6.1.0
