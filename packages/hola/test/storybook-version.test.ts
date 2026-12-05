import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
    parseStorybookMajor,
    readStorybookMajor,
} from '../src/commands/make-component/utils';
import { readPackageJson } from '../src/package-json';

describe('parseStorybookMajor', () => {
    test.each([
        ['8', 8],
        ['8.6.14', 8],
        ['^8.6.9', 8],
        ['~8.1.19', 8],
        ['9.1.2', 9],
        ['^9.0.0', 9],
        ['~9.0.5', 9],
        ['10.0.0', 10],
        ['^10.1.10', 10],
        ['^11.0.2', 11],
        ['workspace:^9.0.0', 9],
        ['npm:storybook@^10.0.0', 10],
        ['9 || 10', 9],
    ])('reads major %s as %i', (range, major) => {
        expect(parseStorybookMajor(range)).toBe(major);
    });

    test.each(['latest', 'workspace:*', 'catalog:', '<9'])(
        'gives no major for the unreadable range %s',
        (range) => {
            expect(parseStorybookMajor(range)).toBeUndefined();
        },
    );
});

describe('readStorybookMajor', () => {
    test('gives no major when the storybook package itself is not listed', () => {
        expect(
            readStorybookMajor({
                devDependencies: { '@storybook/vue3': '^8.6.14' },
            }),
        ).toBeUndefined();
    });

    test('reads devDependencies before dependencies', () => {
        expect(
            readStorybookMajor({
                dependencies: { storybook: '^8.6.14' },
                devDependencies: { storybook: '^9.0.0' },
            }),
        ).toBe(9);
    });

    test.each([
        ['a number for storybook', { devDependencies: { storybook: 9 } }],
        ['null for storybook', { devDependencies: { storybook: null } }],
        ['a string devDependencies field', { devDependencies: 'storybook' }],
        ['a null devDependencies field', { devDependencies: null }],
    ])('gives no major for %s', (_label, packageJson) => {
        expect(readStorybookMajor(packageJson)).toBeUndefined();
    });
});

describe('readPackageJson', () => {
    const roots: string[] = [];

    const projectWith = (contents: string): string => {
        const dir = realpathSync(mkdtempSync(join(tmpdir(), 'hola-test-')));

        roots.push(dir);
        writeFileSync(join(dir, 'package.json'), contents);

        return dir;
    };

    afterEach(() => {
        for (const dir of roots.splice(0)) {
            rmSync(dir, { recursive: true, force: true });
        }
    });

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

    test('T-49: reads a manifest that starts with a byte order mark', () => {
        const manifest = '{"devDependencies":{"storybook":"^9.1.0"}}';

        const withBom = readPackageJson(projectWith(`\uFEFF${manifest}`));

        expect(withBom).toEqual(readPackageJson(projectWith(manifest)));
        expect(withBom).toEqual({
            manifest: { devDependencies: { storybook: '^9.1.0' } },
        });
    });
});
