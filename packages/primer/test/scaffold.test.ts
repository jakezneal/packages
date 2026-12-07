import {
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PrimerContextError, prime } from '../src/index';
import { primeFrom } from '../src/scaffold';

const fixtures = fileURLToPath(
    new URL('./fixtures/templates', import.meta.url),
);

const roots: string[] = [];

const project = (manifest: Record<string, unknown> = {}): string => {
    const dir = mkdtempSync(join(tmpdir(), 'primer-test-'));

    roots.push(dir);
    writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest));

    return dir;
};

const fixtureProject = (): string => {
    const dir = project({
        name: 'fixture-app',
        dependencies: { typescript: '^6', zod: '^3', vitest: '^5' },
        scripts: {
            typecheck: 'tsc',
            lint: 'eslint',
            test: 'vitest',
            build: 'tsdown',
        },
    });

    writeFileSync(join(dir, 'pnpm-lock.yaml'), '');

    return dir;
};

const read = (dir: string, name: string): string =>
    readFileSync(join(dir, name), 'utf-8');

const context = { description: 'a test fixture app' };

afterEach(() => {
    for (const dir of roots.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

describe('prime', () => {
    test('writes the rendered files for a detected project', async () => {
        const cwd = fixtureProject();

        const result = await prime({ cwd, context });
        const agents = read(cwd, 'AGENTS.md');

        expect(result).toEqual({
            files: { written: ['AGENTS.md', 'CLAUDE.md'], skipped: [] },
            skills: { installed: [], unchanged: [], skipped: [] },
        });
        expect(read(cwd, 'CLAUDE.md')).toBe('@AGENTS.md\n');
        expect(agents).toContain('## fixture-app rules');
        expect(agents).toContain(
            'fixture-app is a test fixture app: TypeScript, Zod, Vitest.',
        );
        expect(agents).toContain(
            'Capture a baseline before changing anything: `pnpm run typecheck`, `pnpm run lint`, `pnpm run test`.',
        );
        expect(agents).toContain('with Zod.');
        expect(agents).toContain('6. `pnpm run build` exits 0.');
        expect(agents).not.toContain('{{');
        expect(agents).not.toMatch(/\n\n\n/);
        expect(agents.endsWith('.\n')).toBe(true);
        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });

    test('leaves out the Zod line without zod', async () => {
        const cwd = project({ name: 'plain', dependencies: { vue: '^3' } });

        await prime({ cwd, context });

        expect(read(cwd, 'AGENTS.md')).not.toContain('Zod');
    });

    test('leaves out step 6 and its blank line without a build script', async () => {
        const cwd = project({ name: 'plain', dependencies: { vue: '^3' } });

        await prime({ cwd, context });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            '5. No secrets or unnecessary comments introduced.\n\nPre-existing',
        );
        expect(agents).not.toMatch(/\n6\. /);
        expect(agents).not.toMatch(/\n\n\n/);
    });

    test('falls back to a sentence when there are no baseline commands', async () => {
        const cwd = project({ name: 'plain', dependencies: { vue: '^3' } });

        await prime({ cwd, context });

        expect(read(cwd, 'AGENTS.md')).toContain(
            "before changing anything: the project's type check, lint and test commands.",
        );
    });

    test('lets the context override detection', async () => {
        const cwd = fixtureProject();

        await prime({
            cwd,
            context: {
                ...context,
                name: 'renamed',
                techStack: ['Go'],
                extraStopRules: ['Touch the billing code.'],
            },
        });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain('renamed is a test fixture app: Go.');
        expect(agents).toContain('- Touch the billing code.\n');
    });

    test('throws a PrimerContextError with its problems when a value is missing', async () => {
        const cwd = project({ name: 'plain' });

        await expect(prime({ cwd })).rejects.toBeInstanceOf(PrimerContextError);
        await expect(prime({ cwd })).rejects.toMatchObject({
            problems: expect.arrayContaining([
                expect.stringContaining('--description'),
            ]),
        });
        expect(readdirSync(cwd)).toEqual(['package.json']);
    });

    test('prints nothing', async () => {
        const out = vi.spyOn(process.stdout, 'write');
        const err = vi.spyOn(process.stderr, 'write');
        const cwd = fixtureProject();

        await prime({ cwd, context });

        expect(out).not.toHaveBeenCalled();
        expect(err).not.toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    test('writes only the template outputs inside cwd', async () => {
        const cwd = fixtureProject();

        await prime({ cwd, context });

        expect(readdirSync(cwd).sort()).toEqual([
            'AGENTS.md',
            'CLAUDE.md',
            'package.json',
            'pnpm-lock.yaml',
        ]);
    });
});

describe('existing files', () => {
    test('keeps an existing file and still writes the others', async () => {
        const cwd = fixtureProject();

        writeFileSync(join(cwd, 'AGENTS.md'), 'mine');

        const result = await prime({ cwd, context });

        expect(read(cwd, 'AGENTS.md')).toBe('mine');
        expect(read(cwd, 'CLAUDE.md')).toBe('@AGENTS.md\n');
        expect(result.files).toEqual({
            written: ['CLAUDE.md'],
            skipped: [{ name: 'AGENTS.md', reason: 'exists' }],
        });
    });

    test('replaces an existing file with force', async () => {
        const cwd = fixtureProject();

        writeFileSync(join(cwd, 'AGENTS.md'), 'mine');
        await prime({ cwd, context, force: true });

        expect(read(cwd, 'AGENTS.md')).toContain('## fixture-app rules');
    });

    test('asks shouldOverwrite about a file', async () => {
        const cwd = fixtureProject();
        const shouldOverwrite = vi.fn(async () => true);

        writeFileSync(join(cwd, 'AGENTS.md'), 'mine');
        await prime({ cwd, context, shouldOverwrite });

        expect(shouldOverwrite).toHaveBeenCalledWith({
            kind: 'file',
            name: 'AGENTS.md',
        });
        expect(read(cwd, 'AGENTS.md')).toContain('## fixture-app rules');
    });

    test.each([
        ['an empty description', { description: '' }],
        ['a multi-line description', { description: 'a\n## Injected' }],
        ['an empty name', { name: ' ' }],
        ['an empty list item', { extraStopRules: [''] }],
        ['a list given as a string', { techStack: 'TypeScript' }],
        ['an invalid skill name', { skills: ['Bad_Name'] }],
    ])('rejects %s and writes nothing', async (_label, override) => {
        const cwd = fixtureProject();

        await expect(
            prime({
                cwd,
                context: { ...context, ...override } as never,
            }),
        ).rejects.toBeInstanceOf(PrimerContextError);
        expect(existsSync(join(cwd, 'AGENTS.md'))).toBe(false);
        expect(existsSync(join(cwd, 'CLAUDE.md'))).toBe(false);
    });

    test('ignores undefined context values', async () => {
        const cwd = fixtureProject();

        await prime({
            cwd,
            context: { ...context, name: undefined, techStack: undefined },
        });

        expect(read(cwd, 'AGENTS.md')).toContain('fixture-app');
    });

    test('writes nothing when shouldOverwrite throws on a later target', async () => {
        const cwd = fixtureProject();

        writeFileSync(join(cwd, 'CLAUDE.md'), 'mine');

        await expect(
            prime({
                cwd,
                context,
                shouldOverwrite: () => {
                    throw new Error('cancelled');
                },
            }),
        ).rejects.toThrow('cancelled');
        expect(existsSync(join(cwd, 'AGENTS.md'))).toBe(false);
        expect(read(cwd, 'CLAUDE.md')).toBe('mine');
    });

    test.each([
        ['a symlink to a file', true],
        ['a dangling symlink', false],
    ])('skips %s even with force', async (_label, targetExists) => {
        const cwd = fixtureProject();
        const target = join(cwd, 'elsewhere.md');

        if (targetExists) {
            writeFileSync(target, 'target');
        }

        symlinkSync(target, join(cwd, 'AGENTS.md'));

        const result = await prime({ cwd, context, force: true });

        expect(result.files.skipped).toEqual([
            { name: 'AGENTS.md', reason: 'notRegular' },
        ]);
        expect(existsSync(target)).toBe(targetExists);

        if (targetExists) {
            expect(readFileSync(target, 'utf-8')).toBe('target');
        }
    });
});

describe('unknown skills', () => {
    test('throws naming the skill and writes nothing', async () => {
        const cwd = fixtureProject();

        await expect(
            prime({ cwd, context: { ...context, skills: ['nope'] } }),
        ).rejects.toThrow(/nope/);
        await expect(
            primeFrom(fixtures, {
                cwd,
                context: { ...context, skills: ['nope'] },
            }),
        ).rejects.toBeInstanceOf(PrimerContextError);
        expect(existsSync(join(cwd, 'AGENTS.md'))).toBe(false);
        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });
});
