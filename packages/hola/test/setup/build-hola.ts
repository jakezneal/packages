import { spawnSync } from 'node:child_process';
import {
    cpSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    unlinkSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
    export interface ProvidedContext {
        holaCli: string;
        holaPackage: string;
    }
}

const excludedFromMirror = new Set([
    'node_modules',
    'dist',
    'test',
    '.turbo',
    'coverage',
]);

export default function setup(project: TestProject): () => void {
    const packageRoot = resolve(
        fileURLToPath(new URL('../..', import.meta.url)),
    );
    const repositoryRoot = join(packageRoot, '..', '..');
    const tempRoot = realpathSync(mkdtempSync(join(tmpdir(), 'hola-build-')));
    const mirror = join(tempRoot, 'packages', 'hola');
    const mirrorModules = join(mirror, 'node_modules');

    const teardown = (): void => {
        try {
            unlinkSync(mirrorModules);
        } catch (error) {
            if (!(
                error instanceof Error &&
                'code' in error &&
                error.code === 'ENOENT'
            )) {
                throw error;
            }
        } finally {
            rmSync(tempRoot, { recursive: true, force: true });
        }
    };

    try {
        mkdirSync(mirror, { recursive: true });

        cpSync(packageRoot, mirror, {
            recursive: true,
            filter: (source) =>
                !(
                    dirname(source) === packageRoot &&
                    excludedFromMirror.has(basename(source))
                ),
        });

        cpSync(
            join(repositoryRoot, 'tsconfig.base.json'),
            join(tempRoot, 'tsconfig.base.json'),
        );

        symlinkSync(join(packageRoot, 'node_modules'), mirrorModules, 'dir');

        const manifest: unknown = JSON.parse(
            readFileSync(join(mirror, 'package.json'), 'utf-8'),
        );
        const buildScript =
            typeof manifest === 'object' &&
            manifest !== null &&
            'scripts' in manifest &&
            typeof manifest.scripts === 'object' &&
            manifest.scripts !== null &&
            'build' in manifest.scripts &&
            typeof manifest.scripts.build === 'string'
                ? manifest.scripts.build
                : undefined;
        const [command, ...buildArguments] =
            buildScript?.trim().split(/\s+/) ?? [];

        if (command !== 'tsdown') {
            throw new Error(
                `Hola's build script must start with tsdown, got: ${buildScript}`,
            );
        }

        if (/["'`&|;$<>]/.test(buildScript ?? '')) {
            throw new Error(
                `Hola's build script must be plain space-separated tsdown flags, with no quotes or shell operators, got: ${buildScript}`,
            );
        }

        const tsdownCli = createRequire(import.meta.url).resolve('tsdown/run');

        const build = spawnSync(
            process.execPath,
            [tsdownCli, ...buildArguments],
            {
                cwd: mirror,
                encoding: 'utf8',
            },
        );

        if (build.status !== 0) {
            throw new Error(
                `Building Hola for the tests failed (exit ${build.status})\n${build.stdout}\n${build.stderr}\n${build.error?.message ?? ''}`,
            );
        }
    } catch (error) {
        teardown();

        throw error;
    }

    project.provide('holaCli', join(mirror, 'dist', 'index.mjs'));
    project.provide('holaPackage', mirror);

    return teardown;
}
