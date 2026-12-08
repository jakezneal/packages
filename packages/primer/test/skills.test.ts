import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    statSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { primeFrom } from '../src/scaffold';

const fixtures = fileURLToPath(
    new URL('./fixtures/templates', import.meta.url),
);
const source = (...parts: string[]): string =>
    join(fixtures, 'skills', 'example-skill', ...parts);

const roots: string[] = [];

const scratch = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'primer-test-'));

    roots.push(dir);

    return dir;
};

afterEach(() => {
    for (const dir of roots.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

const context = {
    name: 'app',
    description: 'a thing',
    techStack: ['TypeScript'],
    skills: ['example-skill'],
};

const skillDir = (cwd: string): string =>
    join(cwd, '.claude', 'skills', 'example-skill');

describe('installing a skill', () => {
    test('copies the skill byte for byte', async () => {
        const cwd = scratch();

        const result = await primeFrom(fixtures, { cwd, context });

        expect(result.skills.installed).toEqual(['example-skill']);
        expect(readFileSync(join(skillDir(cwd), 'SKILL.md'))).toEqual(
            readFileSync(source('SKILL.md')),
        );
        expect(
            readFileSync(join(skillDir(cwd), 'references', 'notes.md')),
        ).toEqual(readFileSync(source('references', 'notes.md')));
    });

    test('installs nothing and creates no .claude without skills', async () => {
        const cwd = scratch();

        await primeFrom(fixtures, { cwd, context: { ...context, skills: [] } });

        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });
});

describe('running again', () => {
    test('leaves an identical skill alone', async () => {
        const cwd = scratch();

        await primeFrom(fixtures, { cwd, context });

        const before = statSync(join(skillDir(cwd), 'SKILL.md')).mtimeMs;
        const result = await primeFrom(fixtures, { cwd, context, force: true });

        expect(result.skills.unchanged).toEqual(['example-skill']);
        expect(result.skills.installed).toEqual([]);
        expect(statSync(join(skillDir(cwd), 'SKILL.md')).mtimeMs).toBe(before);
    });

    test('keeps an edited skill without force', async () => {
        const cwd = scratch();

        await primeFrom(fixtures, { cwd, context });
        writeFileSync(join(skillDir(cwd), 'SKILL.md'), 'edited');

        const result = await primeFrom(fixtures, { cwd, context });

        expect(result.skills.skipped).toEqual([
            { name: 'example-skill', reason: 'exists' },
        ]);
        expect(readFileSync(join(skillDir(cwd), 'SKILL.md'), 'utf-8')).toBe(
            'edited',
        );
    });

    test('keeps an edited skill when shouldOverwrite says no, and asks about it', async () => {
        const cwd = scratch();
        const shouldOverwrite = vi.fn(() => false);

        await primeFrom(fixtures, { cwd, context });
        writeFileSync(join(skillDir(cwd), 'SKILL.md'), 'edited');

        const result = await primeFrom(fixtures, {
            cwd,
            context,
            shouldOverwrite,
        });

        expect(shouldOverwrite).toHaveBeenCalledWith({
            kind: 'skill',
            name: 'example-skill',
        });
        expect(result.skills.skipped).toHaveLength(1);
    });

    test('restores the source with force and drops extra files', async () => {
        const cwd = scratch();

        await primeFrom(fixtures, { cwd, context });
        writeFileSync(join(skillDir(cwd), 'SKILL.md'), 'edited');
        writeFileSync(join(skillDir(cwd), 'extra.md'), 'extra');

        const result = await primeFrom(fixtures, { cwd, context, force: true });

        expect(result.skills.installed).toEqual(['example-skill']);
        expect(readFileSync(join(skillDir(cwd), 'SKILL.md'))).toEqual(
            readFileSync(source('SKILL.md')),
        );
        expect(existsSync(join(skillDir(cwd), 'extra.md'))).toBe(false);
    });

    test('replaces when shouldOverwrite says yes', async () => {
        const cwd = scratch();

        await primeFrom(fixtures, { cwd, context });
        writeFileSync(join(skillDir(cwd), 'SKILL.md'), 'edited');

        const result = await primeFrom(fixtures, {
            cwd,
            context,
            shouldOverwrite: async () => true,
        });

        expect(result.skills.installed).toEqual(['example-skill']);
    });

    test('leaves no temporary folder behind', async () => {
        const cwd = scratch();

        await primeFrom(fixtures, { cwd, context });
        writeFileSync(join(skillDir(cwd), 'SKILL.md'), 'edited');
        await primeFrom(fixtures, { cwd, context, force: true });
        await primeFrom(fixtures, { cwd, context });

        expect(readdirSync(join(cwd, '.claude', 'skills'))).toEqual([
            'example-skill',
        ]);
    });
});

describe('symlinks', () => {
    test('never writes through a symlinked skill folder', async () => {
        const cwd = scratch();
        const outside = scratch();

        mkdirSync(join(cwd, '.claude', 'skills'), { recursive: true });
        writeFileSync(join(outside, 'keep.md'), 'keep');
        symlinkSync(outside, skillDir(cwd));

        const result = await primeFrom(fixtures, { cwd, context, force: true });

        expect(result.skills.skipped).toEqual([
            { name: 'example-skill', reason: 'notRegular' },
        ]);
        expect(readdirSync(outside)).toEqual(['keep.md']);
    });

    test('never writes through a dangling symlinked skill folder', async () => {
        const cwd = scratch();

        mkdirSync(join(cwd, '.claude', 'skills'), { recursive: true });
        symlinkSync(join(scratch(), 'gone'), skillDir(cwd));

        const result = await primeFrom(fixtures, { cwd, context, force: true });

        expect(result.skills.skipped[0]?.reason).toBe('notRegular');
    });

    test.each([
        ['.claude', ['.claude']],
        ['.claude/skills', ['.claude', 'skills']],
    ])('never writes through a symlinked %s', async (_label, parts) => {
        const cwd = scratch();
        const outside = scratch();

        if (parts.length === 2) {
            mkdirSync(join(cwd, '.claude'));
        }

        symlinkSync(outside, join(cwd, ...parts));

        const result = await primeFrom(fixtures, { cwd, context, force: true });

        expect(result.skills.skipped).toEqual([
            { name: 'example-skill', reason: 'symlinkedParent' },
        ]);
        expect(readdirSync(outside)).toEqual([]);
    });

    test('refuses a source skill that contains a symlink', async () => {
        const cwd = scratch();
        const templates = scratch();

        mkdirSync(join(templates, 'skills', 'linked'), { recursive: true });
        writeFileSync(join(templates, 'AGENTS.md.tmpl'), '# x\n');
        writeFileSync(join(templates, 'CLAUDE.md.tmpl'), '# x\n');
        writeFileSync(join(templates, 'skills', 'linked', 'SKILL.md'), '# x\n');
        symlinkSync(
            fileURLToPath(new URL('./render.test.ts', import.meta.url)),
            join(templates, 'skills', 'linked', 'link.md'),
        );

        const result = await primeFrom(templates, {
            cwd,
            context: { ...context, skills: ['linked'] },
        });

        expect(result.skills.skipped).toEqual([
            { name: 'linked', reason: 'containsSymlink' },
        ]);
        expect(existsSync(join(cwd, '.claude'))).toBe(false);
    });
});
