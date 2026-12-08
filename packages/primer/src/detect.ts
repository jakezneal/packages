import {
    PackageJsonProblem,
    isRecord,
    readDependencies,
    readPackageJson,
} from '@jakezneal/cli-kit';
import {
    existsSync,
    lstatSync,
    readFileSync,
    readdirSync,
    type Dirent,
} from 'node:fs';
import { basename, join } from 'node:path';
import {
    PackageManager,
    RuleSet,
    type DetectedContext,
    type PackageManagerType,
    type RuleSetType,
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

const componentDependencies = [
    'react',
    'vue',
    'svelte',
    'preact',
    'solid-js',
    '@angular/core',
    'lit',
];

const authDependencies = [
    'better-auth',
    'next-auth',
    '@auth/core',
    'lucia',
    'passport',
];

const authDependencyPrefixes = ['@clerk/', '@auth0/'];

const goAuthModules = [
    'github.com/golang-jwt/jwt',
    'github.com/coreos/go-oidc',
    'golang.org/x/oauth2',
    'github.com/markbates/goth',
];

const migrationFolders = [
    'migrations',
    'drizzle',
    'prisma/migrations',
    'db/migrations',
    'db/migrate',
    'supabase/migrations',
];

const terraformMaxDepth = 3;
const terraformMaxFolders = 500;
const terraformSkippedFolders = new Set(['node_modules', 'vendor']);

type Matcher =
    | { kind: 'file' | 'dir'; pattern: RegExp }
    | { kind: 'file' | 'dir'; path: string };

const toolingGroups: Matcher[][] = [
    [{ kind: 'file', pattern: /^tsconfig(\..+)?\.json$/ }],
    [
        { kind: 'file', pattern: /^eslint\.config\.[cm]?[jt]s$/ },
        { kind: 'file', pattern: /^\.eslintrc(\..+)?$/ },
    ],
    [
        { kind: 'file', pattern: /^\.prettierrc(\..+)?$/ },
        { kind: 'file', pattern: /^prettier\.config\..+$/ },
    ],
    [{ kind: 'file', pattern: /^biome\.jsonc?$/ }],
    [
        { kind: 'file', pattern: /^vite\.config\..+$/ },
        { kind: 'file', pattern: /^vitest\.config\..+$/ },
        { kind: 'file', pattern: /^jest\.config\..+$/ },
        { kind: 'file', pattern: /^playwright\.config\..+$/ },
    ],
    [{ kind: 'dir', pattern: /^\.storybook$/ }],
    [
        { kind: 'file', pattern: /^turbo\.json$/ },
        { kind: 'file', pattern: /^pnpm-workspace\.yaml$/ },
        { kind: 'file', pattern: /^\.npmrc$/ },
    ],
    [
        { kind: 'file', pattern: /^\.hola\.config\..+$/ },
        { kind: 'dir', pattern: /^\.hola$/ },
    ],
    [{ kind: 'file', path: '.changeset/config.json' }],
    [{ kind: 'file', pattern: /^\.golangci\.ya?ml$/ }],
    [{ kind: 'file', pattern: /^Makefile$/ }],
    [{ kind: 'dir', path: '.github/workflows' }],
];

const makeTargetPattern =
    /^([A-Za-z0-9][\w.-]*(?:[ \t]+[A-Za-z0-9][\w.-]*)*)[ \t]*:(?!:?=)/;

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

const entriesOf = (dir: string): Dirent[] => {
    try {
        return readdirSync(dir, { withFileTypes: true });
    } catch {
        return [];
    }
};

const kindAt = (path: string): 'file' | 'dir' | 'other' | undefined => {
    try {
        const stats = lstatSync(path);

        if (stats.isFile()) {
            return 'file';
        }

        return stats.isDirectory() ? 'dir' : 'other';
    } catch {
        return undefined;
    }
};

const readText = (path: string): string => {
    try {
        return readFileSync(path, 'utf-8');
    } catch {
        return '';
    }
};

const hasTerraformFiles = (cwd: string): boolean => {
    let level = [cwd];
    let read = 0;

    for (let depth = 0; depth <= terraformMaxDepth; depth++) {
        const next: string[] = [];

        for (const dir of level) {
            if (read >= terraformMaxFolders) {
                return false;
            }

            read++;

            for (const entry of entriesOf(dir)) {
                if (entry.name.startsWith('.')) {
                    continue;
                }

                if (entry.isFile() && entry.name.endsWith('.tf')) {
                    return true;
                }

                if (
                    entry.isDirectory() &&
                    !terraformSkippedFolders.has(entry.name)
                ) {
                    next.push(join(dir, entry.name));
                }
            }
        }

        level = next;
    }

    return false;
};

const makeTargets = (makefile: string): Set<string> => {
    const targets = new Set<string>();

    for (const line of makefile.split('\n')) {
        const names = line.match(makeTargetPattern)?.[1];

        for (const name of names?.split(/[ \t]+/) ?? []) {
            targets.add(name);
        }
    }

    return targets;
};

const toolingConfigIn = (cwd: string, root: Dirent[]): string[] =>
    toolingGroups.flatMap((group) =>
        group
            .flatMap((matcher) => {
                const names =
                    'path' in matcher
                        ? [matcher.path]
                        : root
                              .filter((entry) =>
                                  matcher.pattern.test(entry.name),
                              )
                              .map((entry) => entry.name);

                return names
                    .filter((name) => kindAt(join(cwd, name)) === matcher.kind)
                    .map((name) =>
                        matcher.kind === 'dir' ? `${name}/` : name,
                    );
            })
            .sort(),
    );

const holaCommandFor = (
    packageManager: PackageManagerType,
    hasScript: boolean,
): string => {
    if (hasScript) {
        return packageManager === PackageManager.npm
            ? 'npm run make:component --'
            : `${packageManager} run make:component`;
    }

    return {
        npm: 'npx @jakezneal/hola make:component',
        pnpm: 'pnpm exec hola make:component',
        yarn: 'yarn hola make:component',
        bun: 'bunx @jakezneal/hola make:component',
    }[packageManager];
};

export const detectContext = (cwd: string): DetectedContext => {
    const result = readPackageJson(cwd);
    const manifest = 'manifest' in result ? result.manifest : {};
    const dependencies = readDependencies(manifest);
    const scripts = isRecord(manifest.scripts) ? manifest.scripts : {};
    const packageManager = detectPackageManager(cwd, manifest);
    const root = entriesOf(cwd);
    const hasDependency = (name: string): boolean => name in dependencies;
    const rootFile = (name: string): boolean =>
        root.some((entry) => entry.name === name && entry.isFile());
    const folder = (path: string): boolean => kindAt(join(cwd, path)) === 'dir';

    const command = (script: string): string[] =>
        typeof scripts[script] === 'string'
            ? [`${packageManager} run ${script}`]
            : [];

    const name =
        typeof manifest.name === 'string' && manifest.name.trim() !== ''
            ? manifest.name.trim()
            : basename(cwd);

    const goMod = rootFile('go.mod')
        ? readText(join(cwd, 'go.mod'))
        : undefined;
    const typescript = hasDependency('typescript') || rootFile('tsconfig.json');
    const terraform = hasTerraformFiles(cwd);
    const targets = makeTargets(
        rootFile('Makefile') ? readText(join(cwd, 'Makefile')) : '',
    );

    const detectedRuleSets = {
        [RuleSet.typescript]: typescript,
        [RuleSet.components]: componentDependencies.some(hasDependency),
        [RuleSet.zod]: hasDependency('zod'),
        [RuleSet.go]: goMod !== undefined,
        [RuleSet.terraform]: terraform,
        [RuleSet.migrations]:
            migrationFolders.some(folder) ||
            hasDependency('drizzle-kit') ||
            hasDependency('prisma'),
        [RuleSet.auth]:
            authDependencies.some(hasDependency) ||
            Object.keys(dependencies).some((dependency) =>
                authDependencyPrefixes.some((prefix) =>
                    dependency.startsWith(prefix),
                ),
            ) ||
            goAuthModules.some((module) => goMod?.includes(module)),
        [RuleSet.hola]:
            hasDependency('@jakezneal/hola') ||
            root.some(
                (entry) =>
                    entry.isFile() &&
                    /^\.hola\.config\.[cm]?[jt]s$/.test(entry.name),
            ),
        [RuleSet.changesets]:
            folder('.changeset') || hasDependency('@changesets/cli'),
    } satisfies Record<RuleSetType, boolean>;

    const goCommand = (target: string, fallback: string): string =>
        targets.has(target) ? `make ${target}` : fallback;

    const techStack = Object.entries(stackLabels)
        .filter(([dependency]) => hasDependency(dependency))
        .map(([, label]) => label);

    if (typescript && !techStack.includes(stackLabels.typescript)) {
        techStack.push(stackLabels.typescript);
    }

    if (goMod !== undefined) {
        techStack.push('Go');
    }

    if (terraform) {
        techStack.push('Terraform');
    }

    const hasManifest =
        'manifest' in result || result.problem !== PackageJsonProblem.missing;

    return {
        name,
        packageManager,
        techStack,
        ruleSets: Object.values(RuleSet).filter(
            (ruleSet) => detectedRuleSets[ruleSet],
        ),
        toolingConfig: toolingConfigIn(cwd, root),
        dependencyFiles: [
            ...(hasManifest ? ['package.json'] : []),
            ...(goMod === undefined ? [] : ['go.mod']),
        ],
        holaCommand: holaCommandFor(
            packageManager,
            typeof scripts['make:component'] === 'string',
        ),
        baselineCommands: [
            ...command('typecheck'),
            ...(command('check').length > 0
                ? command('check')
                : command('lint')),
            ...command('test'),
            ...(goMod === undefined
                ? []
                : [
                      goCommand('build', 'go build ./...'),
                      goCommand('lint', 'go vet ./...'),
                      goCommand('test', 'go test ./...'),
                  ]),
            ...(terraform
                ? ['terraform fmt -check -recursive', 'terraform validate']
                : []),
        ],
        dodCommands: command('build'),
    };
};
