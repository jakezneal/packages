# React

Read this when the project's components use React. Follow the project's existing specs where they differ.

## Testing Library

- Import `render`, `screen` and `within` from `@testing-library/react`.
- Create the user once per test with `userEvent.setup()` from `@testing-library/user-event`, and `await` every action: `await user.click(...)`, `await user.type(...)`, `await user.keyboard('{Escape}')`.
- Prefer `getByRole('button', { name: 'Save' })`. Use `queryBy*` to assert something is absent, and `findBy*` for content that appears asynchronously.
- Testing Library only unmounts between tests by itself when the test runner exposes `afterEach` globally. Otherwise call `afterEach(cleanup)`, as the example does, or later tests find duplicate elements.
- Use `vi.fn()` (or `jest.fn()`) for callbacks, then assert on the calls.
- If the project loads `@testing-library/jest-dom`, use matchers such as `toBeDisabled` and `toHaveAccessibleName`.

## Stories in tests

`composeStories` applies a story's args and decorators:

- Storybook 9 and later: import it from `@storybook/react-vite` (or the framework package the project uses).
- Storybook 8: import it from `@storybook/react`.

## Example

```tsx
import { composeStories } from '@storybook/react-vite';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import * as stories from './AppAlert.stories';

const { Default, Dismissible } = composeStories(stories);

describe('AppAlert', () => {
    afterEach(cleanup);

    test('shows its message', () => {
        render(<Default />);

        expect(screen.getByRole('alert').textContent).toContain('Saved');
    });

    test('calls onDismiss when the close button is pressed', async () => {
        const user = userEvent.setup();
        const onDismiss = vi.fn();

        render(<Dismissible onDismiss={onDismiss} />);
        await user.click(screen.getByRole('button', { name: 'Dismiss' }));

        expect(onDismiss).toHaveBeenCalledTimes(1);
    });
});
```
