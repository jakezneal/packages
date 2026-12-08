---
name: make-component
description: Create a new UI component with the Hola generator, then fill in the component, its Storybook story and its spec. Use when asked to add, create or scaffold a component in a project that has Hola (a `.hola.config.*` file or the `@jakezneal/hola` dependency).
metadata:
    primer-rule-sets: hola
---

# Make a component

Hola writes the component, story and spec files in the project's own shape. Run it instead of copying a sibling component by hand, so the new files match what the generator produces.

## Steps

1. **Look for an existing component** that already does the job. Extend it instead of adding a near-duplicate.
2. **Read the Hola config** (`.hola.config.*`): `framework`, `defaultPath`, `prefix`, and `features.storybook` and `features.tests`, which decide which files Hola writes.
3. **Pick the group folder** from the folders that already exist under `defaultPath`, by the component's role. A component that belongs to one feature goes in that feature's folder. If nothing fits, use the project's catch-all folder if it has one, otherwise ask. Do not invent a new top-level group without asking.
4. **Choose a PascalCase name** that follows the sibling components. Without a configured `prefix`, the name must be at least two words (`AppAlert`, not `Alert`), or Hola exits 1. If a `prefix` is configured, Hola adds it, so never type it yourself.
5. **Check that the target folder does not exist.** It is `<defaultPath>/<group>/<prefix><Name>/`, with the prefix only if one is configured. Hola overwrites existing files without asking, even with `--skip-confirmation`, so a second run on the same name destroys edits.
6. **Run Hola without prompts**, with the path relative to `defaultPath`:

    ```sh
    <hola command> <group>/<Name> --skip-confirmation
    ```

    Find `<hola command>` in this order:
    - the command written in `AGENTS.md`;
    - a `make:component` script in `package.json` (`<package manager> run make:component`, and with npm put `--` before the arguments);
    - `pnpm exec hola make:component`, `yarn hola make:component`, `npx @jakezneal/hola make:component` or `bunx @jakezneal/hola make:component`.

    Always use the scoped name `@jakezneal/hola` with `npx` or `bunx`. The unscoped `hola` on npm is an unrelated package.

7. **Fill in the generated files.**
    - Component: export a `<Name>Props` type, declare return types, and use the project's styling and design-system components.
    - Story and spec: follow the `component-tests-and-stories` skill if it is installed. Otherwise write one story per visually distinct variant, and test every prop, state and interaction as a user would.
8. **Verify** with the Definition of Done in `AGENTS.md`, and run the new spec on its own first.

## Do not

- Edit `.hola/` or `.hola.config.*` to make a component fit.
- Delete or hand-rename files from an earlier run or someone else's work. If you named a component wrongly in this same task, you may delete the files you just generated and re-run Hola with the right name. If the name is in doubt, ask.
- Leave the generated placeholder content in place. Every prop, story and test must describe the real component.

## Report

List the files created, the group folder you chose and why, and the checks you ran.
