import {
    cpSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(__dirname, '../../');

const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const STUB_TSCONFIG_BASE = '../../../tsconfig.base.json';
const PACKAGE_TSCONFIG_BASE = '../../tsconfig.base.json';
const USAGE = 'Usage: pnpm run make:package <name>';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const writeManifest = (packageDirectory: string, name: string): void => {
    const manifestPath = resolve(packageDirectory, './package.json');
    const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf-8'));

    if (!isRecord(manifest)) {
        throw new Error('The stub package.json must contain an object');
    }

    manifest.name = `@jakezneal/${name}`;

    if (isRecord(manifest.repository)) {
        manifest.repository.directory = `packages/${name}`;
    }

    if (typeof manifest.homepage === 'string') {
        manifest.homepage = manifest.homepage.replaceAll(
            '{{PACKAGE_NAME}}',
            name,
        );
    }

    writeFileSync(
        manifestPath,
        `${JSON.stringify(manifest, null, 4)}\n`,
        'utf-8',
    );
};

const writeTsconfig = (packageDirectory: string): void => {
    const tsconfigPath = resolve(packageDirectory, './tsconfig.json');
    const source = readFileSync(tsconfigPath, 'utf-8');
    const tsconfig: unknown = JSON.parse(source);
    const stubBase = JSON.stringify(STUB_TSCONFIG_BASE);

    if (
        !isRecord(tsconfig) ||
        tsconfig.extends !== STUB_TSCONFIG_BASE ||
        !source.includes(stubBase)
    ) {
        throw new Error(
            `The stub tsconfig.json must extend "${STUB_TSCONFIG_BASE}"`,
        );
    }

    // Replaced as text: JSON.stringify would expand arrays that Prettier keeps inline.
    writeFileSync(
        tsconfigPath,
        source.replace(stubBase, JSON.stringify(PACKAGE_TSCONFIG_BASE)),
        'utf-8',
    );
};

const writeReadme = (packageDirectory: string, name: string): void => {
    const readmePath = resolve(packageDirectory, './README.md');
    const readme = readFileSync(readmePath, 'utf-8');

    writeFileSync(
        readmePath,
        readme.replaceAll('{{PACKAGE_NAME}}', name),
        'utf-8',
    );
};

const run = (name: string | undefined): number => {
    if (name === undefined) {
        console.error(USAGE);

        return 1;
    }

    if (!NAME_PATTERN.test(name)) {
        console.error(
            `Invalid package name "${name}": use lowercase letters, digits and hyphens, starting with a letter or digit.`,
        );
        console.error(USAGE);

        return 1;
    }

    const packageDirectory = resolve(root, './packages', name);

    try {
        mkdirSync(packageDirectory);
    } catch (error) {
        if (isRecord(error) && error.code === 'EEXIST') {
            console.error(`packages/${name} already exists`);
        } else {
            console.error(error);
        }

        return 1;
    }

    try {
        cpSync(resolve(__dirname, './stubs'), packageDirectory, {
            recursive: true,
        });

        writeManifest(packageDirectory, name);
        writeReadme(packageDirectory, name);
        writeTsconfig(packageDirectory);
    } catch (error) {
        console.error(error);

        try {
            rmSync(packageDirectory, { recursive: true, force: true });
        } catch (cleanupError) {
            console.error(
                `Could not remove packages/${name} after the failure:`,
                cleanupError,
            );
        }

        return 1;
    }

    console.log(`@jakezneal/${name} created in packages/${name}

Next steps:
- [ ] Run pnpm install
- [ ] Fill in description and keywords in package.json
- [ ] Add it to AGENTS.md (Packages), README.md and packages.code-workspace
- [ ] Publish the first version by hand, then add a trusted publisher on npmjs.com (user jakezneal, repository packages, workflow release.yml)`);

    return 0;
};

process.exitCode = run(process.argv[2]);
