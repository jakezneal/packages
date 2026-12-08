---
name: component-tests-and-stories
description: Write or extend Storybook stories and component tests so every variant has a story and every prop, state and interaction has a test. Use when adding or changing a UI component, its stories or its spec, or when asked to improve component test coverage.
metadata:
    primer-rule-sets: components
---

# Component tests and stories

Stories show what a component can look like. Tests prove how it behaves. Cover both whenever a component is added or changed, so the next change has something to break.

## First

1. Find Storybook (a dependency or a `.storybook/` folder), the test runner and the testing library in `package.json`.
2. Read the reference for the framework:
    - React: [references/react.md](references/react.md). Read it when the project uses React.
    - Vue: [references/vue.md](references/vue.md). Read it when the project uses Vue.
3. Read one or two existing stories and specs. The project's conventions win over anything here.

## Stories

- Use CSF3, with `satisfies Meta<...>` on the default export.
- Write one story per visually distinct variant. These count as variants: a colour scheme, a structurally different layout, a different code path. These do not: text length alone, different data in the same layout, a pure wrapper around another component.
- Use realistic args. Never put secrets or real personal data in args.

## Tests

Cover each of these that the component has:

- every prop value that changes the output;
- every state: disabled, loading, empty, error, open and closed;
- every interaction: pointer, keyboard and focus;
- emitted events and callbacks, with the arguments they receive.

How to write them:

- Query by role and accessible name first, then by label or text. Use test ids only when nothing else identifies the element.
- Act the way a user would. Do not read component internals or private state.
- Reuse the stories with `composeStories` when the project's existing specs do.
- Keep tests deterministic: fake timers, mocked network, no real clock or randomness.
- Do not write snapshot-only tests.

## Changing an existing component

Extend its stories and tests in the same change. A breaking prop change (a rename, a removal or a changed type) needs approval before you make it.

## Verify

Run the component's spec on its own, then the whole suite. Render the stories the way the project does, for example its Storybook build or test script, so a broken story fails here and not in review.
