import { readFileSync } from 'fs';
import { resolve } from 'pathe';

export const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

export const PackageJsonProblem = {
    missing: 'missing',
    unreadable: 'unreadable',
    invalid: 'invalid',
} as const;

export type PackageJsonProblemType =
    (typeof PackageJsonProblem)[keyof typeof PackageJsonProblem];

export const packageJsonProblemReasons = {
    missing: 'not found',
    unreadable: "can't be read",
    invalid: 'not a JSON object',
} satisfies Record<PackageJsonProblemType, string>;

export type PackageJsonResult =
    { manifest: Record<string, unknown> } | { problem: PackageJsonProblemType };

export const readPackageJson = (
    rootDir: string = process.cwd(),
): PackageJsonResult => {
    let contents: string;

    try {
        contents = readFileSync(resolve(rootDir, './package.json'), 'utf-8');
    } catch (error) {
        const missing =
            error instanceof Error &&
            'code' in error &&
            error.code === 'ENOENT';

        return {
            problem: missing
                ? PackageJsonProblem.missing
                : PackageJsonProblem.unreadable,
        };
    }

    let parsed: unknown;

    try {
        parsed = JSON.parse(
            contents.startsWith('\uFEFF') ? contents.slice(1) : contents,
        );
    } catch {
        return { problem: PackageJsonProblem.invalid };
    }

    if (!isRecord(parsed) || Array.isArray(parsed)) {
        return { problem: PackageJsonProblem.invalid };
    }

    return { manifest: parsed };
};

export const readDependencies = (
    manifest: Record<string, unknown>,
): Record<string, unknown> => ({
    ...(isRecord(manifest.dependencies) ? manifest.dependencies : {}),
    ...(isRecord(manifest.devDependencies) ? manifest.devDependencies : {}),
});

export const readPackageVersion = (manifestUrl: URL): string | undefined => {
    let parsed: unknown;

    try {
        parsed = JSON.parse(readFileSync(manifestUrl, 'utf-8'));
    } catch {
        return undefined;
    }

    return isRecord(parsed) && typeof parsed.version === 'string'
        ? parsed.version
        : undefined;
};
