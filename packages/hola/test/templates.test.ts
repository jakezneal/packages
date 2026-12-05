import { describe, expect, test } from 'vitest';
import reactSpec from '../src/commands/make-component/frameworks/react/templates/Component.spec.tsx';
import reactStories from '../src/commands/make-component/frameworks/react/templates/Component.stories.tsx';
import reactComponent from '../src/commands/make-component/frameworks/react/templates/Component.tsx';
import vueSpec from '../src/commands/make-component/frameworks/vue/templates/Component.spec.ts';
import vueStories from '../src/commands/make-component/frameworks/vue/templates/Component.stories.ts';
import vueComponent from '../src/commands/make-component/frameworks/vue/templates/Component.vue';
import type { TemplateData } from '../src/commands/make-component/types';
import {
    generateTemplateData,
    readStorybookMajor,
} from '../src/commands/make-component/utils';

type Template = (value: TemplateData) => string;

const dataFor = (storybookMajor: number | undefined): TemplateData =>
    generateTemplateData({
        componentName: 'UserCard',
        componentPath: 'ui/UserCard',
        storybookMajor,
    });

const majorFromRange = (range: string | undefined): number | undefined =>
    readStorybookMajor({
        devDependencies: range === undefined ? {} : { storybook: range },
    });

const templates = [
    ['vue', 'Component.vue', vueComponent],
    ['vue', 'Component.stories.ts', vueStories],
    ['vue', 'Component.spec.ts', vueSpec],
    ['react', 'Component.tsx', reactComponent],
    ['react', 'Component.stories.tsx', reactStories],
    ['react', 'Component.spec.tsx', reactSpec],
] satisfies [string, string, Template][];

describe('generateTemplateData', () => {
    test('gives the case variants of a multi-word name', () => {
        expect(dataFor(9).component.name).toEqual({
            pascal: 'UserCard',
            kebab: 'user-card',
            camel: 'userCard',
        });
    });

    test('gives the case variants of a prefixed name', () => {
        expect(
            generateTemplateData({
                componentName: 'ExtUserCard',
                componentPath: 'ui/ExtUserCard',
                storybookMajor: 9,
            }).component.name,
        ).toEqual({
            pascal: 'ExtUserCard',
            kebab: 'ext-user-card',
            camel: 'extUserCard',
        });
    });

    test.each([
        [8, false],
        [undefined, false],
        [9, true],
        [10, true],
        [11, true],
    ])('sets storybookV9 for major %s to %s', (major, expected) => {
        expect(dataFor(major).storybookV9).toBe(expected);
    });
});

describe('golden copies', () => {
    describe.each(templates)('%s %s', (framework, file, template) => {
        test.each([
            [9, true],
            [8, false],
        ])('Storybook %i', (major, storybookV9) => {
            expect(template(dataFor(major))).toMatchSnapshot(
                `${framework} ${file} storybookV9=${storybookV9}`,
            );
        });
    });
});

describe('T-15: Storybook imports follow the installed major', () => {
    test.each([
        ['^8.6.9', '@storybook/vue3', '@storybook/react'],
        ['latest', '@storybook/vue3', '@storybook/react'],
        [undefined, '@storybook/vue3', '@storybook/react'],
        ['^9.1.0', '@storybook/vue3-vite', '@storybook/react-vite'],
        ['^10.1.10', '@storybook/vue3-vite', '@storybook/react-vite'],
        ['^11.0.2', '@storybook/vue3-vite', '@storybook/react-vite'],
    ])('range %s', (range, vuePackage, reactPackage) => {
        const data = dataFor(majorFromRange(range));

        const specifier = (source: string): string | undefined =>
            source.match(/from '(@storybook\/[a-z0-9-]+)'/)?.[1];

        expect(specifier(vueStories(data))).toBe(vuePackage);
        expect(specifier(vueSpec(data))).toBe(vuePackage);
        expect(specifier(reactStories(data))).toBe(reactPackage);
        expect(specifier(reactSpec(data))).toBe(reactPackage);
    });
});

describe('T-22: generated components and specs', () => {
    const data = dataFor(9);

    test('the Vue component calls defineProps without assigning it', () => {
        const source = vueComponent(data);

        expect(source).toMatch(/^\s*defineProps<UserCardProps>\(\);$/m);
        expect(source).not.toMatch(/=\s*defineProps/);
        expect(source).toContain('export interface UserCardProps');
        expect(source).not.toContain('{};');
    });

    test.each([
        ['Vue', vueSpec],
        ['React', reactSpec],
    ])('the %s spec has one test using expect and wrapper', (_name, spec) => {
        const source = spec(data);

        expect(source.match(/\btest\(/g)).toHaveLength(1);
        expect(source).toContain('expect(');
        expect(source).toContain('wrapper');
    });

    test('the React spec does not use screen', () => {
        expect(reactSpec(data)).not.toContain('screen');
    });
});

describe('T-26: generated stories', () => {
    const data = dataFor(9);

    test('the Vue stories render takes only the args', () => {
        const source = vueStories(data);
        const render = source.slice(
            source.indexOf('render:'),
            source.indexOf('} satisfies'),
        );

        expect(source).toContain('render: (args: UserCardProps) =>');
        expect(source).not.toMatch(/render: \(args: UserCardProps,/);
        expect(render).not.toContain('argTypes');
        expect(render).not.toContain('props:');
        expect(source).not.toContain('argsKeys');
    });

    test('the React stories render returns the component with a semicolon', () => {
        expect(reactStories(data)).toContain('return <UserCard {...args} />;');
    });
});
