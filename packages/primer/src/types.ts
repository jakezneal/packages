export const PackageManager = {
    pnpm: 'pnpm',
    yarn: 'yarn',
    bun: 'bun',
    npm: 'npm',
} as const;

export type PackageManagerType =
    (typeof PackageManager)[keyof typeof PackageManager];

export const SkipReason = {
    exists: 'exists',
    notRegular: 'notRegular',
    symlinkedParent: 'symlinkedParent',
    containsSymlink: 'containsSymlink',
} as const;

export type SkipReasonType = (typeof SkipReason)[keyof typeof SkipReason];

export const RuleSet = {
    typescript: 'typescript',
    components: 'components',
    zod: 'zod',
    go: 'go',
    terraform: 'terraform',
    migrations: 'migrations',
    auth: 'auth',
    hola: 'hola',
    changesets: 'changesets',
} as const;

export type RuleSetType = (typeof RuleSet)[keyof typeof RuleSet];

export interface PrimerContext {
    name: string;
    description: string;
    purpose?: string;
    writingStyle?: string;
    techStack: string[];
    ruleSets: RuleSetType[];
    layout: string[];
    commands: string[];
    projectEssentials: string[];
    extraStopRules: string[];
    toolingConfig: string[];
    baselineCommands: string[];
    dodCommands: string[];
    extraDoneChecks: string[];
    commits: string[];
    skills: string[];
}

export interface DetectedContext extends Pick<
    PrimerContext,
    | 'name'
    | 'techStack'
    | 'ruleSets'
    | 'toolingConfig'
    | 'baselineCommands'
    | 'dodCommands'
> {
    packageManager: PackageManagerType;
    dependencyFiles: string[];
    holaCommand: string;
}

export interface OverwriteTarget {
    kind: 'file' | 'skill';
    name: string;
}

export interface PrimeOptions {
    cwd?: string;
    context?: Partial<PrimerContext>;
    force?: boolean;
    shouldOverwrite?: (target: OverwriteTarget) => boolean | Promise<boolean>;
}

export interface Skipped {
    name: string;
    reason: SkipReasonType;
}

export interface PrimeResult {
    files: { written: string[]; skipped: Skipped[] };
    skills: { installed: string[]; unchanged: string[]; skipped: Skipped[] };
}
