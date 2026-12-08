import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { renderTemplate } from '../src/render';
import { templateVariables } from '../src/scaffold';
import {
    RuleSet,
    type DetectedContext,
    type PrimerContext,
} from '../src/types';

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

describe('renderTemplate conditional blocks', () => {
    test('keeps the lines of a true block and never outputs the markers', () => {
        expect(
            renderTemplate(
                'a\n{{#if on}}\nb\n{{/if}}\nc\n',
                { on: true },
                'T.md',
            ),
        ).toBe('a\nb\nc\n');
    });

    test('drops the lines of a false block', () => {
        expect(
            renderTemplate(
                'a\n{{#if on}}\nb\n{{/if}}\nc\n',
                { on: false },
                'T.md',
            ),
        ).toBe('a\nc\n');
    });

    test('negates with !', () => {
        expect(
            renderTemplate('{{#if !on}}\nb\n{{/if}}\n', { on: false }, 'T.md'),
        ).toBe('b\n');
        expect(
            renderTemplate(
                '{{#if !on}}\nb\n{{/if}}\nz\n',
                { on: true },
                'T.md',
            ),
        ).toBe('z\n');
    });

    test.each([
        ['a non-empty string', 'x', true],
        ['an empty string', '', false],
        ['a non-empty array', ['x'], true],
        ['an empty array', [], false],
    ])('treats %s as %s', (_label, value, shown) => {
        expect(
            renderTemplate('{{#if v}}\nb\n{{/if}}\nz\n', { v: value }, 'T.md'),
        ).toBe(shown ? 'b\nz\n' : 'z\n');
    });

    test('nests blocks', () => {
        const source = '{{#if a}}\n1\n{{#if b}}\n2\n{{/if}}\n3\n{{/if}}\n';

        expect(renderTemplate(source, { a: true, b: true }, 'T.md')).toBe(
            '1\n2\n3\n',
        );
        expect(renderTemplate(source, { a: true, b: false }, 'T.md')).toBe(
            '1\n3\n',
        );
        expect(renderTemplate(source, { a: false, b: true }, 'T.md')).toBe(
            '\n',
        );
    });

    test('continues a list placeholder inside a block from the list above it', () => {
        expect(
            renderTemplate(
                '1. one\n{{#if on}}\n{{rest}}\n{{/if}}\n',
                { on: true, rest: ['two'] },
                'T.md',
            ),
        ).toBe('1. one\n2. two\n');
    });

    test('continues a list placeholder after a dropped block', () => {
        expect(
            renderTemplate(
                '- one\n{{#if on}}\n- hidden\n{{/if}}\n{{rest}}\n',
                { on: false, rest: ['two'] },
                'T.md',
            ),
        ).toBe('- one\n- two\n');
    });

    test('throws for an unknown condition key', () => {
        expect(() =>
            renderTemplate('{{#if nope}}\n{{/if}}\n', {}, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*nope/);
    });

    test('throws for an unclosed block', () => {
        expect(() =>
            renderTemplate('{{#if on}}\nb\n', { on: true }, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*unclosed/i);
    });

    test('throws for a stray close', () => {
        expect(() =>
            renderTemplate('b\n{{/if}}\n', {}, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*{{\/if}}/);
    });

    test('throws for a boolean used inline or as a list', () => {
        expect(() =>
            renderTemplate('x {{on}}\n', { on: true }, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*on/);
        expect(() =>
            renderTemplate('{{on}}\n', { on: true }, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*on/);
    });

    test('throws for an unknown placeholder inside a skipped block', () => {
        expect(() =>
            renderTemplate(
                '{{#if on}}\n{{nope}}\n{{/if}}\n',
                { on: false },
                'AGENTS.md.tmpl',
            ),
        ).toThrow(/AGENTS\.md\.tmpl.*nope/);
    });

    test.each([
        ['an opening marker with trailing text', '{{#if on}} text\n'],
        ['an else marker', '{{else}}\n'],
        ['an opening marker with two names', '{{#if on off}}\n'],
        ['an unclosed placeholder', 'before {{name\n'],
    ])('throws for %s on a shown line', (_label, source) => {
        expect(() =>
            renderTemplate(source, { on: true, off: true }, 'AGENTS.md.tmpl'),
        ).toThrow(/AGENTS\.md\.tmpl.*\{\{/);
    });

    test('throws for a malformed marker inside a skipped block', () => {
        expect(() =>
            renderTemplate(
                '{{#if on}}\n{{else}}\n{{/if}}\n',
                { on: false },
                'AGENTS.md.tmpl',
            ),
        ).toThrow(/AGENTS\.md\.tmpl.*\{\{else\}\}/);
    });
});

const bundled = (name: string): string =>
    readFileSync(new URL(`../templates/${name}`, import.meta.url), 'utf-8');

const baseContext = {
    name: 'fixture-app',
    description: 'a test fixture app',
    techStack: ['TypeScript'],
    ruleSets: [],
    layout: [],
    commands: [],
    projectEssentials: [],
    extraStopRules: [],
    toolingConfig: [],
    baselineCommands: [],
    dodCommands: [],
    extraDoneChecks: [],
    commits: [],
    skills: [],
} satisfies PrimerContext;

const noDetected = {
    dependencyFiles: [],
    holaCommand: 'npx @jakezneal/hola make:component',
};

const renderAgents = (
    context: PrimerContext,
    detected: Pick<DetectedContext, 'dependencyFiles' | 'holaCommand'>,
): string =>
    renderTemplate(
        bundled('AGENTS.md.tmpl'),
        templateVariables(context, detected),
        'AGENTS.md.tmpl',
    );

describe('the bundled AGENTS.md template', () => {
    test('renders a TypeScript React app to the golden copy', () => {
        expect(
            renderAgents(
                {
                    ...baseContext,
                    techStack: ['React', 'TypeScript', 'Zod'],
                    ruleSets: [
                        'typescript',
                        'components',
                        'zod',
                        'migrations',
                        'auth',
                        'hola',
                        'changesets',
                    ],
                    purpose: 'The storefront and its component library.',
                    layout: ['`src/`: the application', '`ui/`: components'],
                    commands: ['`pnpm run dev`: start the dev server'],
                    writingStyle: 'British English.',
                    projectEssentials: ['Use the design tokens.'],
                    extraStopRules: ['Touch the billing code.'],
                    toolingConfig: [
                        'tsconfig.json',
                        'eslint.config.mjs',
                        '.storybook/',
                    ],
                    baselineCommands: ['pnpm run typecheck', 'pnpm run test'],
                    dodCommands: ['pnpm run build'],
                    extraDoneChecks: ['The story renders in Storybook.'],
                    commits: ['Use a gitmoji prefix.', 'Write past tense.'],
                },
                {
                    dependencyFiles: ['package.json'],
                    holaCommand: 'pnpm run make:component',
                },
            ),
        ).toMatchSnapshot();
    });

    test('renders a Go service to the golden copy', () => {
        expect(
            renderAgents(
                {
                    ...baseContext,
                    techStack: ['Go'],
                    ruleSets: ['go', 'migrations', 'auth'],
                    layout: ['`cmd/`: entry points'],
                    commands: ['`make run`: start the API'],
                    baselineCommands: [
                        'make build',
                        'go vet ./...',
                        'make test',
                    ],
                    toolingConfig: ['.golangci.yml', 'Makefile'],
                },
                { ...noDetected, dependencyFiles: ['go.mod'] },
            ),
        ).toMatchSnapshot();
    });

    test('renders a Terraform project to the golden copy', () => {
        expect(
            renderAgents(
                {
                    ...baseContext,
                    techStack: ['Terraform'],
                    ruleSets: ['terraform'],
                    baselineCommands: [
                        'terraform fmt -check -recursive',
                        'terraform validate',
                    ],
                },
                noDetected,
            ),
        ).toMatchSnapshot();
    });

    test('renders a minimal project to the golden copy', () => {
        expect(renderAgents(baseContext, noDetected)).toMatchSnapshot();
    });

    test.each(Object.values(RuleSet))('has a {{#if %s}} block', (ruleSet) => {
        expect(bundled('AGENTS.md.tmpl')).toContain(`{{#if ${ruleSet}}}`);
    });
});
