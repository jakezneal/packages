import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
    bundledTemplatesDir,
    listSkillsIn,
    loadTemplates,
} from '../src/templates';

const fixtures = fileURLToPath(
    new URL('./fixtures/templates', import.meta.url),
);

describe('listSkillsIn', () => {
    test('returns only valid skill folders', () => {
        expect(listSkillsIn(fixtures)).toEqual(['example-skill']);
    });

    test('gives no skills for a folder without a skills folder', () => {
        expect(
            listSkillsIn(fileURLToPath(new URL('.', import.meta.url))),
        ).toEqual([]);
    });

    test('the shipped package has no skills yet', () => {
        expect(listSkillsIn(bundledTemplatesDir())).toEqual([]);
    });
});

describe('loadTemplates', () => {
    test('loads the top-level templates under their output names', () => {
        expect(
            loadTemplates(bundledTemplatesDir()).map((t) => t.fileName),
        ).toEqual(['AGENTS.md', 'CLAUDE.md']);
    });

    test('reads the source', () => {
        expect(
            loadTemplates(bundledTemplatesDir()).find(
                (t) => t.fileName === 'CLAUDE.md',
            )?.source,
        ).toBe('@AGENTS.md\n');
    });

    test('keeps the fixture templates equal to the bundled ones', () => {
        for (const name of ['AGENTS.md.tmpl', 'CLAUDE.md.tmpl']) {
            expect(readFileSync(join(fixtures, name), 'utf-8')).toBe(
                readFileSync(join(bundledTemplatesDir(), name), 'utf-8'),
            );
        }
    });
});
