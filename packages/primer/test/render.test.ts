import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { renderTemplate } from '../src/render';

describe('renderTemplate', () => {
    test('replaces inline placeholders', () => {
        expect(
            renderTemplate('{{a}} and {{b}}.\n', { a: 'x', b: 'y' }, 'T.md'),
        ).toBe('x and y.\n');
    });

    test('continues a numbered list', () => {
        expect(
            renderTemplate(
                '1. one\n2. two\n{{rest}}\n\nafter\n',
                { rest: ['three', 'four'] },
                'T.md',
            ),
        ).toBe('1. one\n2. two\n3. three\n4. four\n\nafter\n');
    });

    test('continues a bulleted list', () => {
        expect(
            renderTemplate('- one\n{{rest}}\n', { rest: ['two'] }, 'T.md'),
        ).toBe('- one\n- two\n');
    });

    test('starts a bulleted list after other text', () => {
        expect(
            renderTemplate('Intro\n{{rest}}\n', { rest: ['two'] }, 'T.md'),
        ).toBe('Intro\n- two\n');
    });

    test('looks past blank lines for the list to continue', () => {
        expect(
            renderTemplate('1. one\n\n{{rest}}\n', { rest: ['two'] }, 'T.md'),
        ).toBe('1. one\n\n2. two\n');
    });

    test('removes the line of an empty list', () => {
        expect(
            renderTemplate('- one\n{{rest}}\n\nafter\n', { rest: [] }, 'T.md'),
        ).toBe('- one\n\nafter\n');
    });

    test('ends the output with exactly one newline', () => {
        expect(renderTemplate('a\n\n\n', {}, 'T.md')).toBe('a\n');
        expect(renderTemplate('a', {}, 'T.md')).toBe('a\n');
    });

    test('throws an error naming the file for an unknown placeholder', () => {
        expect(() => renderTemplate('{{nope}}', {}, 'AGENTS.md.tmpl')).toThrow(
            /AGENTS\.md\.tmpl.*nope/,
        );
    });

    test('throws an error naming the file for a list placeholder sharing its line', () => {
        expect(() =>
            renderTemplate('see {{rest}}', { rest: ['a'] }, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*rest/);
    });
});

describe('the bundled AGENTS.md template', () => {
    test('renders to the golden copy', () => {
        const source = readFileSync(
            new URL('../templates/AGENTS.md.tmpl', import.meta.url),
            'utf-8',
        );

        expect(
            renderTemplate(
                source,
                {
                    name: 'fixture-app',
                    description: 'a test fixture app',
                    techStack: 'TypeScript, Zod',
                    baselineCommands: '`pnpm run typecheck`, `pnpm run test`',
                    projectEssentials: ['Validate external data with Zod.'],
                    extraStopRules: ['Touch the billing code.'],
                    dodCommands: ['`pnpm run build` exits 0.'],
                },
                'AGENTS.md.tmpl',
            ),
        ).toMatchSnapshot();
    });
});
