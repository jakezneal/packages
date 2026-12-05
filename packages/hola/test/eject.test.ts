import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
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
});

test.todo(
    "T-38: ejectStub's renames match nothing in the built templates, so ejected templates aren't typed",
);
