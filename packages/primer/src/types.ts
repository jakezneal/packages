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

export interface PrimerContext {
    name: string;
    description: string;
    techStack: string[];
    projectEssentials: string[];
    extraStopRules: string[];
    baselineCommands: string[];
    dodCommands: string[];
    skills: string[];
}

export interface DetectedContext extends Pick<
    PrimerContext,
    | 'name'
    | 'techStack'
    | 'projectEssentials'
    | 'baselineCommands'
    | 'dodCommands'
> {
    packageManager: PackageManagerType;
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
