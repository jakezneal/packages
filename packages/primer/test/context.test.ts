import { describe, expect, test } from 'vitest';
import {
    PrimerContextError,
    parsePrimerContext,
    resolveContext,
} from '../src/context';
import type { DetectedContext } from '../src/types';

const detected = {
    name: 'detected-app',
    packageManager: 'pnpm',
    techStack: ['TypeScript'],
    projectEssentials: ['Detected essential.'],
    baselineCommands: ['pnpm run test'],
    dodCommands: ['pnpm run build'],
} satisfies DetectedContext;

const problemsOf = (value: unknown): string[] => {
    try {
        parsePrimerContext(value);
    } catch (error) {
        if (error instanceof PrimerContextError) {
            return error.problems;
        }

        throw error;
    }

    return [];
};

describe('parsePrimerContext', () => {
    test('accepts every known key', () => {
        const context = {
            name: 'app',
            description: 'a thing',
            techStack: ['Vue'],
            projectEssentials: ['One.'],
            extraStopRules: ['Two.'],
            baselineCommands: ['npm run test'],
            dodCommands: ['npm run build'],
            skills: ['example-skill'],
        };

        expect(parsePrimerContext(context)).toEqual(context);
    });

    test('trims text values', () => {
        expect(
            parsePrimerContext({ name: ' app ', techStack: [' Vue '] }),
        ).toEqual({
            name: 'app',
            techStack: ['Vue'],
        });
    });

    test.each([
        ['null', null],
        ['an array', []],
        ['a string', 'x'],
    ])('rejects %s', (_label, value) => {
        expect(problemsOf(value)).toEqual(['context must be a JSON object']);
    });

    test('rejects an unknown key', () => {
        expect(problemsOf({ nope: 1 })).toEqual(['Unknown key "nope"']);
    });

    test.each([
        ['a number for a text value', { name: 1 }],
        ['a string for a list', { techStack: 'Vue' }],
        ['a number in a list', { techStack: [1] }],
    ])('rejects %s', (_label, value) => {
        expect(problemsOf(value)).toHaveLength(1);
    });

    test.each([
        ['an empty text value', { description: '' }],
        ['a blank text value', { description: '   ' }],
        ['a multi-line text value', { description: 'a\nb' }],
        ['an empty list item', { extraStopRules: [''] }],
        ['a multi-line list item', { dodCommands: ['a\r\nb'] }],
    ])('rejects %s', (_label, value) => {
        expect(problemsOf(value)).toHaveLength(1);
    });

    test.each(['Bad_Name', '-leading', '../escape', 'a/b', '', 'x'.repeat(65)])(
        'rejects the skill name %j',
        (skill) => {
            expect(problemsOf({ skills: [skill] })).toHaveLength(1);
        },
    );

    test('reports every problem together', () => {
        expect(problemsOf({ nope: 1, name: 2 })).toHaveLength(2);
    });
});

describe('resolveContext', () => {
    test('fills the gaps from detection and gives a skills default', () => {
        expect(resolveContext(detected, { description: 'a thing' })).toEqual({
            name: 'detected-app',
            description: 'a thing',
            techStack: ['TypeScript'],
            projectEssentials: ['Detected essential.'],
            extraStopRules: [],
            baselineCommands: ['pnpm run test'],
            dodCommands: ['pnpm run build'],
            skills: [],
        });
    });

    test('lets later layers win and arrays replace', () => {
        const context = resolveContext(
            detected,
            { description: 'from context', techStack: ['Vue', 'Zod'] },
            { description: 'from a flag', techStack: ['React'] },
        );

        expect(context.description).toBe('from a flag');
        expect(context.techStack).toEqual(['React']);
    });

    test('an empty array replaces the detected one', () => {
        expect(
            resolveContext(detected, {
                description: 'a',
                projectEssentials: [],
            }).projectEssentials,
        ).toEqual([]);
    });

    test('ignores undefined values', () => {
        expect(
            resolveContext(detected, { description: 'a', name: undefined })
                .name,
        ).toBe('detected-app');
    });

    test('names a missing description', () => {
        expect(() => resolveContext(detected)).toThrow(PrimerContextError);
        expect(() => resolveContext(detected)).toThrow(/--description/);
    });

    test('names an empty tech stack', () => {
        expect(() =>
            resolveContext(
                { ...detected, techStack: [] },
                { description: 'a' },
            ),
        ).toThrow(/--stack/);
    });

    test('exposes every problem on the error', () => {
        try {
            resolveContext({ ...detected, techStack: [] });
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(PrimerContextError);
            expect((error as PrimerContextError).problems).toHaveLength(2);
        }
    });
});
