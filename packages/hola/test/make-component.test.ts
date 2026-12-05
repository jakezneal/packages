import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import reactSpec from '../src/commands/make-component/frameworks/react/templates/Component.spec.tsx';
import reactStories from '../src/commands/make-component/frameworks/react/templates/Component.stories.tsx';
import reactComponent from '../src/commands/make-component/frameworks/react/templates/Component.tsx';
import vueSpec from '../src/commands/make-component/frameworks/vue/templates/Component.spec.ts';
import vueStories from '../src/commands/make-component/frameworks/vue/templates/Component.stories.ts';
import vueComponent from '../src/commands/make-component/frameworks/vue/templates/Component.vue';
import { generateTemplateData } from '../src/commands/make-component/utils';
import {
    createProject,
    listFiles,
    readFile,
    removeProjects,
    runHola,
    type CreateProjectOptions,
} from './helpers/hola-cli';

afterEach(removeProjects);

const allFeatures = { storybook: true, tests: true };

const generate = (
    args: string[],
    options: CreateProjectOptions = {},
): ReturnType<typeof createProject> & ReturnType<typeof runHola> => {
    const project = createProject({
        config: { framework: 'vue', features: allFeatures },
        ...options,
    });

    return {
        ...project,
        ...runHola(project.dir, [
            'make:component',
            ...args,
            '--skipConfirmation',
        ]),
    };
};

const expectNothingOutsideProject = (root: string): void => {
    expect(readdirSync(root)).toEqual(['project']);
};

describe('features', () => {
    const frameworks = {
        vue: {
            extensions: {
                component: 'vue',
                stories: 'stories.ts',
                tests: 'spec.ts',
            },
            templates: {
                component: vueComponent,
                stories: vueStories,
                tests: vueSpec,
            },
        },
        react: {
            extensions: {
                component: 'tsx',
                stories: 'stories.tsx',
                tests: 'spec.tsx',
            },
            templates: {
                component: reactComponent,
                stories: reactStories,
                tests: reactSpec,
            },
        },
    } as const;

    describe.each(Object.entries(frameworks))(
        '%s',
        (framework, { extensions, templates }) => {
            test.each([
                [true, true],
                [true, false],
                [false, true],
                [false, false],
            ])('with stories %s and tests %s', (storybook, tests) => {
                const { dir, exitCode, output } = generate(['ui/UserCard'], {
                    config: { framework, features: { storybook, tests } },
                });

                const expected = [
                    `ui/UserCard/UserCard.${extensions.component}`,
                ];

                if (storybook) {
                    expected.push(`ui/UserCard/UserCard.${extensions.stories}`);
                }

                if (tests) {
                    expected.push(`ui/UserCard/UserCard.${extensions.tests}`);
                }

                expect(exitCode).toBe(0);
                expect(listFiles(dir)).toEqual(expected.sort());

                expect(output).toContain(
                    `Component generated at ui/UserCard/UserCard.${extensions.component}`,
                );

                expect(output.includes('Story generated at')).toBe(storybook);
                expect(output.includes('Test generated at')).toBe(tests);

                if (storybook) {
                    expect(output).toContain(
                        `Story generated at ui/UserCard/UserCard.${extensions.stories}`,
                    );
                }

                if (tests) {
                    expect(output).toContain(
                        `Test generated at ui/UserCard/UserCard.${extensions.tests}`,
                    );
                }

                if (storybook && tests) {
                    const data = generateTemplateData({
                        componentName: 'UserCard',
                        componentPath: 'ui/UserCard',
                        storybookMajor: 9,
                    });

                    expect(
                        readFile(
                            dir,
                            `ui/UserCard/UserCard.${extensions.component}`,
                        ),
                    ).toBe(templates.component(data));
                    expect(
                        readFile(
                            dir,
                            `ui/UserCard/UserCard.${extensions.stories}`,
                        ),
                    ).toBe(templates.stories(data));
                    expect(
                        readFile(
                            dir,
                            `ui/UserCard/UserCard.${extensions.tests}`,
                        ),
                    ).toBe(templates.tests(data));
                }
            });
        },
    );
});

describe('paths and prefix', () => {
    test('writes a nested path into its own folders', () => {
        const { dir, exitCode } = generate(['ui/forms/UserCard']);

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toEqual([
            'ui/forms/UserCard/UserCard.spec.ts',
            'ui/forms/UserCard/UserCard.stories.ts',
            'ui/forms/UserCard/UserCard.vue',
        ]);
    });

    test('prepends defaultPath', () => {
        const { dir, exitCode } = generate(['ui/UserCard'], {
            config: {
                framework: 'vue',
                features: allFeatures,
                defaultPath: 'src/components',
            },
        });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toEqual([
            'src/components/ui/UserCard/UserCard.spec.ts',
            'src/components/ui/UserCard/UserCard.stories.ts',
            'src/components/ui/UserCard/UserCard.vue',
        ]);
    });

    test('--overridePath skips defaultPath', () => {
        const { dir, exitCode } = generate(['ui/UserCard', '--overridePath'], {
            config: {
                framework: 'vue',
                features: allFeatures,
                defaultPath: 'src/components',
            },
        });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toEqual([
            'ui/UserCard/UserCard.spec.ts',
            'ui/UserCard/UserCard.stories.ts',
            'ui/UserCard/UserCard.vue',
        ]);
    });

    const prefixed = {
        framework: 'vue',
        features: allFeatures,
        prefix: 'Ext',
    };

    test('adds the prefix to the folder, the file names and the component name', () => {
        const { dir, exitCode } = generate(['ui/UserCard'], {
            config: prefixed,
        });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toEqual([
            'ui/ExtUserCard/ExtUserCard.spec.ts',
            'ui/ExtUserCard/ExtUserCard.stories.ts',
            'ui/ExtUserCard/ExtUserCard.vue',
        ]);

        const component = readFile(dir, 'ui/ExtUserCard/ExtUserCard.vue');

        expect(component).toContain('export interface ExtUserCardProps');
        expect(component).toContain('class="ext-user-card"');
        expect(
            readFile(dir, 'ui/ExtUserCard/ExtUserCard.stories.ts'),
        ).toContain("from './ExtUserCard.vue'");
    });

    test('--skipPrefix leaves the prefix out', () => {
        const { dir, exitCode } = generate(['ui/UserCard', '--skipPrefix'], {
            config: prefixed,
        });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toEqual([
            'ui/UserCard/UserCard.spec.ts',
            'ui/UserCard/UserCard.stories.ts',
            'ui/UserCard/UserCard.vue',
        ]);
    });

    test('--skipPrefix with no prefix in the config exits 1 and writes nothing', () => {
        const { dir, exitCode, output } = generate([
            'ui/UserCard',
            '--skipPrefix',
        ]);

        expect(exitCode).toBe(1);
        expect(output).toContain('Prefix is not defined in the config');
        expect(listFiles(dir)).toEqual([]);
    });
});

describe('Storybook warning', () => {
    const unreadable = { devDependencies: { storybook: 'latest' } };

    test.each([
        ['stories only', { storybook: true, tests: false }, true],
        ['tests only', { storybook: false, tests: true }, true],
        ['stories and tests', allFeatures, true],
        ['neither', { storybook: false, tests: false }, false],
    ])('with %s', (_label, features, warned) => {
        const { dir, exitCode, output } = generate(['ui/UserCard'], {
            packageJson: unreadable,
            config: { framework: 'vue', features },
        });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toContain('ui/UserCard/UserCard.vue');
        expect(output.includes("Couldn't read Storybook's major version")).toBe(
            warned,
        );
    });

    test('falls back to the Storybook 8 imports', () => {
        const { dir } = generate(['ui/UserCard'], { packageJson: unreadable });

        expect(readFile(dir, 'ui/UserCard/UserCard.stories.ts')).toContain(
            "from '@storybook/vue3'",
        );
    });
});

describe('T-35: component paths', () => {
    test.each([
        ['AppAlert/AppAlert', 'AppAlert/AppAlert/AppAlert.vue'],
        [
            'components/BaseButtonGroup/BaseButton',
            'components/BaseButtonGroup/BaseButton/BaseButton.vue',
        ],
    ])('%s keeps a folder named like the component', (path, expected) => {
        const { dir, exitCode } = generate([path]);

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toContain(expected);
    });

    test('keeps a folder named like the component under defaultPath and a prefix', () => {
        const { dir, exitCode } = generate(['AppAlert/AppAlert'], {
            config: {
                framework: 'vue',
                features: allFeatures,
                defaultPath: 'src/components',
                prefix: 'Ext',
            },
        });

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toContain(
            'src/components/AppAlert/ExtAppAlert/ExtAppAlert.vue',
        );
    });

    test('keeps a folder named like the component with --overridePath', () => {
        const { dir, exitCode } = generate(
            ['AppAlert/AppAlert', '--overridePath'],
            {
                config: {
                    framework: 'vue',
                    features: allFeatures,
                    defaultPath: 'src/components',
                    prefix: 'Ext',
                },
            },
        );

        expect(exitCode).toBe(0);
        expect(listFiles(dir)).toContain(
            'AppAlert/ExtAppAlert/ExtAppAlert.vue',
        );
    });

    test('ignores a --prefix flag', () => {
        const options = {
            config: {
                framework: 'vue',
                features: allFeatures,
                defaultPath: 'src/components',
                prefix: 'Ext',
            },
        };
        const plain = generate(['ui/BigAlert'], options);
        const flagged = generate(['ui/BigAlert', '--prefix'], options);

        expect(plain.exitCode).toBe(0);
        expect(flagged.exitCode).toBe(0);
        expect(listFiles(plain.dir)).toEqual([
            'src/components/ui/ExtBigAlert/ExtBigAlert.spec.ts',
            'src/components/ui/ExtBigAlert/ExtBigAlert.stories.ts',
            'src/components/ui/ExtBigAlert/ExtBigAlert.vue',
        ]);
        expect(listFiles(flagged.dir)).toEqual(listFiles(plain.dir));

        for (const file of listFiles(plain.dir)) {
            expect(readFile(flagged.dir, file)).toBe(readFile(plain.dir, file));
        }
    });

    test('rejects an absolute path and writes nothing anywhere', () => {
        const project = createProject({
            config: { framework: 'vue', features: allFeatures },
        });

        const { exitCode, output } = runHola(project.dir, [
            'make:component',
            join(project.root, 'Elsewhere', 'AppAlert'),
            '--skipConfirmation',
        ]);

        expect(exitCode).toBe(1);
        expect(output).toContain(
            'Component paths should be relative to the project',
        );
        expect(listFiles(project.dir)).toEqual([]);
        expectNothingOutsideProject(project.root);
    });
});

describe('T-50: backslashes and paths outside the project', () => {
    const writtenFor = (
        path: string,
        defaultPath?: string,
    ): { files: string[]; contents: string[] } => {
        const { dir, exitCode } = generate([path], {
            config: {
                framework: 'vue',
                features: allFeatures,
                ...(defaultPath === undefined ? {} : { defaultPath }),
            },
        });

        const files = listFiles(dir);

        expect(exitCode).toBe(0);

        return { files, contents: files.map((file) => readFile(dir, file)) };
    };

    test.each([
        ['ui\\x\\AppAlert', 'ui/x/AppAlert'],
        ['ui/\\x/AppAlert', 'ui/x/AppAlert'],
        ['ui/x\\..\\AppAlert', 'ui/AppAlert'],
    ])('%s writes what %s writes', (path, equivalent) => {
        const written = writtenFor(path);

        expect(written).toEqual(writtenFor(equivalent));
        expect(written.files.some((file) => file.includes('\\'))).toBe(false);
    });

    test('a defaultPath with backslashes writes what the same path with slashes writes', () => {
        const written = writtenFor('AppAlert/AppAlert', 'src\\components');

        expect(written).toEqual(
            writtenFor('AppAlert/AppAlert', 'src/components'),
        );
        expect(written.files.some((file) => file.includes('\\'))).toBe(false);
    });

    test.each(['../Shared/AppAlert', '..\\Shared\\AppAlert'])(
        'rejects %s and creates nothing in the project or beside it',
        (path) => {
            const project = createProject({
                config: { framework: 'vue', features: allFeatures },
            });

            const { exitCode, output } = runHola(project.dir, [
                'make:component',
                path,
                '--skipConfirmation',
            ]);

            expect(exitCode).toBe(1);
            expect(output).toContain(
                'Component paths should stay inside the project',
            );
            expect(listFiles(project.dir)).toEqual([]);
            expectNothingOutsideProject(project.root);
        },
    );
});

describe('T-36: exit codes', () => {
    test('make:component without --skipConfirmation exits 1 and writes nothing', () => {
        const project = createProject({
            config: { framework: 'vue', features: allFeatures },
        });

        const { exitCode, output } = runHola(project.dir, [
            'make:component',
            'ui/UserCard',
        ]);

        expect(exitCode).toBe(1);
        expect(output).toContain('Pass --skipConfirmation');
        expect(listFiles(project.dir)).toEqual([]);
    });

    test('make:component exits 1 when a file is where a folder should go', () => {
        const { dir, exitCode } = generate(['ui/AppAlert'], {
            files: { ui: 'not a folder' },
        });

        expect(exitCode).toBe(1);
        expect(listFiles(dir)).toEqual(['ui']);
    });

    test('make:component with no config exits 1 without a terminal', () => {
        const project = createProject();

        const { exitCode, output } = runHola(project.dir, [
            'make:component',
            'ui/UserCard',
            '--skipConfirmation',
        ]);

        expect(exitCode).toBe(1);
        expect(output).toContain('Framework not specified in config');
        expect(listFiles(project.dir)).toEqual([]);
    });
});

describe('T-49: package.json with a byte order mark', () => {
    test('reads the Storybook version and does not warn', () => {
        const { dir, exitCode, output } = generate(['ui/UserCard'], {
            packageJson: { devDependencies: { storybook: '^9.1.0' } },
            packageJsonBom: true,
        });

        expect(exitCode).toBe(0);
        expect(output).not.toContain("Couldn't read");
        expect(readFile(dir, 'ui/UserCard/UserCard.stories.ts')).toContain(
            "from '@storybook/vue3-vite'",
        );
        expect(readFile(dir, 'ui/UserCard/UserCard.spec.ts')).toContain(
            "from '@storybook/vue3-vite'",
        );
    });
});
