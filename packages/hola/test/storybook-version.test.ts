import { describe, expect, test } from 'vitest';
import {
    parseStorybookMajor,
    readStorybookMajor,
} from '../src/commands/make-component/utils';

describe('parseStorybookMajor', () => {
    test.each([
        ['8', 8],
        ['8.6.14', 8],
        ['^8.6.9', 8],
        ['~8.1.19', 8],
        ['9.1.2', 9],
        ['^9.0.0', 9],
        ['~9.0.5', 9],
        ['10.0.0', 10],
        ['^10.1.10', 10],
        ['^11.0.2', 11],
        ['workspace:^9.0.0', 9],
        ['npm:storybook@^10.0.0', 10],
        ['9 || 10', 9],
    ])('reads major %s as %i', (range, major) => {
        expect(parseStorybookMajor(range)).toBe(major);
    });

    test.each(['latest', 'workspace:*', 'catalog:', '<9'])(
        'gives no major for the unreadable range %s',
        (range) => {
            expect(parseStorybookMajor(range)).toBeUndefined();
        },
    );
});

describe('readStorybookMajor', () => {
    test('gives no major when the storybook package itself is not listed', () => {
        expect(
            readStorybookMajor({
                devDependencies: { '@storybook/vue3': '^8.6.14' },
            }),
        ).toBeUndefined();
    });

    test('reads devDependencies before dependencies', () => {
        expect(
            readStorybookMajor({
                dependencies: { storybook: '^8.6.14' },
                devDependencies: { storybook: '^9.0.0' },
            }),
        ).toBe(9);
    });

    test.each([
        ['a number for storybook', { devDependencies: { storybook: 9 } }],
        ['null for storybook', { devDependencies: { storybook: null } }],
        ['a string devDependencies field', { devDependencies: 'storybook' }],
        ['a null devDependencies field', { devDependencies: null }],
    ])('gives no major for %s', (_label, packageJson) => {
        expect(readStorybookMajor(packageJson)).toBeUndefined();
    });
});
