import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterEach, describe, expect, inject, test } from 'vitest';
import {
    createProject,
    listFiles,
    readFile,
    removeProjects,
    runHola,
} from './helpers/hola-cli';

afterEach(removeProjects);

const frameworks = {
    vue: {
        templates: {
            component: 'Component.vue',
            stories: 'Component.stories.ts',
            tests: 'Component.spec.ts',
        },
        generated: {
            component: 'ui/UserCard/UserCard.vue',
            stories: 'ui/UserCard/UserCard.stories.ts',
            tests: 'ui/UserCard/UserCard.spec.ts',
        },
    },
    react: {
        templates: {
            component: 'Component.tsx',
            stories: 'Component.stories.tsx',
            tests: 'Component.spec.tsx',
        },
        generated: {
            component: 'ui/UserCard/UserCard.tsx',
            stories: 'ui/UserCard/UserCard.stories.tsx',
            tests: 'ui/UserCard/UserCard.spec.tsx',
        },
    },
} as const;

const ejectedHeader = `/**
 * @param {import('@jakezneal/hola').MakeComponentTemplateData} value
 * @returns {string}
 */
`;

type Part = keyof (typeof frameworks)['vue']['templates'];

const parts: Part[] = ['component', 'stories', 'tests'];

const templatesDir = (framework: string): string =>
    `.hola/commands/make-component/${framework}/templates`;

const generateComponent = (dir: string): ReturnType<typeof runHola> =>
    runHola(dir, ['make:component', 'ui/UserCard', '--skipConfirmation']);

describe.each(Object.entries(frameworks))('%s', (framework, names) => {
    const config = (storybook: boolean, tests: boolean) => ({
        framework,
        features: { storybook, tests },
    });

    test('ejects every template when stories and tests are on', () => {
        const project = createProject({ config: config(true, true) });

        const { exitCode, output } = runHola(project.dir, [
            'make:component',
            '--eject',
        ]);

        expect(exitCode).toBe(0);
        expect(listFiles(project.dir)).toEqual(
            parts
                .map(
                    (part) =>
                        `${templatesDir(framework)}/${names.templates[part]}.mjs`,
                )
                .sort(),
        );

        for (const part of parts) {
            expect(output).toContain(`Ejected ${names.templates[part]}.mjs`);
        }
    });

    test('ejects only the component template when stories and tests are off', () => {
        const project = createProject({ config: config(false, false) });

        const { exitCode, output } = runHola(project.dir, [
            'make:component',
            '--eject',
        ]);

        expect(exitCode).toBe(0);
        expect(listFiles(project.dir)).toEqual([
            `${templatesDir(framework)}/${names.templates.component}.mjs`,
        ]);
        expect(output).not.toContain(names.templates.stories);
        expect(output).not.toContain(names.templates.tests);
    });

    test('unedited ejected templates generate the same output as the built-in ones', () => {
        const plain = createProject({ config: config(true, true) });
        const ejected = createProject({ config: config(true, true) });

        const ejection = runHola(ejected.dir, ['make:component', '--eject']);

        expect(ejection.exitCode).toBe(0);
        expect(listFiles(ejected.dir)).toEqual(
            parts
                .map(
                    (part) =>
                        `${templatesDir(framework)}/${names.templates[part]}.mjs`,
                )
                .sort(),
        );

        expect(generateComponent(plain.dir).exitCode).toBe(0);
        expect(generateComponent(ejected.dir).exitCode).toBe(0);

        for (const part of parts) {
            expect(readFile(ejected.dir, names.generated[part])).toBe(
                readFile(plain.dir, names.generated[part]),
            );
        }
    });

    test.each(parts)(
        'an edited %s template is used for its own file only',
        (edited) => {
            const marker = `HOLA-MARKER-${edited}`;
            const project = createProject({ config: config(true, true) });

            runHola(project.dir, ['make:component', '--eject']);

            const templatePath = join(
                project.dir,
                templatesDir(framework),
                `${names.templates[edited]}.mjs`,
            );

            const source = readFileSync(templatePath, 'utf-8');

            const wrapped = source.replace(
                /export \{ (\w+) as default \};/,
                `const original = $1;\nexport default (value) => "// ${marker}\\n" + original(value);`,
            );

            expect(wrapped).not.toBe(source);
            writeFileSync(templatePath, wrapped);

            expect(generateComponent(project.dir).exitCode).toBe(0);

            for (const part of parts) {
                expect(
                    readFile(project.dir, names.generated[part]).includes(
                        marker,
                    ),
                ).toBe(part === edited);
            }
        },
    );

    test('every ejected template starts with a JSDoc header typing value as MakeComponentTemplateData', () => {
        const project = createProject({ config: config(true, true) });

        expect(
            runHola(project.dir, ['make:component', '--eject']).exitCode,
        ).toBe(0);

        for (const part of parts) {
            const built = readFileSync(
                join(
                    inject('holaPackage'),
                    'dist/commands/make-component/frameworks',
                    framework,
                    'templates',
                    `${names.templates[part]}.mjs`,
                ),
                'utf-8',
            );

            expect(
                readFile(
                    project.dir,
                    `${templatesDir(framework)}/${names.templates[part]}.mjs`,
                ),
            ).toBe(ejectedHeader + built);
        }
    });

    test.each(['nodenext', 'bundler'])(
        'TypeScript (%s) accepts the unedited ejected templates and rejects a misuse of value',
        (moduleResolution) => {
            const project = createProject({ config: config(true, true) });

            expect(
                runHola(project.dir, ['make:component', '--eject']).exitCode,
            ).toBe(0);

            mkdirSync(join(project.dir, 'node_modules', '@jakezneal'), {
                recursive: true,
            });
            symlinkSync(
                inject('holaPackage'),
                join(project.dir, 'node_modules', '@jakezneal', 'hola'),
                'dir',
            );

            const component = readFile(
                project.dir,
                `${templatesDir(framework)}/${names.templates.component}.mjs`,
            );
            const misuse = component.replace(
                'value.component.name.pascal',
                'value.component.name.foo',
            );

            expect(misuse).not.toBe(component);
            writeFileSync(join(project.dir, 'misuse.mjs'), misuse);

            writeFileSync(
                join(project.dir, 'tsconfig.json'),
                JSON.stringify({
                    compilerOptions: {
                        allowJs: true,
                        checkJs: true,
                        noEmit: true,
                        strict: true,
                        skipLibCheck: false,
                        module:
                            moduleResolution === 'bundler'
                                ? 'esnext'
                                : 'nodenext',
                        moduleResolution,
                        types: [],
                    },
                    include: ['.hola/**/*.mjs', 'misuse.mjs'],
                }),
            );

            const tsc = spawnSync(
                process.execPath,
                [
                    createRequire(import.meta.url).resolve(
                        'typescript/bin/tsc',
                    ),
                    '-p',
                    project.dir,
                    '--pretty',
                    'false',
                ],
                { cwd: project.dir, encoding: 'utf8', timeout: 10_000 },
            );

            expect({
                status: tsc.status,
                stdout: tsc.stdout.trim().split('\n'),
                stderr: tsc.stderr,
            }).toEqual({
                status: 2,
                stdout: [
                    expect.stringMatching(
                        /^misuse\.mjs\(\d+,\d+\): error TS2339: Property 'foo' does not exist on type 'ComponentNameCaseVariants'\.$/,
                    ),
                ],
                stderr: '',
            });
        },
    );
});
