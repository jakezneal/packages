import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import {
    readDependencies,
    readPackageJson,
    readPackageVersion,
} from '../src/package-json';

const roots: string[] = [];

const projectWith = (contents: string): string => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'cli-kit-test-')));

    roots.push(dir);
    writeFileSync(join(dir, 'package.json'), contents);

    return dir;
};

afterEach(() => {
    for (const dir of roots.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

describe('readPackageJson', () => {
    test.each(['null', '[]', '"x"', '42'])(
        'gives the invalid problem for the non-object manifest %s',
        (contents) => {
            expect(readPackageJson(projectWith(contents))).toEqual({
                problem: 'invalid',
            });
        },
    );

    test('gives the invalid problem for a manifest that is not JSON', () => {
        expect(readPackageJson(projectWith('{'))).toEqual({
            problem: 'invalid',
        });
    });

    test('gives the missing problem when there is no manifest', () => {
        const dir = realpathSync(mkdtempSync(join(tmpdir(), 'cli-kit-test-')));

        roots.push(dir);

        expect(readPackageJson(dir)).toEqual({ problem: 'missing' });
    });

    test('T-49: reads a manifest that starts with a byte order mark', () => {
        const manifest = '{"devDependencies":{"storybook":"^9.1.0"}}';

        const withBom = readPackageJson(projectWith(`﻿${manifest}`));

        expect(withBom).toEqual(readPackageJson(projectWith(manifest)));
        expect(withBom).toEqual({
            manifest: { devDependencies: { storybook: '^9.1.0' } },
        });
    });
});

describe('readDependencies', () => {
    test('merges dependencies and devDependencies, devDependencies winning', () => {
        expect(
            readDependencies({
                dependencies: { vue: '^3.0.0', zod: '^3.0.0' },
                devDependencies: { vue: '^3.5.0', vitest: '^5.0.0' },
            }),
        ).toEqual({ vue: '^3.5.0', zod: '^3.0.0', vitest: '^5.0.0' });
    });

    test.each([
        ['null fields', { dependencies: null, devDependencies: null }],
        ['string fields', { dependencies: 'x', devDependencies: 'y' }],
        ['no fields', {}],
    ])('gives an empty object for %s', (_label, manifest) => {
        expect(readDependencies(manifest)).toEqual({});
    });
});

describe('readPackageVersion', () => {
    const urlFor = (contents: string): URL => {
        const dir = projectWith(contents);

        return pathToFileURL(join(dir, 'package.json'));
    };

    test('reads the version', () => {
        expect(readPackageVersion(urlFor('{"version":"1.2.3"}'))).toBe('1.2.3');
    });

    test.each(['{', 'null', '{"version":3}', '{}', '[]'])(
        'gives undefined for the manifest %s',
        (contents) => {
            expect(readPackageVersion(urlFor(contents))).toBeUndefined();
        },
    );

    test('gives undefined for a missing file', () => {
        expect(
            readPackageVersion(
                pathToFileURL(
                    join(tmpdir(), 'cli-kit-no-such', 'package.json'),
                ),
            ),
        ).toBeUndefined();
    });
});
