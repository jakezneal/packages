import { spawnSync } from 'node:child_process';
import {
    cpSync,
    mkdirSync,
    mkdtempSync,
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

        const unbuildCli = join(
            dirname(createRequire(import.meta.url).resolve('unbuild')),
            'cli.mjs',
        );

        const build = spawnSync(process.execPath, [unbuildCli], {
            cwd: mirror,
            encoding: 'utf8',
        });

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
