import { log } from '@clack/prompts';
import {
    confirm,
    packageJsonProblemReasons,
    promptScope,
    readDependencies,
    readPackageJson,
    select,
    text,
} from '@jakezneal/cli-kit';
import { writeFileSync } from 'fs';
import { resolve } from 'pathe';
import type { FrameworkSelectOption } from './commands/init/types';
import configObject from './config';
import type { FrameworkOption, HolaConfig } from './types';

export const writeConfig = async ({
    initialise = true,
}: {
    initialise?: boolean;
}): Promise<boolean> => {
    const rootDir = process.cwd();
    const configPath = resolve(rootDir, './.hola.config.js');
    const packageJson = readPackageJson(rootDir);

    const dependencies: Record<string, unknown> =
        'manifest' in packageJson ? readDependencies(packageJson.manifest) : {};

    const withoutTerminal = initialise
        ? "Can't ask the setup questions without a terminal. Run hola init in a terminal"
        : "Can't ask for the framework without a terminal. Set framework in the Hola config, or run hola init in a terminal";

    const run = async () => {
        if ('problem' in packageJson) {
            log.warn(
                `Couldn't read package.json (${packageJsonProblemReasons[packageJson.problem]}), so Hola can't detect the framework${initialise ? ', Storybook or tests' : ''}`,
            );
        }

        const reactDetected = Object.keys(dependencies).some((name) =>
            name.includes('react'),
        );

        const vueDetected = Object.keys(dependencies).some((name) =>
            name.includes('vue'),
        );

        const frameworks: FrameworkSelectOption[] = [
            {
                label: 'React',
                value: 'react',
                hint: reactDetected ? 'detected' : undefined,
            },
            {
                label: 'Vue',
                value: 'vue',
                hint: vueDetected ? 'detected' : undefined,
            },
        ];

        const framework = (await select({
            message: 'Select framework:',
            withoutTerminal,
            options: frameworks,
            initialValue: reactDetected
                ? 'react'
                : vueDetected
                  ? 'vue'
                  : undefined,
        })) as FrameworkOption;

        let config: HolaConfig;

        if (initialise) {
            const storybookDetected = Object.keys(dependencies).some((name) =>
                name.includes('storybook'),
            );

            const hasStorybook = await confirm({
                message: 'Does this project use storybook?',
                withoutTerminal,
                initialValue: storybookDetected,
            });

            const vitestDetected = Object.keys(dependencies).some((name) =>
                name.includes('vitest'),
            );

            const hasTests = await confirm({
                message: 'Does this project have unit tests?',
                withoutTerminal,
                initialValue: vitestDetected,
            });

            const defaultPath = await text({
                message: 'Define a default component path (optional)',
                withoutTerminal,
                placeholder: 'e.g. src/components',
                initialValue: undefined,
            });

            const prefix = await text({
                message: 'Define a component name prefix (optional)',
                withoutTerminal,
                placeholder: 'e.g. Ext',
                initialValue: undefined,
            });

            config = {
                features: {
                    storybook: hasStorybook,
                    tests: hasTests,
                },
                defaultPath,
                prefix,
                framework,
            };
        } else {
            const holaConfig = await configObject();

            config = {
                ...holaConfig,
                framework,
            };
        }

        writeFileSync(
            configPath,
            // @prettier-ignore
            `/**
 * @type {import('@jakezneal/hola').HolaConfig}
 */
const config = ${JSON.stringify(config, null, 4)
                .replace(/"([^"]+)":/g, '$1:')
                .replace(/"/g, "'")};

export default config;`,
            'utf-8',
        );
    };

    return promptScope(async ({ intro, outro }) => {
        if (initialise) {
            intro('👋 Hola. Creating config...');
        }

        await run();

        if (initialise) {
            outro(`Config initialised at ${configPath}`);
        } else {
            outro('Config updated');
        }
    });
};
