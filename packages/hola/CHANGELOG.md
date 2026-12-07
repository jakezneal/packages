# @jakezneal/hola

## 1.11.1

### Patch Changes

- 95c3075: Moved the prompt and package.json helpers into @jakezneal/cli-kit

## 1.11.0

### Minor Changes

- 769e3b3: Shipped ESM-only, built with tsdown
- fd5dffe: Declared Node 22.13.0 or later in engines. Breaking for projects on Node 18 or 20, which are end of life

### Patch Changes

- 4e2202d: Made make:component treat backslashes as path separators and reject paths whose .. segments climb out of their folder
- baac72d: Fixed Hola's --version and --help showing the project's name and version, and crashing when the project's package.json is missing or invalid
- 26f2cf8: Fixed the folders make:component writes to, and made it reject absolute component paths
- 94ff725: Typed the templates that make:component --eject writes, with a JSDoc annotation that uses MakeComponentTemplateData from @jakezneal/hola
- 13db920: Made Hola exit non-zero when it fails or can't ask a question, and report a missing config file
- 40769ce: Showed the detected framework hint in one pair of brackets, and read a package.json that starts with a byte order mark
- 4791b14: Made init and make:component carry on when package.json is missing or invalid
- e7346bd: Fixed the Vue stories that make:component generates under Storybook 11, and a missing semicolon in React stories
- 07e8f1e: Fixed unused variables in the components and spec files that make:component generates
- fd5dffe: Removed sideEffects: false, because importing Hola runs the CLI
- fd5dffe: Added a description, keywords, homepage and issue links, the changelog and the MIT licence file to the published package, and declared sideEffects
- cd9b420: Updated c12 to 3.3.4
- b0c6709: Updated @clack/prompts to 1.9.0 and citty to 0.2.2. Select prompts show a keyboard hint, `hola -v` prints the version, and command errors no longer show an ERROR banner

## 1.10.2

### Patch Changes

- 4a6ed0e: Fixed Storybook version detection for make:component, which no longer crashes when the storybook package is missing

## 1.10.1

### Patch Changes

- 420b9c4: Fixed existing lint violations without changing behaviour

## 1.10.0

### Minor Changes

- Add a `skipConfirmation` flag to `make:component` that bypasses the name and path confirmation prompt, enabling non-interactive usage (e.g. AI agents).

## 1.9.3

### Patch Changes

- Added Storybook version destructure to detection guard

## 1.9.2

### Patch Changes

- Swapped to interface for consistency

## 1.9.1

### Patch Changes

- Fixed import path

## 1.9.0

### Minor Changes

- Added Storybook V9 support

## 1.8.0

### Minor Changes

- Updated default story name

## 1.7.2

### Patch Changes

- Fixed eject path

## 1.7.1

### Patch Changes

- Fixed incorrect path when a subfolder is specified

## 1.7.0

### Minor Changes

- Added checks for component prefix and adjusted functionality of prefix arg

## 1.6.2

### Patch Changes

- Added file extension to import

## 1.6.1

### Patch Changes

- Added Windows check

## 1.6.0

### Minor Changes

- Added framework selection

## 1.5.1

### Patch Changes

- Fixed issue with provided component names not being used

## 1.5.0

### Minor Changes

- Added component name check

## 1.4.3

### Patch Changes

- Fixed incorrect ejected path

## 1.4.2

### Patch Changes

- Fixed template paths for eject command

## 1.4.1

### Patch Changes

- Updated import order

## 1.4.0

### Minor Changes

- Added prefix config option

## 1.3.0

### Minor Changes

- Added default path config option

## 1.2.0

### Minor Changes

- Added ability to eject templates and tidied some bits up

## 1.1.0

### Minor Changes

- Added meta data to CLI and template data type export

## 1.0.1

### Patch Changes

- Updated Vue component script tag attribute order
