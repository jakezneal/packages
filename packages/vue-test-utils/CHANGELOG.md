# @jakezneal/vue-test-utils

## 0.4.0

### Minor Changes

- 05a8ef1: Shipped ESM-only, built with tsdown
- b446b47: Fixed findAllComponentsByTestId, which never found anything, and its declarations; findComponentByTestId is now declared as possibly undefined
- fd5dffe: Declared Node 22.13.0 or later in engines. Breaking for projects on Node 18 or 20, which are end of life
- fd5dffe: Made vue and @vue/test-utils peer dependencies, so your project's copies are used, and stopped installing @types/lodash.merge. Breaking if your package manager doesn't install peers

### Patch Changes

- 2207440: Fixed findComponentByTestId and findAllComponentsByTestId not finding components with inheritAttrs: false or several root nodes
- fd5dffe: Added a description, keywords, homepage and issue links, the changelog and the MIT licence file to the published package, and declared sideEffects
- 60c468f: Exported the TestIdHelpers type, and made findComponentByTestId and findAllComponentsByTestId accept defineComponent results and typed single-file components

## 0.3.2

### Patch Changes

- 420b9c4: Fixed existing lint violations without changing behaviour

## 0.3.1

### Patch Changes

- Updated Vue Test Utils to match helpers

## 0.3.0

### Minor Changes

- Added ability to pass type into findByTestId and findAllByTestId

## 0.2.2

### Patch Changes

- Augmented @vue/test-utils to add new functions

## 0.2.1

### Patch Changes

- Fixed submodule imports not working

## 0.2.0

### Minor Changes

- Updated config to include additional files
