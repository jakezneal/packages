# @jakezneal/oxlint-config

Shared oxlint config for TypeScript projects.

It carries the rules from `@jakezneal/eslint-config-basic` that oxlint has, plus `jakezneal/no-enum`, which reports `enum`, `const enum` and `declare enum` and asks for an `as const` object with a derived `<Name>Type` union instead. The rule comes from a JS plugin, exported as `@jakezneal/oxlint-config/plugin`.

## Usage

```ts
// oxlint.config.ts
import config from '@jakezneal/oxlint-config';
import { defineConfig } from 'oxlint';

export default defineConfig({ extends: [config] });
```

Node 22.18 or later is needed to load a TypeScript config file. If the package has no `"type": "module"`, Node prints a warning for each run.

## Left out

- The formatting rules (`arrow-parens`, `comma-dangle`, `indent`, `quotes`, `semi` and the like) and `no-floating-decimal`, which Prettier covers.
- `no-restricted-syntax`, which `jakezneal/no-enum` replaces.
- `dot-notation`, which oxlint only offers as a type-aware rule.
- `import/extensions`, because TypeScript and bundler projects usually import relative files without an extension.
