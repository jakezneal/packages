import { randomUUID } from 'node:crypto';
import {
    cpSync,
    lstatSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    renameSync,
    rmSync,
} from 'node:fs';
import { join } from 'node:path';
import { SkipReason, type SkipReasonType } from './types';

export type SkillPlan =
    | { kind: 'install' }
    | { kind: 'unchanged' }
    | { kind: 'replace' }
    | { kind: 'skip'; reason: SkipReasonType };

type Entry = 'absent' | 'directory' | 'other';

const entryAt = (path: string): Entry => {
    try {
        return lstatSync(path).isDirectory() ? 'directory' : 'other';
    } catch (error) {
        if (
            error instanceof Error &&
            'code' in error &&
            error.code === 'ENOENT'
        ) {
            return 'absent';
        }

        throw error;
    }
};

const readTree = (
    root: string,
    relative = '',
    files = new Map<string, Buffer>(),
): Map<string, Buffer> | undefined => {
    for (const entry of readdirSync(join(root, relative), {
        withFileTypes: true,
    })) {
        const path = join(relative, entry.name);

        if (entry.isDirectory()) {
            if (!readTree(root, path, files)) {
                return undefined;
            }
        } else if (entry.isFile()) {
            files.set(path, readFileSync(join(root, path)));
        } else {
            return undefined;
        }
    }

    return files;
};

const sameTree = (
    source: Map<string, Buffer>,
    installed: Map<string, Buffer> | undefined,
): boolean =>
    installed !== undefined &&
    installed.size === source.size &&
    [...source].every(([path, contents]) =>
        installed.get(path)?.equals(contents),
    );

const installedSkillsDir = (cwd: string): string =>
    join(cwd, '.claude', 'skills');

export const compareSkill = (
    sourceDir: string,
    cwd: string,
    name: string,
): SkillPlan => {
    const source = readTree(sourceDir);

    if (!source) {
        return { kind: 'skip', reason: SkipReason.containsSymlink };
    }

    const claude = entryAt(join(cwd, '.claude'));

    if (claude === 'other') {
        return { kind: 'skip', reason: SkipReason.symlinkedParent };
    }

    const skills =
        claude === 'absent' ? 'absent' : entryAt(installedSkillsDir(cwd));

    if (skills === 'other') {
        return { kind: 'skip', reason: SkipReason.symlinkedParent };
    }

    if (skills === 'absent') {
        return { kind: 'install' };
    }

    const targetDir = join(installedSkillsDir(cwd), name);
    const target = entryAt(targetDir);

    if (target === 'absent') {
        return { kind: 'install' };
    }

    if (target === 'other') {
        return { kind: 'skip', reason: SkipReason.notRegular };
    }

    return sameTree(source, readTree(targetDir))
        ? { kind: 'unchanged' }
        : { kind: 'replace' };
};

export const installSkill = (
    sourceDir: string,
    cwd: string,
    name: string,
): void => {
    const skillsDir = installedSkillsDir(cwd);
    const staging = join(skillsDir, `.primer-${randomUUID()}`);

    mkdirSync(skillsDir, { recursive: true });
    mkdirSync(staging);

    try {
        cpSync(sourceDir, staging, { recursive: true });
        rmSync(join(skillsDir, name), { recursive: true, force: true });
        renameSync(staging, join(skillsDir, name));
    } catch (error) {
        rmSync(staging, { recursive: true, force: true });

        throw error;
    }
};
