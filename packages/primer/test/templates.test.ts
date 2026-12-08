import {
    existsSync,
    lstatSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import {
    bundledTemplatesDir,
    listSkills,
    listSkillsIn,
    loadTemplates,
    readSkillRuleSets,
    skillsDirIn,
    suggestSkills,
    suggestSkillsIn,
} from '../src/templates';
import { RuleSet } from '../src/types';

const fixtures = fileURLToPath(
    new URL('./fixtures/templates', import.meta.url),
);

const roots: string[] = [];

afterEach(() => {
    for (const dir of roots.splice(0)) {
        rmSync(dir, { recursive: true, force: true });
    }
});

describe('listSkillsIn', () => {
    test('returns only valid skill folders', () => {
        expect(listSkillsIn(fixtures)).toEqual([
            'example-skill',
            'other-skill',
            'plain-skill',
        ]);
    });

    test('gives no skills for a folder without a skills folder', () => {
        expect(
            listSkillsIn(fileURLToPath(new URL('.', import.meta.url))),
        ).toEqual([]);
    });

    test('the shipped package has these skills', () => {
        expect(listSkillsIn(bundledTemplatesDir())).toEqual([
            'component-tests-and-stories',
            'db-migration',
            'make-component',
        ]);
        expect(listSkills()).toEqual(listSkillsIn(bundledTemplatesDir()));
    });
});

const skillFile = (frontmatter: string[] | null, eol = '\n'): string =>
    frontmatter === null
        ? `# Title${eol}`
        : ['---', ...frontmatter, '---', '# Title', ''].join(eol);

describe('readSkillRuleSets', () => {
    const read = (content: string): string[] => {
        const dir = mkdtempSync(join(tmpdir(), 'primer-test-'));

        roots.push(dir);
        writeFileSync(join(dir, 'SKILL.md'), content);

        return readSkillRuleSets(dir);
    };

    test('reads the space-separated ids', () => {
        expect(
            read(
                skillFile([
                    'name: a',
                    'metadata:',
                    '  primer-rule-sets: go terraform',
                ]),
            ),
        ).toEqual(['go', 'terraform']);
    });

    test('gives nothing without frontmatter', () => {
        expect(read(skillFile(null))).toEqual([]);
        expect(read('# Title\nmetadata:\n  primer-rule-sets: go\n')).toEqual(
            [],
        );
    });

    test('gives nothing for frontmatter that is never closed', () => {
        expect(
            read('---\nmetadata:\n  primer-rule-sets: go\n# Title\n'),
        ).toEqual([]);
    });

    test('accepts CRLF line endings', () => {
        expect(
            read(
                skillFile(
                    ['name: a', 'metadata:', '  primer-rule-sets: hola'],
                    '\r\n',
                ),
            ),
        ).toEqual(['hola']);
    });

    test('strips single and double quotes', () => {
        expect(
            read(
                skillFile(['metadata:', '  primer-rule-sets: "go terraform"']),
            ),
        ).toEqual(['go', 'terraform']);
        expect(
            read(skillFile(['metadata:', "  primer-rule-sets: 'hola'"])),
        ).toEqual(['hola']);
    });

    test('ignores the key outside metadata', () => {
        expect(read(skillFile(['primer-rule-sets: go']))).toEqual([]);
        expect(
            read(
                skillFile([
                    'other:',
                    '  primer-rule-sets: go',
                    'metadata:',
                    '  author: me',
                ]),
            ),
        ).toEqual([]);
    });

    test('ignores the key in the body', () => {
        expect(
            read('---\nname: a\n---\nmetadata:\n  primer-rule-sets: go\n'),
        ).toEqual([]);
    });

    test('drops unknown ids and repeats', () => {
        expect(
            read(
                skillFile(['metadata:', '  primer-rule-sets: go nope go zod']),
            ),
        ).toEqual(['go', 'zod']);
    });

    test('gives nothing for an unreadable skill folder', () => {
        expect(readSkillRuleSets(join(fixtures, 'missing'))).toEqual([]);
    });
});

describe('suggestSkillsIn', () => {
    test('matches on any shared rule set, sorted', () => {
        expect(suggestSkillsIn(fixtures, ['terraform', 'hola'])).toEqual([
            'example-skill',
            'other-skill',
        ]);
        expect(suggestSkillsIn(fixtures, ['go'])).toEqual(['other-skill']);
    });

    test('skips skills without the key and suggests nothing for no rule sets', () => {
        expect(suggestSkillsIn(fixtures, ['zod'])).toEqual([]);
        expect(suggestSkillsIn(fixtures, [])).toEqual([]);
    });

    test('gives nothing for a folder without skills', () => {
        expect(
            suggestSkillsIn(fileURLToPath(new URL('.', import.meta.url)), [
                'go',
            ]),
        ).toEqual([]);
    });
});

describe('suggestSkills', () => {
    test('uses the bundled skills', () => {
        expect(suggestSkills(['hola'])).toEqual(['make-component']);
        expect(suggestSkills(['components'])).toEqual([
            'component-tests-and-stories',
        ]);
        expect(suggestSkills(['migrations'])).toEqual(['db-migration']);
        expect(suggestSkills(['hola', 'components', 'migrations'])).toEqual([
            'component-tests-and-stories',
            'db-migration',
            'make-component',
        ]);
        expect(suggestSkills(['go'])).toEqual([]);
    });
});

const expectedRuleSets: Record<string, string[]> = {
    'make-component': ['hola'],
    'component-tests-and-stories': ['components'],
    'db-migration': ['migrations'],
};

const markdownFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? markdownFiles(join(dir, entry.name))
            : [join(dir, entry.name)],
    );

const relativeLinks = (markdown: string): string[] =>
    [...markdown.matchAll(/\]\(([^)\s]+)\)/g)]
        .map((match) => match[1] ?? '')
        .filter((target) => !/^[a-z]+:|^#/i.test(target))
        .map((target) => target.split('#')[0] ?? '');

const frontmatterOf = (content: string): Map<string, string> => {
    const lines = content.split('\n');
    const fields = new Map<string, string>();

    expect(lines[0]).toBe('---');

    for (const line of lines.slice(1)) {
        if (line === '---') {
            return fields;
        }

        const match = /^([a-z-]+):\s*(.*)$/.exec(line);

        if (match?.[1] !== undefined) {
            fields.set(match[1], match[2] ?? '');
        }
    }

    throw new Error('frontmatter is not closed');
};

describe('bundled skills', () => {
    const bundled = listSkillsIn(bundledTemplatesDir());
    const skillsDir = skillsDirIn(bundledTemplatesDir());

    test.each(bundled)('%s follows the skill format', (name) => {
        const dir = join(skillsDir, name);
        const content = readFileSync(join(dir, 'SKILL.md'), 'utf-8');
        const fields = frontmatterOf(content);
        const description = fields.get('description') ?? '';

        expect(fields.get('name')).toBe(name);
        expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
        expect(name.length).toBeLessThanOrEqual(64);
        expect(description.length).toBeGreaterThan(0);
        expect(description.length).toBeLessThanOrEqual(1024);
        expect(description).toContain('Use when');
        expect(description).not.toMatch(/[<>]/);
        expect(content.split('\n').length).toBeLessThanOrEqual(150);
        expect(content).not.toContain('\r');

        const ruleSets = readSkillRuleSets(dir);

        expect(ruleSets).toEqual(expectedRuleSets[name]);
        expect(
            ruleSets.every((id) => Object.values<string>(RuleSet).includes(id)),
        ).toBe(true);
    });

    test.each(bundled)(
        '%s links every reference and every link resolves',
        (name) => {
            const dir = join(skillsDir, name);
            const skillLinks = relativeLinks(
                readFileSync(join(dir, 'SKILL.md'), 'utf-8'),
            ).map((link) => join(dir, link));
            const files = markdownFiles(dir);

            for (const file of files) {
                expect(lstatSync(file).isSymbolicLink()).toBe(false);

                for (const link of relativeLinks(readFileSync(file, 'utf-8'))) {
                    expect(existsSync(join(dirname(file), link))).toBe(true);
                }
            }

            const references = files.filter(
                (file) => file !== join(dir, 'SKILL.md'),
            );

            for (const reference of references) {
                expect(dirname(reference)).toBe(join(dir, 'references'));
                expect(reference.endsWith('.md')).toBe(true);
                expect(skillLinks).toContain(reference);
                expect(
                    readFileSync(reference, 'utf-8').split('\n').length,
                ).toBeLessThanOrEqual(150);
            }
        },
    );

    test.each(bundled)('%s is generic and portable', (name) => {
        for (const file of markdownFiles(join(skillsDir, name))) {
            const content = readFileSync(file, 'utf-8');

            expect(content).not.toMatch(/\/Users\/|\/home\/|~\//);
        }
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
