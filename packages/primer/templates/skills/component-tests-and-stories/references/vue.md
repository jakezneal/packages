# Vue

Read this when the project's components use Vue. Follow the project's existing specs where they differ.

## Vue Test Utils

- Mount with `mount(Component, { props, slots, global })`. Put plugins, stubs and provided values in `global`.
- Await every change that updates the DOM: `await wrapper.setProps({ ... })`, `await wrapper.get('button').trigger('click')`, `await wrapper.get('input').setValue('text')`.
- Check events with `wrapper.emitted('name')`, or `wrapper.findComponent(Component).emitted('name')` when the component is mounted inside something else, such as a composed story. For `v-model`, check `emitted('update:modelValue')`.
- Use `flushPromises()` from `@vue/test-utils` after async work, such as a mocked request.
- Find elements by role, label or text where you can (`wrapper.find('[role="alert"]')`). Use `data-testid` only when nothing else identifies the element.
- If the project uses `@testing-library/vue` instead, follow the Testing Library habits in the React reference: roles, accessible names and `userEvent`.

## Stories in tests

`composeStories` applies a story's args and decorators:

- Storybook 9 and later: import it from `@storybook/vue3-vite` (or the framework package the project uses).
- Storybook 8: import it from `@storybook/vue3`.

## Example

```ts
import { composeStories } from '@storybook/vue3-vite';
import { mount } from '@vue/test-utils';
import { describe, expect, test } from 'vitest';
import AppAlert from './AppAlert.vue';
import * as stories from './AppAlert.stories';

const { Default, Dismissible } = composeStories(stories);

describe('AppAlert', () => {
    test('shows its message', () => {
        const wrapper = mount(Default);

        expect(wrapper.get('[role="alert"]').text()).toContain('Saved');
    });

    test('emits dismiss when the close button is pressed', async () => {
        const wrapper = mount(Dismissible);

        await wrapper.get('button').trigger('click');

        expect(wrapper.findComponent(AppAlert).emitted('dismiss')).toHaveLength(
            1,
        );
    });
});
```
