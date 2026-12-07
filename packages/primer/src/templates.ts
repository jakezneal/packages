import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { skillNamePattern } from './context';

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
