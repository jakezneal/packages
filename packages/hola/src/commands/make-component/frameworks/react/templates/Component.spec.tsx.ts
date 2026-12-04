import type { TemplateData } from '../../../types';

export default (
    value: TemplateData,
): string => `import * as ${value.component.name.pascal} from './${value.component.name.pascal}.stories';

import { composeStories } from ${value.storybookV9 ? "'@storybook/react-vite'" : "'@storybook/react'"};
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';

const { Default } = composeStories(${value.component.name.pascal});

describe('${value.component.name.pascal}', () => {
    let wrapper: ReturnType<typeof render>;

    beforeEach(() => {
        wrapper = render(<Default />);
    });

    test('renders the default story', () => {
        expect(wrapper.container.textContent).toContain('${value.component.name.pascal}');
    });
});
`;
