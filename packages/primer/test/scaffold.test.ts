import {
    existsSync,
    mkdirSync,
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
        expect(agents).toContain('7. `pnpm run build` exits 0.');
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

    test('leaves out step 7 and its blank line without a build script', async () => {
        const cwd = project({ name: 'plain', dependencies: { vue: '^3' } });

        await prime({ cwd, context });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            '6. No secrets or unnecessary comments introduced.\n\nPre-existing',
        );
        expect(agents).not.toMatch(/\n7\. /);
        expect(agents).not.toMatch(/\n\n\n/);
    });

    test('falls back to a sentence when there are no baseline commands', async () => {
        const cwd = project({ name: 'plain', dependencies: { vue: '^3' } });

        await prime({ cwd, context });

        expect(read(cwd, 'AGENTS.md')).toContain(
            "before changing anything: the project's build, type check, lint and test commands, whichever exist.",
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

const bare = (files: Record<string, string>): string => {
    const dir = mkdtempSync(join(tmpdir(), 'primer-test-'));

    roots.push(dir);

    for (const [name, contents] of Object.entries(files)) {
        mkdirSync(join(dir, name, '..'), { recursive: true });
        writeFileSync(join(dir, name), contents);
    }

    return dir;
};

describe('stacks', () => {
    test('writes Go rules and commands for a go.mod-only project', async () => {
        const cwd = bare({ 'go.mod': 'module example.com/api\n' });

        await prime({ cwd, context: { description: 'a Go API' } });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain('a Go API: Go.');
        expect(agents).toContain(
            'Capture a baseline before changing anything: `go build ./...`, `go vet ./...`, `go test ./...`.',
        );
        expect(agents).toContain(
            'Add, remove or upgrade a dependency in `go.mod`.',
        );
        expect(agents).toContain('`errors.Is`');
        expect(agents).toContain('Change the Go version in `go.mod`.');
        expect(agents).toContain('Discard an error');
        expect(agents).toContain('Silence a compiler or linter error');

        for (const absent of [
            'as const',
            'satisfies',
            '@ts-ignore',
            "component's prop",
            'type check, lint and test commands',
            'terraform',
        ]) {
            expect(agents).not.toContain(absent);
        }
    });

    test('writes Terraform rules for a project with only a .tf file', async () => {
        const cwd = bare({ 'environments/production/main.tf': '' });

        await prime({ cwd, context: { description: 'the infrastructure' } });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain('the infrastructure: Terraform.');
        expect(agents).toContain(
            'baseline before changing anything: `terraform fmt -check -recursive`, `terraform validate`.',
        );
        expect(agents).toContain('terraform init -backend=false');
        expect(agents).toContain('Run `terraform apply`');
        expect(agents).toContain('Commit `.tfvars` files');
        expect(agents).not.toContain('as const');
        expect(agents).not.toContain('go.mod');
        expect(agents).not.toContain('`package.json`');
    });

    test('keeps the TypeScript lines and leaves out the generic silence rule', async () => {
        const cwd = fixtureProject();

        await prime({ cwd, context });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            'Enums are `as const` objects with a derived `<Name>Type` union.',
        );
        expect(agents).toContain('No `any`: use `unknown`');
        expect(agents).toContain('Use `@ts-ignore` or `@ts-nocheck`.');
        expect(agents).not.toContain('Silence a compiler or linter error');
    });

    test('lets the context replace the detected rule sets', async () => {
        const cwd = fixtureProject();

        await prime({ cwd, context: { ...context, ruleSets: [] } });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).not.toContain('as const');
        expect(agents).not.toContain('with Zod.');
        expect(agents).toContain('Silence a compiler or linter error');

        await prime({
            cwd,
            force: true,
            context: { ...context, ruleSets: ['go'] },
        });

        expect(read(cwd, 'AGENTS.md')).toContain('`errors.Is`');
        expect(read(cwd, 'AGENTS.md')).not.toContain('as const');
    });

    test('rejects an unknown rule set and writes nothing', async () => {
        const cwd = fixtureProject();

        await expect(
            prime({
                cwd,
                context: { ...context, ruleSets: ['rust'] as never },
            }),
        ).rejects.toBeInstanceOf(PrimerContextError);
        expect(existsSync(join(cwd, 'AGENTS.md'))).toBe(false);
    });

    test('adds the detection-driven lines', async () => {
        const cwd = bare({
            'package.json': JSON.stringify({
                dependencies: {
                    react: '^19',
                    'better-auth': '^1',
                    '@jakezneal/hola': '^1',
                },
                devDependencies: { 'drizzle-kit': '^1' },
                scripts: { 'make:component': 'hola make:component' },
            }),
            '.changeset/config.json': '{}',
            'eslint.config.mjs': '',
            '.storybook/main.ts': '',
        });

        await prime({ cwd, context });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            '`npm run make:component -- <path>/<Name> --skip-confirmation`',
        );
        expect(agents).toContain("component's prop");
        expect(agents).toContain('Delete a migration');
        expect(agents).toContain('drops or renames a column');
        expect(agents).toContain('Change the auth mechanism');
        expect(agents).toContain('needs a changeset');
        expect(agents).toContain('Version or publish anything');
        expect(agents).toContain(
            'Change tooling config: `eslint.config.mjs`, `.storybook/`, `.changeset/config.json`.',
        );
    });

    test('lists no tooling config when none is found', async () => {
        const cwd = bare({ 'go.mod': 'module x\n' });

        await prime({ cwd, context });

        expect(read(cwd, 'AGENTS.md')).toContain('- Change tooling config.\n');
    });

    test('lets the context replace the tooling config', async () => {
        const cwd = fixtureProject();

        await prime({
            cwd,
            context: { ...context, toolingConfig: ['Makefile', 'turbo.json'] },
        });

        expect(read(cwd, 'AGENTS.md')).toContain(
            'Change tooling config: `Makefile`, `turbo.json`.',
        );
    });
});

describe('common rules', () => {
    test.each([
        ['a Go project', { 'go.mod': 'module x\n' }],
        ['a Terraform project', { 'main.tf': '' }],
        ['a minimal project', { 'package.json': '{}' }],
    ])('writes the common rules for %s', async (_label, files) => {
        const cwd = bare(files);

        await prime({
            cwd,
            context: { ...context, techStack: ['Thing'], ruleSets: [] },
        });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain("If the task is unclear, ask. Don't guess");
        expect(agents).toContain('Reuse before creating');
        expect(agents).toContain('4. New code has tests');
        expect(agents).toContain('5. It works end to end');
        expect(agents).toContain(
            'When every applicable check is satisfied, reply with `Done.` and one line of evidence.',
        );
        expect(agents).not.toContain('{{');
        expect(agents).not.toMatch(/\n\n\n/);
    });

    test('numbers the extra Definition of Done checks on from the last item', async () => {
        const cwd = fixtureProject();

        await prime({
            cwd,
            context: { ...context, extraDoneChecks: ['First.', 'Second.'] },
        });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            '7. `pnpm run build` exits 0.\n8. First.\n9. Second.\n',
        );
    });

    test('starts the extra checks at 7 without a build script', async () => {
        const cwd = bare({ 'go.mod': 'module x\n' });

        await prime({
            cwd,
            context: { ...context, extraDoneChecks: ['First.'] },
        });

        expect(read(cwd, 'AGENTS.md')).toContain(
            'introduced.\n7. First.\n\nPre-existing',
        );
    });
});

describe('codebase, writing style and commits', () => {
    test('leaves out the Codebase section, writing style and commits by default', async () => {
        const cwd = fixtureProject();

        await prime({ cwd, context });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).not.toContain('### Codebase');
        expect(agents).not.toContain('Writing style');
        expect(agents).not.toContain('### Commits');
    });

    test('writes only the Codebase parts given', async () => {
        const cwd = fixtureProject();

        await prime({
            cwd,
            context: { ...context, layout: ['`src/`: the source'] },
        });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            '### Codebase\n\nLayout:\n\n- `src/`: the source\n\n### Essentials',
        );
        expect(agents).not.toContain('Commands:');
        expect(agents).not.toMatch(/\n\n\n/);
    });

    test('writes the whole Codebase section, writing style and commits', async () => {
        const cwd = fixtureProject();

        await prime({
            cwd,
            context: {
                ...context,
                purpose: 'Serves the API.',
                layout: ['`src/`: the source'],
                commands: ['`make run`: start it'],
                writingStyle: 'British English.',
                commits: ['Use a gitmoji prefix.'],
            },
        });

        const agents = read(cwd, 'AGENTS.md');

        expect(agents).toContain(
            '### Codebase\n\nServes the API.\n\nLayout:\n\n- `src/`: the source\n\nCommands:\n\n- `make run`: start it\n\n### Essentials',
        );
        expect(agents).toContain(
            '- Writing style for documentation, comments and commit messages: British English.\n',
        );
        expect(agents).toContain(
            '### Commits\n\nCommit only when asked.\n\n- Use a gitmoji prefix.\n\n### Definition of Done',
        );
        expect(agents).not.toMatch(/\n\n\n/);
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
        ['a multi-line purpose', { purpose: 'a\nb' }],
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
