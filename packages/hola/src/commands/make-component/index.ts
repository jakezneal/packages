import { defineCommand } from 'citty';

import config from '../../config';

import { intro, log, note, outro } from '@clack/prompts';
import { confirm, promptScope, text } from '@jakezneal/cli-kit';

import { writeConfig } from '../../utils';
import { ComponentPathError, parseComponentPath } from './component-path';
import * as react from './frameworks/react';
import * as vue from './frameworks/vue';

const frameworks = {
    vue,
    react,
} as const;

const emptyPathMessage = 'Enter a component path, like ui/AppAlert';

export default defineCommand({
    meta: {
        name: 'make:component',
        description: 'Generate a component from boilerplate',
    },

    args: {
        path: {
            type: 'positional',
            description: 'Component path i.e. ./components/MyComponent',
            required: false,
        },

        eject: {
            type: 'boolean',
            description: 'Eject the templates',
        },

        overridePath: {
            type: 'boolean',
            description:
                'Override the default path set in the config. Useful for creating a one-off component in a different location',
        },

        skipPrefix: {
            type: 'boolean',
            description:
                'Skip prefixing the component name with the prefix set in the config',
        },

        skipConfirmation: {
            type: 'boolean',
            description: 'Skip the component name and path confirmation',
        },
    },

    async run({ args }) {
        let holaConfig = await config();

        let framework = frameworks[holaConfig.framework];

        if (!framework) {
            log.error('Framework not specified in config');

            if (!(await writeConfig({ initialise: false }))) {
                return;
            }

            holaConfig = await config();
            framework = frameworks[holaConfig.framework];
        }

        if (args.eject) {
            intro('make:component --eject');

            const templatesPath = await framework.eject({});

            outro(
                `Templates ejected at ${templatesPath.replace(process.cwd(), '.')}`,
            );

            return;
        }

        if (!holaConfig.prefix && args.skipPrefix) {
            log.error('Prefix is not defined in the config');
            process.exitCode = 1;

            return;
        }

        const { path } = args;
        let componentPath = path ?? '';
        let componentName = '';

        const componentNameValidation = async ({ prompt = true }) => {
            let providedComponentPath: string | undefined = componentPath;

            if (prompt) {
                providedComponentPath = await text({
                    message: 'Component path:',
                    placeholder: 'ui/AppAlert',
                    withoutTerminal:
                        "Can't ask for the component path without a terminal. Pass it as an argument, like hola make:component ui/AppAlert",
                    // clack passes undefined when nothing was typed
                    validate: (value: string | undefined) =>
                        value?.trim() ? undefined : emptyPathMessage,
                });
            }

            providedComponentPath = (providedComponentPath ?? '').trim();

            if (!providedComponentPath) {
                log.error(emptyPathMessage);

                await componentNameValidation({});

                return;
            }

            const parsedPath = parseComponentPath(providedComponentPath);

            if ('error' in parsedPath) {
                log.error(
                    parsedPath.error === ComponentPathError.Absolute
                        ? 'Component paths should be relative to the project, like ui/AppAlert'
                        : 'Component paths should stay inside the project, like ui/AppAlert',
                );

                await componentNameValidation({});

                return;
            }

            const { name: providedComponentName, folders } = parsedPath;

            const uppercaseCount = (
                providedComponentName.match(new RegExp('[A-Z]', 'g')) || []
            )?.length;

            const componentPrefix =
                !args.skipPrefix && holaConfig.prefix ? holaConfig.prefix : '';

            if (
                ((holaConfig.prefix && args.skipPrefix) ||
                    (!holaConfig.prefix && !args.skipPrefix)) &&
                uppercaseCount <= 1
            ) {
                log.error('Component names should be at least two words');

                await componentNameValidation({});
            } else {
                componentName = `${componentPrefix}${providedComponentName}`;
                componentPath = providedComponentPath = [
                    holaConfig.defaultPath && !args.overridePath
                        ? `${holaConfig.defaultPath.replaceAll('\\', '/')}/`
                        : undefined,
                    ...folders.map((folder) => `${folder}/`),
                    componentName,
                ].join('');
            }
        };

        if (!path) {
            intro('make:component');
        }

        await promptScope(async ({ outro, intro }) => {
            await componentNameValidation({ prompt: !path });

            log.info(
                `📚 Stories: ${holaConfig?.features?.storybook ? 'yes' : 'no'}`,
            );

            log.info(`🧪 Tests: ${holaConfig?.features?.tests ? 'yes' : 'no'}`);

            intro(`Generating component boilerplate for ${componentName}`);

            note(componentName, 'Component name:');
            note(componentPath, 'Component path:');

            if (!args.skipConfirmation) {
                const confirmed = await confirm({
                    message: 'Is the above correct?',
                    withoutTerminal:
                        "Can't ask for confirmation without a terminal. Pass --skipConfirmation to generate the component without it",
                });

                if (!confirmed) {
                    outro('Aborted');

                    return;
                }
            }

            await framework.run({
                componentName,
                path: componentPath,
            });

            if (holaConfig?.features?.storybook) {
                log.info(
                    `Story generated at ${componentPath}/${componentName}.${framework.config.storiesExtension}`,
                );
            }

            if (holaConfig?.features?.tests) {
                log.info(
                    `Test generated at ${componentPath}/${componentName}.${framework.config.testsExtension}`,
                );
            }

            outro(
                `Component generated at ${componentPath}/${componentName}.${framework.config.componentExtension}`,
            );
        });
    },
});
