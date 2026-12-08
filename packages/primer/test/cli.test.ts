import { spawnSync } from 'node:child_process';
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
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';

const jitiCli = join(
    dirname(createRequire(import.meta.url).resolve('jiti/package.json')),
    'lib',
    'jiti-cli.mjs',
);

const entry = fileURLToPath(new URL('../src/cli.ts', import.meta.url));

const roots: string[] = [];

const project = (manifest: Record<string, unknown>): string => {
    const dir = mkdtempSync(join(tmpdir(), 'primer-test-'));

    roots.push(dir);
    writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest));
    writeFileSync(join(dir, 'pnpm-lock.yaml'), '');

    return dir;
};

const fixtureProject = (): string =>
    project({
        name: 'fixture-app',
        version: '9.9.9',
        dependencies: { typescript: '^6', zod: '^3', vitest: '^5' },
        scripts: {
            typecheck: 'tsc',
            lint: 'eslint',
            test: 'vitest',
            build: 'tsdown',
        },
    });

const run = (
    cwd: string,
    ...args: string[]
): { status: number | null; output: string } => {
    const env = { ...process.env };

    delete env.NODE_ENV;
    delete env.TEST;

    const result = spawnSync(process.execPath, [jitiCli, entry, ...args], {
        cwd,
        env: { ...env, NO_COLOR: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf-8',
    });

    return {
        status: result.status,
        output: `${result.stdout}${result.stderr}`,
    };
};

const filesIn = (dir: string): string[] =>
    readdirSync(dir)
        .filter((name) => name !== 'package.json' && name !== 'pnpm-lock.yaml')
        .sort();

afterEach(() => {
    for (const dir of roots.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

describe('--help and --version', () => {
    test('lists the flags and no template override', () => {
        const { status, output } = run(fixtureProject(), '--help');

        expect(status).toBe(0);

        for (const flag of [
            '--yes',
            '--force',
            '--description',
            '--stack',
            '--skills',
            '--context',
        ]) {
            expect(output).toContain(flag);
        }

        expect(output).not.toContain('--templates');
    });

    test("prints Primer's own version, not the project's", () => {
        const manifest: unknown = JSON.parse(
            readFileSync(new URL('../package.json', import.meta.url), 'utf-8'),
        );
        const version =
            typeof manifest === 'object' &&
            manifest !== null &&
            'version' in manifest
                ? manifest.version
                : undefined;

        expect(version).toEqual(expect.any(String));
        expect(version).not.toBe('9.9.9');
        expect(run(fixtureProject(), '--version').output.trim()).toBe(version);
    });
});

describe('--yes', () => {
    test('writes the files for a detected project', () => {
        const cwd = fixtureProject();

        const { status } = run(
            cwd,
            '--yes',
            '--description',
            'a test fixture app',
        );

        expect(status).toBe(0);
        expect(readFileSync(join(cwd, 'CLAUDE.md'), 'utf-8')).toBe(
            '@AGENTS.md\n',
        );
        expect(readFileSync(join(cwd, 'AGENTS.md'), 'utf-8')).toContain(
            'fixture-app is a test fixture app: TypeScript, Zod, Vitest.',
        );
        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });

    test('reads --context, and flags override it', () => {
        const cwd = fixtureProject();

        const { status } = run(
            cwd,
            '--yes',
            '--context',
            JSON.stringify({
                description: 'from context',
                techStack: ['Go'],
                extraStopRules: ['Touch the billing code.'],
            }),
            '--stack',
            'Rust, Zig',
        );

        const agents = readFileSync(join(cwd, 'AGENTS.md'), 'utf-8');

        expect(status).toBe(0);
        expect(agents).toContain('fixture-app is from context: Rust, Zig.');
        expect(agents).toContain('- Touch the billing code.');
    });

    test.each([
        ['invalid JSON', '{', 'not valid JSON'],
        ['a non-object', '[]', 'must be a JSON object'],
        ['an unknown key', '{"nope":1}', 'Unknown key "nope"'],
        ['a wrong type', '{"name":1}', '"name" must be a string'],
        ['an empty value', '{"description":""}', 'must not be empty'],
        [
            'a multi-line value',
            '{"description":"a\\nb"}',
            'must be a single line',
        ],
        [
            'an invalid skill name',
            '{"skills":["Bad_Name"]}',
            'not a valid skill name',
        ],
        [
            'an unknown rule set',
            '{"ruleSets":["rust"]}',
            '"ruleSets" item 1 is not a known rule set',
        ],
    ])('rejects %s and writes nothing', (_label, context, problem) => {
        const cwd = fixtureProject();

        const { status, output } = run(
            cwd,
            '--yes',
            '--description',
            'x',
            '--context',
            context,
        );

        expect(status).toBe(1);
        expect(output).toContain(problem);
        expect(filesIn(cwd)).toEqual([]);
    });

    test('names --description when it is missing', () => {
        const cwd = fixtureProject();

        const { status, output } = run(cwd, '--yes');

        expect(status).toBe(1);
        expect(output).toContain('--description');
        expect(filesIn(cwd)).toEqual([]);
    });

    test('keeps an existing AGENTS.md, warns and still writes CLAUDE.md', () => {
        const cwd = fixtureProject();

        writeFileSync(join(cwd, 'AGENTS.md'), 'mine');

        const { status, output } = run(cwd, '--yes', '--description', 'x');

        expect(status).toBe(0);
        expect(output).toContain('AGENTS.md');
        expect(readFileSync(join(cwd, 'AGENTS.md'), 'utf-8')).toBe('mine');
        expect(existsSync(join(cwd, 'CLAUDE.md'))).toBe(true);
    });

    test('replaces an existing AGENTS.md with --force', () => {
        const cwd = fixtureProject();

        writeFileSync(join(cwd, 'AGENTS.md'), 'mine');

        const { status } = run(cwd, '--yes', '--force', '--description', 'x');

        expect(status).toBe(0);
        expect(readFileSync(join(cwd, 'AGENTS.md'), 'utf-8')).toContain(
            '## fixture-app rules',
        );
    });

    test('skips a symlinked AGENTS.md even with --force', () => {
        const cwd = fixtureProject();

        symlinkSync(join(cwd, 'gone.md'), join(cwd, 'AGENTS.md'));

        const { status } = run(cwd, '--yes', '--force', '--description', 'x');

        expect(status).toBe(0);
        expect(existsSync(join(cwd, 'gone.md'))).toBe(false);
    });
});

describe('stacks', () => {
    test('writes Go rules for a go.mod-only folder without --stack', () => {
        const cwd = mkdtempSync(join(tmpdir(), 'primer-test-'));

        roots.push(cwd);
        writeFileSync(join(cwd, 'go.mod'), 'module example.com/api\n');

        const { status } = run(cwd, '--yes', '--description', 'a Go API');
        const agents = readFileSync(join(cwd, 'AGENTS.md'), 'utf-8');

        expect(status).toBe(0);
        expect(agents).toContain('a Go API: Go.');
        expect(agents).toContain(
            'baseline before changing anything: `go build ./...`, `go vet ./...`, `go test ./...`.',
        );
        expect(agents).not.toContain('as const');
        expect(agents).not.toContain('type check, lint and test commands');
    });
});

const bundledSkills = fileURLToPath(
    new URL('../templates/skills', import.meta.url),
);

const installed = (cwd: string): string[] => {
    const dir = join(cwd, '.claude', 'skills');

    return existsSync(dir) ? readdirSync(dir).sort() : [];
};

const referenceFiles = (name: string): string[] => {
    const dir = join(bundledSkills, name, 'references');

    return existsSync(dir)
        ? readdirSync(dir).map((file) => join('references', file))
        : [];
};

const expectByteForByte = (cwd: string, names: string[]): void => {
    for (const name of names) {
        for (const file of ['SKILL.md', ...referenceFiles(name)]) {
            expect(
                readFileSync(join(cwd, '.claude', 'skills', name, file)),
            ).toEqual(readFileSync(join(bundledSkills, name, file)));
        }
    }
};

const emptyProject = (files: Record<string, string>): string => {
    const cwd = mkdtempSync(join(tmpdir(), 'primer-test-'));

    roots.push(cwd);

    for (const [name, content] of Object.entries(files)) {
        mkdirSync(dirname(join(cwd, name)), { recursive: true });
        writeFileSync(join(cwd, name), content);
    }

    return cwd;
};

describe('skills', () => {
    test('--skills all installs every bundled skill and a re-run reports them up to date', () => {
        const cwd = fixtureProject();
        const args = ['--yes', '--description', 'x', '--skills', 'all'];

        expect(run(cwd, ...args).status).toBe(0);
        expect(installed(cwd)).toEqual([
            'component-tests-and-stories',
            'db-migration',
            'make-component',
        ]);
        expectByteForByte(cwd, installed(cwd));

        const again = run(cwd, ...args);

        expect(again.status).toBe(0);
        expect(again.output).toContain('Skill make-component is up to date');
        expect(again.output).not.toContain('Installed skill');
    });

    test('--yes without --skills installs nothing', () => {
        const cwd = fixtureProject();

        expect(run(cwd, '--yes', '--description', 'x').status).toBe(0);
        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });

    test('--skills detected installs the skills for Hola and React', () => {
        const cwd = emptyProject({
            'package.json': JSON.stringify({
                name: 'ui',
                dependencies: { react: '^19' },
                devDependencies: { '@jakezneal/hola': '^0.1.0' },
            }),
        });

        const { status } = run(
            cwd,
            '--yes',
            '--description',
            'x',
            '--stack',
            'React',
            '--skills',
            'detected',
        );

        expect(status).toBe(0);
        expect(installed(cwd)).toEqual([
            'component-tests-and-stories',
            'make-component',
        ]);
        expectByteForByte(cwd, installed(cwd));
    });

    test('--skills detected installs db-migration for a migrations folder', () => {
        const cwd = emptyProject({
            'go.mod': 'module example.com/api\n',
            'migrations/0001_init.sql': 'select 1;\n',
        });

        const { status } = run(
            cwd,
            '--yes',
            '--description',
            'a Go API',
            '--skills',
            'detected',
        );

        expect(status).toBe(0);
        expect(installed(cwd)).toEqual(['db-migration']);
    });

    test('--skills detected follows the rule sets from --context', () => {
        const cwd = fixtureProject();

        const { status } = run(
            cwd,
            '--yes',
            '--description',
            'x',
            '--context',
            '{"ruleSets":["migrations"]}',
            '--skills',
            'detected',
        );

        expect(status).toBe(0);
        expect(installed(cwd)).toEqual(['db-migration']);
    });

    test('--skills detected says when nothing matches and creates no .claude', () => {
        const cwd = fixtureProject();

        const { status, output } = run(
            cwd,
            '--yes',
            '--description',
            'x',
            '--context',
            '{"ruleSets":[]}',
            '--skills',
            'detected',
        );

        expect(status).toBe(0);
        expect(output).toContain('No skills match this project');
        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });

    test('an unknown skill exits 1, names it and writes nothing', () => {
        const cwd = fixtureProject();

        const { status, output } = run(
            cwd,
            '--yes',
            '--description',
            'x',
            '--skills',
            'nope',
        );

        expect(status).toBe(1);
        expect(output).toContain('nope');
        expect(filesIn(cwd)).toEqual([]);
    });
});

describe('without a terminal', () => {
    test('exits 1, says to pass --yes and writes nothing', () => {
        const cwd = fixtureProject();

        const { status, output } = run(cwd, '--description', 'x');

        expect(status).toBe(1);
        expect(output).toContain('--yes');
        expect(filesIn(cwd)).toEqual([]);
    });
});
