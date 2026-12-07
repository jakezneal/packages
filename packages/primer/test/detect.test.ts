import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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

    test('adds the Zod essential only when zod is a dependency', () => {
        expect(
            detectContext(project({}, { devDependencies: { zod: '^3' } }))
                .projectEssentials,
        ).toHaveLength(1);
        expect(detectContext(project({}, {})).projectEssentials).toEqual([]);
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
