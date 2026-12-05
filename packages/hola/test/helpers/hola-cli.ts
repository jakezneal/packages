import { spawnSync } from 'node:child_process';
import {
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { inject } from 'vitest';

export interface CreateProjectOptions {
    packageJson?: unknown;
    packageJsonBom?: boolean;
    config?: Record<string, unknown>;
    configFile?: string;
    files?: Record<string, string>;
}

export interface ScratchProject {
    root: string;
    dir: string;
}

export interface HolaResult {
    exitCode: number | null;
    output: string;
}

const defaultPackageJson = { devDependencies: { storybook: '^9.1.0' } };

const roots: string[] = [];

export const createProject = ({
    packageJson = defaultPackageJson,
    packageJsonBom = false,
    config,
    configFile = '.hola.config.mjs',
    files = {},
}: CreateProjectOptions = {}): ScratchProject => {
    const root = realpathSync(mkdtempSync(join(tmpdir(), 'hola-test-')));
    const dir = join(root, 'project');

    roots.push(root);
    mkdirSync(dir);

    writeFileSync(
        join(dir, 'package.json'),
        `${packageJsonBom ? '\uFEFF' : ''}${JSON.stringify(packageJson)}`,
    );

    if (config) {
        writeFileSync(
            join(dir, configFile),
            `export default ${JSON.stringify(config, null, 4)};\n`,
        );
    }

    for (const [path, contents] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), contents);
    }

    return { root, dir };
};

// consola, which citty prints the usage with, goes quiet when NODE_ENV is "test" or TEST is set.
const cliEnvironment = (): NodeJS.ProcessEnv =>
    Object.fromEntries(
        Object.entries(process.env).filter(
            ([name]) => name !== 'NODE_ENV' && name !== 'TEST',
        ),
    );

export const runHola = (dir: string, args: string[]): HolaResult => {
    const result = spawnSync(process.execPath, [inject('holaCli'), ...args], {
        cwd: dir,
        env: cliEnvironment(),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 10_000,
    });

    return {
        exitCode: result.status,
        output: stripVTControlCharacters(`${result.stdout}${result.stderr}`),
    };
};

const ignoredFiles = /^(?:package\.json|\.hola\.config\.[a-z]+)$/;

export const listFiles = (dir: string): string[] => {
    const found: string[] = [];

    const walk = (current: string): void => {
        for (const entry of readdirSync(current, { withFileTypes: true })) {
            const full = join(current, entry.name);

            if (entry.isDirectory()) {
                walk(full);
            } else if (current !== dir || !ignoredFiles.test(entry.name)) {
                found.push(relative(dir, full).split('\\').join('/'));
            }
        }
    };

    walk(dir);

    return found.sort();
};

export const readFile = (dir: string, path: string): string =>
    readFileSync(join(dir, path), 'utf-8');

export const removeProjects = (): void => {
    for (const root of roots.splice(0)) {
        rmSync(root, { recursive: true, force: true });
    }
};
