import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const require = createRequire(import.meta.url);
const oxlintBin = join(
    dirname(require.resolve('oxlint/package.json')),
    'bin/oxlint',
);
const configEntry = pathToFileURL(
    resolve(fileURLToPath(new URL('.', import.meta.url)), '../src/index.ts'),
).href;

let dir = '';

beforeAll(() => {
    dir = realpathSync(mkdtempSync(join(tmpdir(), 'oxlint-config-test-')));
    writeFileSync(join(dir, 'package.json'), '{ "type": "module" }\n');
    writeFileSync(
        join(dir, 'oxlint.config.ts'),
        `export { default } from '${configEntry}';\n`,
    );
    writeFileSync(join(dir, 'enum.ts'), 'export enum Colour {\n    Red,\n}\n');
    writeFileSync(
        join(dir, 'any.ts'),
        'export const id = (value: any): any => value;\n',
    );
    writeFileSync(
        join(dir, 'declaration.ts'),
        'export function noop(): void {\n    return;\n}\n',
    );
    writeFileSync(
        join(dir, 'clean.ts'),
        "export const Colour = { Red: 'red' } as const;\n\nexport type ColourType = (typeof Colour)[keyof typeof Colour];\n",
    );
});

afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const codesByFile = (stdout: string): Record<string, string[]> => {
    const report: unknown = JSON.parse(stdout);
    const codes: Record<string, string[]> = {};

    if (!isRecord(report) || !Array.isArray(report.diagnostics)) {
        throw new Error('oxlint did not print a JSON report');
    }

    for (const diagnostic of report.diagnostics) {
        if (
            isRecord(diagnostic) &&
            typeof diagnostic.filename === 'string' &&
            typeof diagnostic.code === 'string'
        ) {
            (codes[diagnostic.filename] ??= []).push(diagnostic.code);
        }
    }

    return codes;
};

describe('config', () => {
    test('reports the shared rules and passes clean code', () => {
        const result = spawnSync(
            process.execPath,
            [oxlintBin, '--format', 'json'],
            { cwd: dir, encoding: 'utf-8' },
        );
        const codes = codesByFile(result.stdout);

        expect(result.status).toBe(1);
        expect(codes['enum.ts']).toEqual(['jakezneal(no-enum)']);
        expect(codes['any.ts']).toContain('typescript(no-explicit-any)');
        expect(codes['declaration.ts']).toContain('eslint(func-style)');
        expect(codes['clean.ts']).toBeUndefined();
    });
});
