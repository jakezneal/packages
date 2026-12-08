import { RuleTester } from 'oxlint/plugins-dev';
import { describe, expect, test } from 'vitest';
import plugin, { noEnum } from '../src/plugin';

RuleTester.describe = describe;
RuleTester.it = test;

const ruleTester = new RuleTester({
    languageOptions: { parserOptions: { lang: 'ts' } },
});

describe('plugin', () => {
    test('registers no-enum under the jakezneal name', () => {
        expect(plugin.meta?.name).toBe('jakezneal');
        expect(plugin.rules['no-enum']).toBe(noEnum);
    });
});

ruleTester.run('no-enum', noEnum, {
    valid: [
        "export const Colour = { Red: 'red' } as const;",
        'export type ColourType = (typeof Colour)[keyof typeof Colour];',
    ],
    invalid: [
        { code: 'enum Colour { Red }', errors: [{ messageId: 'noEnum' }] },
        {
            code: 'const enum Colour { Red }',
            errors: [{ messageId: 'noEnum' }],
        },
        {
            code: 'declare enum Colour { Red }',
            errors: [{ messageId: 'noEnum' }],
        },
        {
            code: 'export enum Colour { Red }',
            errors: [
                {
                    message:
                        'Use an `as const` object with a derived `<Name>Type` union instead of an enum.',
                    line: 1,
                },
            ],
        },
    ],
});
