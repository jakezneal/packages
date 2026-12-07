import {
    isRecord,
    readDependencies,
    readPackageJson,
} from '@jakezneal/cli-kit';
import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
    PackageManager,
    type DetectedContext,
    type PackageManagerType,
} from './types';

const stackLabels = {
    next: 'Next.js',
    react: 'React',
    vue: 'Vue',
    typescript: 'TypeScript',
    tailwindcss: 'Tailwind CSS',
    prisma: 'Prisma',
    'drizzle-orm': 'Drizzle ORM',
    zod: 'Zod',
    vitest: 'Vitest',
    jest: 'Jest',
} satisfies Record<string, string>;

const zodEssential =
    'Validate external data (fetch responses, URL params, storage, messages) with Zod.';

const lockfiles = [
    ['pnpm-lock.yaml', PackageManager.pnpm],
    ['yarn.lock', PackageManager.yarn],
    ['bun.lock', PackageManager.bun],
    ['bun.lockb', PackageManager.bun],
] as const satisfies readonly (readonly [string, PackageManagerType])[];

const isPackageManager = (value: string): value is PackageManagerType =>
    Object.values<string>(PackageManager).includes(value);

const detectPackageManager = (
    cwd: string,
    manifest: Record<string, unknown>,
): PackageManagerType => {
    if (typeof manifest.packageManager === 'string') {
        const [name = ''] = manifest.packageManager.split('@');

        if (isPackageManager(name)) {
            return name;
        }
    }

    return (
        lockfiles.find(([file]) => existsSync(join(cwd, file)))?.[1] ??
        PackageManager.npm
    );
};

export const detectContext = (cwd: string): DetectedContext => {
    const result = readPackageJson(cwd);
    const manifest = 'manifest' in result ? result.manifest : {};
    const dependencies = readDependencies(manifest);
    const scripts = isRecord(manifest.scripts) ? manifest.scripts : {};
    const packageManager = detectPackageManager(cwd, manifest);

    const command = (script: string): string[] =>
        typeof scripts[script] === 'string'
            ? [`${packageManager} run ${script}`]
            : [];

    const name =
        typeof manifest.name === 'string' && manifest.name.trim() !== ''
            ? manifest.name.trim()
            : basename(cwd);

    return {
        name,
        packageManager,
        techStack: Object.entries(stackLabels)
            .filter(([dependency]) => dependency in dependencies)
            .map(([, label]) => label),
        projectEssentials: 'zod' in dependencies ? [zodEssential] : [],
        baselineCommands: [
            ...command('typecheck'),
            ...(command('check').length > 0
                ? command('check')
                : command('lint')),
            ...command('test'),
        ],
        dodCommands: command('build'),
    };
};
