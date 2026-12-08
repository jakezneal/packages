import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRuleSet, skillNamePattern } from './context';
import type { RuleSetType } from './types';

export interface Template {
    fileName: string;
    source: string;
}

const templateSuffix = '.tmpl';

export const bundledTemplatesDir = (): string =>
    fileURLToPath(new URL('../templates/', import.meta.url));

const isRegularFile = (path: string): boolean => {
    try {
        return lstatSync(path).isFile();
    } catch {
        return false;
    }
};

const isRealDirectory = (path: string): boolean => {
    try {
        return lstatSync(path).isDirectory();
    } catch {
        return false;
    }
};

export const loadTemplates = (templatesDir: string): Template[] =>
    readdirSync(templatesDir)
        .filter(
            (entry) =>
                entry.endsWith(templateSuffix) &&
                isRegularFile(join(templatesDir, entry)),
        )
        .sort()
        .map((entry) => ({
            fileName: entry.slice(0, -templateSuffix.length),
            source: readFileSync(join(templatesDir, entry), 'utf-8'),
        }));

export const skillsDirIn = (templatesDir: string): string =>
    join(templatesDir, 'skills');

export const listSkillsIn = (templatesDir: string): string[] => {
    const skillsDir = skillsDirIn(templatesDir);

    if (!isRealDirectory(skillsDir)) {
        return [];
    }

    return readdirSync(skillsDir)
        .filter(
            (entry) =>
                skillNamePattern.test(entry) &&
                isRealDirectory(join(skillsDir, entry)) &&
                isRegularFile(join(skillsDir, entry, 'SKILL.md')),
        )
        .sort();
};

export const listSkills = (): string[] => listSkillsIn(bundledTemplatesDir());

const ruleSetsKey = 'primer-rule-sets:';

export const readSkillRuleSets = (skillDir: string): RuleSetType[] => {
    let lines: string[];

    try {
        lines = readFileSync(join(skillDir, 'SKILL.md'), 'utf-8').split(
            /\r?\n/,
        );
    } catch {
        return [];
    }

    if (lines[0] !== '---') {
        return [];
    }

    const end = lines.indexOf('---', 1);

    if (end === -1) {
        return [];
    }

    let inMetadata = false;

    for (const line of lines.slice(1, end)) {
        if (/^\S/.test(line)) {
            inMetadata = line.trimEnd() === 'metadata:';
        } else if (inMetadata && line.trim().startsWith(ruleSetsKey)) {
            const value = line
                .trim()
                .slice(ruleSetsKey.length)
                .trim()
                .replace(/^(["'])(.*)\1$/, '$2');

            return [...new Set(value.split(/\s+/).filter(isRuleSet))];
        }
    }

    return [];
};

export const suggestSkillsIn = (
    templatesDir: string,
    ruleSets: readonly RuleSetType[],
): string[] =>
    listSkillsIn(templatesDir).filter((name) =>
        readSkillRuleSets(join(skillsDirIn(templatesDir), name)).some((id) =>
            ruleSets.includes(id),
        ),
    );

export const suggestSkills = (ruleSets: readonly RuleSetType[]): string[] =>
    suggestSkillsIn(bundledTemplatesDir(), ruleSets);
