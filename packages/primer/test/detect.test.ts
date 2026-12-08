import {
    mkdirSync,
    mkdtempSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { detectContext } from '../src/detect';

const roots: string[] = [];

const project = (
    files: Record<string, string>,
    manifest?: Record<string, unknown> | string,
): string => {
    const dir = mkdtempSync(join(tmpdir(), 'primer-test-'));

    roots.push(dir);

    if (manifest !== undefined) {
        writeFileSync(
            join(dir, 'package.json'),
            typeof manifest === 'string' ? manifest : JSON.stringify(manifest),
        );
    }

    for (const [name, contents] of Object.entries(files)) {
        mkdirSync(join(dir, name, '..'), { recursive: true });
        writeFileSync(join(dir, name), contents);
    }

    return dir;
};

afterEach(() => {
    for (const dir of roots.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

describe('detectContext package manager', () => {
    test.each([
        ['pnpm-lock.yaml', 'pnpm'],
        ['yarn.lock', 'yarn'],
        ['bun.lock', 'bun'],
        ['bun.lockb', 'bun'],
        ['package-lock.json', 'npm'],
    ])('reads %s as %s', (lockfile, expected) => {
        expect(
            detectContext(project({ [lockfile]: '' }, {})).packageManager,
        ).toBe(expected);
    });

    test('falls back to npm with no lockfile', () => {
        expect(detectContext(project({}, {})).packageManager).toBe('npm');
    });

    test('prefers the packageManager field to a lockfile', () => {
        expect(
            detectContext(
                project(
                    { 'pnpm-lock.yaml': '' },
                    { packageManager: 'yarn@4.0.0' },
                ),
            ).packageManager,
        ).toBe('yarn');
    });

    test('ignores an unknown packageManager field', () => {
        expect(
            detectContext(
                project({ 'yarn.lock': '' }, { packageManager: 'deno@2' }),
            ).packageManager,
        ).toBe('yarn');
    });
});

describe('detectContext commands', () => {
    const manifest = {
        scripts: {
            typecheck: 'tsc',
            lint: 'eslint',
            test: 'vitest',
            build: 'x',
        },
    };

    test('builds <pm> run <script> commands', () => {
        const detected = detectContext(
            project({ 'pnpm-lock.yaml': '' }, manifest),
        );

        expect(detected.baselineCommands).toEqual([
            'pnpm run typecheck',
            'pnpm run lint',
            'pnpm run test',
        ]);
        expect(detected.dodCommands).toEqual(['pnpm run build']);
    });

    test('prefers check to lint', () => {
        expect(
            detectContext(project({}, { scripts: { check: 'x', lint: 'y' } }))
                .baselineCommands,
        ).toEqual(['npm run check']);
    });

    test('keeps only the scripts that exist', () => {
        const detected = detectContext(project({}, { scripts: { test: 'x' } }));

        expect(detected.baselineCommands).toEqual(['npm run test']);
        expect(detected.dodCommands).toEqual([]);
    });
});

describe('detectContext stack', () => {
    test('maps dependencies to labels, devDependencies included', () => {
        const detected = detectContext(
            project(
                {},
                {
                    dependencies: { vue: '^3', zod: '^3', 'drizzle-orm': '^1' },
                    devDependencies: { typescript: '^6', vitest: '^5' },
                },
            ),
        );

        expect(detected.techStack).toEqual([
            'Vue',
            'TypeScript',
            'Drizzle ORM',
            'Zod',
            'Vitest',
        ]);
    });

    test('does not map the drizzle package name', () => {
        expect(
            detectContext(project({}, { dependencies: { drizzle: '1' } }))
                .techStack,
        ).toEqual([]);
    });
});

describe('detectContext name and bad manifests', () => {
    test('uses the manifest name', () => {
        expect(detectContext(project({}, { name: 'fixture-app' })).name).toBe(
            'fixture-app',
        );
    });

    test.each([
        ['a missing manifest', undefined],
        ['an invalid manifest', '{'],
        ['a null manifest', 'null'],
        ['a manifest without a name', '{}'],
        ['a manifest with a blank name', '{"name":" "}'],
    ])('falls back to the folder name for %s', (_label, manifest) => {
        const dir = project({}, manifest);

        expect(detectContext(dir).name).toBe(basename(dir));
    });

    test('reads a manifest that starts with a byte order mark', () => {
        expect(detectContext(project({}, '﻿{"name":"bom-app"}')).name).toBe(
            'bom-app',
        );
    });
});

describe('detectContext rule sets', () => {
    const rulesFor = (
        files: Record<string, string>,
        manifest?: Record<string, unknown> | string,
    ): string[] => detectContext(project(files, manifest)).ruleSets;

    test('finds none in an empty project', () => {
        expect(rulesFor({})).toEqual([]);
    });

    test('reads typescript from the dependency or a root tsconfig.json', () => {
        expect(rulesFor({}, { devDependencies: { typescript: '^6' } })).toEqual(
            ['typescript'],
        );
        expect(rulesFor({ 'tsconfig.json': '{}' }, {})).toEqual(['typescript']);
    });

    test('adds the TypeScript label for a tsconfig without the dependency', () => {
        expect(
            detectContext(project({ 'tsconfig.json': '{}' }, {})).techStack,
        ).toEqual(['TypeScript']);
        expect(
            detectContext(
                project(
                    { 'tsconfig.json': '{}' },
                    { devDependencies: { typescript: '^6' } },
                ),
            ).techStack,
        ).toEqual(['TypeScript']);
    });

    test.each([
        'react',
        'vue',
        'svelte',
        'preact',
        'solid-js',
        '@angular/core',
        'lit',
    ])('reads components from %s', (dependency) => {
        expect(rulesFor({}, { dependencies: { [dependency]: '1' } })).toContain(
            'components',
        );
    });

    test('does not read components from other dependencies', () => {
        expect(
            rulesFor({}, { dependencies: { zod: '1', next: '1' } }),
        ).not.toContain('components');
    });

    test('reads zod from the dependency', () => {
        expect(rulesFor({}, { devDependencies: { zod: '^3' } })).toEqual([
            'zod',
        ]);
    });

    test('reads go from a root go.mod file only', () => {
        const detected = detectContext(project({ 'go.mod': 'module x\n' }));

        expect(detected.ruleSets).toEqual(['go']);
        expect(detected.techStack).toEqual(['Go']);
        expect(rulesFor({ 'sub/go.mod': 'module x\n' })).toEqual([]);
    });

    test('does not read go from a go.mod folder', () => {
        expect(rulesFor({ 'go.mod/file': '' })).toEqual([]);
    });

    test.each([
        ['migrations/0001.sql'],
        ['drizzle/0000.sql'],
        ['prisma/migrations/0001/migration.sql'],
        ['db/migrations/1.sql'],
        ['db/migrate/1.rb'],
        ['supabase/migrations/1.sql'],
    ])('reads migrations from %s', (file) => {
        expect(rulesFor({ [file]: '' })).toEqual(['migrations']);
    });

    test.each(['drizzle-kit', 'prisma'])(
        'reads migrations from the %s dependency',
        (dependency) => {
            expect(
                rulesFor({}, { devDependencies: { [dependency]: '1' } }),
            ).toContain('migrations');
        },
    );

    test.each([
        'better-auth',
        'next-auth',
        '@auth/core',
        'lucia',
        'passport',
        '@clerk/nextjs',
        '@auth0/auth0-react',
    ])('reads auth from the %s dependency', (dependency) => {
        expect(rulesFor({}, { dependencies: { [dependency]: '1' } })).toContain(
            'auth',
        );
    });

    test.each([
        'github.com/golang-jwt/jwt/v5 v5.0.0',
        'github.com/coreos/go-oidc/v3 v3.0.0',
        'golang.org/x/oauth2 v0.1.0',
        'github.com/markbates/goth v1.0.0',
    ])('reads auth from go.mod text %s', (line) => {
        expect(rulesFor({ 'go.mod': `module x\n\nrequire ${line}\n` })).toEqual(
            ['go', 'auth'],
        );
    });

    test('does not read auth from a go.mod without those modules', () => {
        expect(
            rulesFor({ 'go.mod': 'module x\n\nrequire github.com/a/b v1\n' }),
        ).toEqual(['go']);
    });

    test('reads hola from the dependency or a root config file', () => {
        expect(
            rulesFor({}, { devDependencies: { '@jakezneal/hola': '1' } }),
        ).toEqual(['hola']);
        expect(rulesFor({ '.hola.config.mjs': '' }, {})).toEqual(['hola']);
        expect(rulesFor({ '.hola.config.ts': '' }, {})).toEqual(['hola']);
        expect(rulesFor({ '.hola.config.json': '' }, {})).toEqual([]);
    });

    test('reads changesets from the folder or the dependency', () => {
        expect(rulesFor({ '.changeset/config.json': '{}' }, {})).toEqual([
            'changesets',
        ]);
        expect(
            rulesFor({}, { devDependencies: { '@changesets/cli': '2' } }),
        ).toEqual(['changesets']);
    });

    test('keeps the order of the rule set list', () => {
        expect(
            rulesFor(
                {
                    'go.mod': 'module x\n',
                    'main.tf': '',
                    'migrations/1.sql': '',
                },
                { dependencies: { zod: '1', react: '1', typescript: '1' } },
            ),
        ).toEqual([
            'typescript',
            'components',
            'zod',
            'go',
            'terraform',
            'migrations',
        ]);
    });
});

describe('detectContext Terraform', () => {
    const detect = (
        files: Record<string, string>,
    ): ReturnType<typeof detectContext> => detectContext(project(files));

    test('reads a .tf file in a nested environment folder', () => {
        const detected = detect({ 'environments/production/main.tf': '' });

        expect(detected.ruleSets).toEqual(['terraform']);
        expect(detected.techStack).toEqual(['Terraform']);
        expect(detected.baselineCommands).toEqual([
            'terraform fmt -check -recursive',
            'terraform validate',
        ]);
        expect(detected.dodCommands).toEqual([]);
    });

    test('reads a .tf file at the root and 3 levels down', () => {
        expect(detect({ 'main.tf': '' }).ruleSets).toEqual(['terraform']);
        expect(detect({ 'modules/a/b/main.tf': '' }).ruleSets).toEqual([
            'terraform',
        ]);
    });

    test.each([
        ['4 levels deep', 'a/b/c/d/main.tf'],
        ['in node_modules', 'node_modules/x/main.tf'],
        ['in vendor', 'vendor/x/main.tf'],
        ['in .terraform', '.terraform/modules/main.tf'],
        ['in a dot folder', '.cache/x/main.tf'],
        ['named main.tf.json', 'main.tf.json'],
    ])('does not read a .tf file %s', (_label, file) => {
        expect(detect({ [file]: '' }).ruleSets).toEqual([]);
    });

    test('does not follow a symlinked folder', () => {
        const dir = project({});
        const elsewhere = project({ 'main.tf': '' });

        symlinkSync(elsewhere, join(dir, 'linked'));

        expect(detectContext(dir).ruleSets).toEqual([]);
    });

    test('does not read a symlinked .tf file', () => {
        const dir = project({});
        const elsewhere = project({ 'real.tf': '' });

        symlinkSync(join(elsewhere, 'real.tf'), join(dir, 'main.tf'));

        expect(detectContext(dir).ruleSets).toEqual([]);
    });

    test('never throws for an unreadable folder', () => {
        expect(() =>
            detectContext(join(tmpdir(), 'primer-test-does-not-exist')),
        ).not.toThrow();
    });
});

describe('detectContext Go commands', () => {
    const detect = (makefile?: string): ReturnType<typeof detectContext> =>
        detectContext(
            project({
                'go.mod': 'module x\n',
                ...(makefile === undefined ? {} : { Makefile: makefile }),
            }),
        );

    test('uses go commands without a Makefile', () => {
        expect(detect().baselineCommands).toEqual([
            'go build ./...',
            'go vet ./...',
            'go test ./...',
        ]);
        expect(detect().dodCommands).toEqual([]);
    });

    test('uses make targets that exist', () => {
        expect(
            detect('build:\n\tgo build\nlint:\n\tx\ntest:\n\tgo test\n')
                .baselineCommands,
        ).toEqual(['make build', 'make lint', 'make test']);
    });

    test('falls back per target', () => {
        expect(detect('test:\n\tgo test\n').baselineCommands).toEqual([
            'go build ./...',
            'go vet ./...',
            'make test',
        ]);
    });

    test('ignores .PHONY lines, assignments and recipe lines', () => {
        expect(
            detect(
                '.PHONY: build lint test\nbuild := x\nlint ::= y\nVAR = a:b\n\ttest: z\n',
            ).baselineCommands,
        ).toEqual(['go build ./...', 'go vet ./...', 'go test ./...']);
    });

    test('reads a rule with several targets', () => {
        expect(detect('build test: deps\n\tx\n').baselineCommands).toEqual([
            'make build',
            'go vet ./...',
            'make test',
        ]);
    });

    test('puts JS commands before Go commands', () => {
        const dir = project(
            { 'go.mod': 'module x\n' },
            { scripts: { test: 'vitest', build: 'x' } },
        );
        const detected = detectContext(dir);

        expect(detected.baselineCommands).toEqual([
            'npm run test',
            'go build ./...',
            'go vet ./...',
            'go test ./...',
        ]);
        expect(detected.dodCommands).toEqual(['npm run build']);
    });
});

describe('detectContext hola command', () => {
    test.each([
        [
            'npm',
            {},
            { scripts: { 'make:component': 'hola make:component' } },
            'npm run make:component --',
        ],
        [
            'pnpm',
            { 'pnpm-lock.yaml': '' },
            { scripts: { 'make:component': 'x' } },
            'pnpm run make:component',
        ],
        [
            'yarn',
            { 'yarn.lock': '' },
            { scripts: { 'make:component': 'x' } },
            'yarn run make:component',
        ],
        [
            'bun',
            { 'bun.lock': '' },
            { scripts: { 'make:component': 'x' } },
            'bun run make:component',
        ],
        ['npm', {}, {}, 'npx @jakezneal/hola make:component'],
        ['pnpm', { 'pnpm-lock.yaml': '' }, {}, 'pnpm exec hola make:component'],
        ['yarn', { 'yarn.lock': '' }, {}, 'yarn hola make:component'],
        ['bun', { 'bun.lock': '' }, {}, 'bunx @jakezneal/hola make:component'],
    ])('uses the right form for %s', (_pm, files, manifest, expected) => {
        expect(detectContext(project(files, manifest)).holaCommand).toBe(
            expected,
        );
    });
});

describe('detectContext dependency files', () => {
    test.each([
        ['a valid manifest', {}, '{}', ['package.json']],
        ['an invalid manifest', {}, '{', ['package.json']],
        ['no manifest', {}, undefined, []],
        ['go.mod only', { 'go.mod': 'module x\n' }, undefined, ['go.mod']],
        ['both', { 'go.mod': 'module x\n' }, '{}', ['package.json', 'go.mod']],
    ])('lists %s', (_label, files, manifest, expected) => {
        expect(detectContext(project(files, manifest)).dependencyFiles).toEqual(
            expected,
        );
    });
});

describe('detectContext tooling config', () => {
    test('lists nothing for an empty project', () => {
        expect(detectContext(project({}, {})).toolingConfig).toEqual([]);
    });

    test('lists root entries in the order of the groups', () => {
        const dir = project(
            {
                'turbo.json': '{}',
                '.storybook/main.ts': '',
                'vite.config.ts': '',
                'biome.json': '{}',
                '.prettierrc.mjs': '',
                'eslint.config.mjs': '',
                'tsconfig.json': '{}',
                'tsconfig.build.json': '{}',
                Makefile: '',
                '.golangci.yml': '',
                '.changeset/config.json': '{}',
                '.github/workflows/ci.yml': '',
                '.hola.config.mjs': '',
                '.npmrc': '',
                'pnpm-workspace.yaml': '',
                'vitest.config.ts': '',
            },
            {},
        );

        expect(detectContext(dir).toolingConfig).toEqual([
            'tsconfig.build.json',
            'tsconfig.json',
            'eslint.config.mjs',
            '.prettierrc.mjs',
            'biome.json',
            'vite.config.ts',
            'vitest.config.ts',
            '.storybook/',
            '.npmrc',
            'pnpm-workspace.yaml',
            'turbo.json',
            '.hola.config.mjs',
            '.changeset/config.json',
            '.golangci.yml',
            'Makefile',
            '.github/workflows/',
        ]);
    });

    test('lists a .changeset folder without a config only through its config file', () => {
        expect(
            detectContext(project({ '.changeset/README.md': '' }, {}))
                .toolingConfig,
        ).toEqual([]);
    });
});
