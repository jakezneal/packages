import { isRecord } from '@jakezneal/cli-kit';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const read = (path: string): string =>
    readFileSync(new URL(path, import.meta.url), 'utf-8');

const manifest: unknown = JSON.parse(read('../package.json'));

const field = (name: string): unknown =>
    isRecord(manifest) ? manifest[name] : undefined;

describe('the manifest', () => {
    test('points the bin at the CLI entry', () => {
        expect(field('bin')).toEqual({ primer: './dist/cli.mjs' });
    });

    test('exports only the library', () => {
        expect(field('exports')).toEqual({
            '.': {
                types: './dist/index.d.mts',
                default: './dist/index.mjs',
            },
        });
    });

    test('ships the templates', () => {
        expect(field('files')).toContain('templates');
    });

    test('has its own description and no copied Hola scripts', () => {
        expect(field('description')).toMatch(/AI agent/);
        expect(field('scripts')).not.toHaveProperty('generate:readme');
        expect(field('scripts')).not.toHaveProperty('version');
    });

    test('has no c12, scule or pathe', () => {
        const dependencies = field('dependencies');

        if (!isRecord(dependencies)) {
            throw new Error('dependencies is missing');
        }

        expect(Object.keys(dependencies).sort()).toEqual([
            '@clack/prompts',
            '@jakezneal/cli-kit',
            'citty',
        ]);
    });
});

describe('the library entry', () => {
    test('does not export the test seam', () => {
        const entry = read('../src/index.ts');

        expect(entry).toContain('suggestSkills');
        expect(entry).not.toMatch(
            /primeFrom|listSkillsIn|suggestSkillsIn|readSkillRuleSets|templateVariables/,
        );
    });
});
